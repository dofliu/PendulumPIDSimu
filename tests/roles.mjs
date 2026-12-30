// Run npm run build:site first. The browser stays offline, including during role changes.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import worker from '../site-build/dist/server/index.js'

const base = 'https://localhost/'
const owner = 'instructor'
const other = 'visitor'
const button = (page, name) => page.getByRole('button', { name, exact: true })

// Emulate the two bindings required by the bundled worker. No real user or site data.
function classroom(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(readFileSync(new URL('../drizzle/0000_course.sql', import.meta.url), 'utf8'))
  function prepare(sql) {
    const stmt = db.prepare(sql)
    const bind = (...args) => ({
      first: () => stmt.get(...args) ?? null,
      all: () => ({ results: stmt.all(...args) }),
      run: () => ({ meta: stmt.run(...args) }),
    })
    return { ...bind(), bind }
  }
  const env = {
    COURSE_OWNER: owner + '@example.test',
    DB: { prepare, batch: (ops) => ops.map((op) => op.run()) },
  }

  return (account, url, init = {}) => {
    const headers = new Headers(init.headers)
    if (account) {
      headers.set('oai-authenticated-user-id', account)
      headers.set('oai-authenticated-user-email', account + '@example.test')
    }
    return worker.fetch(new Request(url, { ...init, headers }), env)
  }
}

test('bundled worker binds both instructor and demo sessions to the site owner', async (t) => {
  const dispatch = classroom(t)
  const document = await dispatch(owner, base)
  assert.equal(document.status, 200)
  assert.match(document.headers.get('content-type'), /text\/html/)
  assert.match(await document.text(), /<div id="root"/)

  let cookie = ''
  async function api(user, path, status = 200) {
    const read = path === 'session' || path === 'students'
    const res = await dispatch(user, base + 'api/' + path, {
      method: read ? 'GET' : 'POST',
      headers: { cookie, 'content-type': 'application/json', 'x-control-lab': '1' },
      body: read ? undefined : '{}',
    })
    assert.equal(res.status, status, path)
    if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0]
    return res.json()
  }

  for (const user of [other, null]) {
    assert.equal((await api(user, 'session')).canTeach, false)
    await api(user, 'demo', 403)
    await api(user, 'owner', 403)
  }
  assert.equal((await api(owner, 'session')).canTeach, true)
  assert.equal((await api(owner, 'demo')).user.role, 'student')
  assert.equal((await api(owner, 'session')).user.name, '體驗學生')
  await api(owner, 'students', 403)
  assert.equal((await api(other, 'session')).user, null)
  assert.equal((await api(owner, 'owner')).user.role, 'teacher')
  assert.deepEqual(
    (await api(owner, 'students')).map((u) => u.name),
    ['體驗學生'],
  )
  await api(other, 'students', 401)
  await api(null, 'students', 401)
})

async function checkNavigation(page) {
  const nav = page.getByRole('navigation', { name: '主選單' })
  await nav.getByRole('link', { name: '實驗工作台' }).waitFor()
  await page.evaluate(async () => {
    await document.fonts.ready
    document.activeElement.blur()
    window.scrollTo(0, 0)
  })
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    const layout = await nav.evaluate(async (el) => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const links = Array.from(el.querySelectorAll('a'), (link) => {
        const { left, top, width, height } = link.getBoundingClientRect()
        return {
          name: link.textContent,
          available:
            width > 0 &&
            height > 0 &&
            link.contains(document.elementFromPoint(left + width / 2, top + height / 2)),
        }
      })
      return { links, pageWidth: document.documentElement.scrollWidth }
    })
    assert.equal(layout.pageWidth, width, 'horizontal overflow at ' + width + 'px on ' + page.url())
    assert.ok(layout.links.length >= 3)
    for (const link of layout.links)
      assert.ok(link.available, link.name + ' is obstructed at ' + width + 'px')
  }
  await page.setViewportSize({ width: 390, height: 844 })
}

async function checkQr(page) {
  await button(page, '帳號選單').click()
  await button(page, '手機掃碼開啟').click()
  const dialog = page.getByRole('dialog', { name: '手機掃碼開啟' })
  await dialog.waitFor()
  const code = dialog.locator('svg').filter({ has: page.locator('title', { hasText: '目前頁面網址' }) })
  assert.ok((await code.boundingBox()).width >= 100)
  const safeUrl = base + new URL(page.url()).hash
  const link = dialog.getByRole('link', { name: safeUrl, exact: true })
  assert.equal(await link.getAttribute('href'), safeUrl)
  await button(dialog, '關閉').click()
}

test(
  'mobile browser switches between demo student and teacher, with guest access isolated',
  { timeout: 100_000 },
  async (t) => {
    const dispatch = classroom(t)
    const executablePath =
      process.env.CHROMIUM_EXECUTABLE_PATH ||
      ['/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync)
    const browser = await chromium.launch({ executablePath, headless: true })
    t.after(() => browser.close())
    const errors = []
    async function phone(account) {
      const page = await browser.newPage({
        offline: true,
        serviceWorkers: 'block',
        isMobile: true,
        hasTouch: true,
        viewport: { width: 390, height: 844 },
      })
      page.setDefaultTimeout(8_000)
      page.on('pageerror', (error) => errors.push(error.message))
      await page.route('**/*', async (route) => {
        const req = route.request()
        if (new URL(req.url()).origin !== new URL(base).origin) {
          errors.push('Unexpected request ' + req.url())
          return route.abort()
        }
        const res = await dispatch(account, req.url(), {
          method: req.method(),
          headers: await req.allHeaders(),
          body: req.postDataBuffer(),
        })
        await route.fulfill({
          status: res.status,
          headers: Object.fromEntries(res.headers),
          body: Buffer.from(await res.arrayBuffer()),
        })
      })
      const ready = page.waitForResponse(base + 'api/session')
      await page.goto(base + '?example=demo#student')
      assert.equal((await (await ready).json()).canTeach, account === owner)
      return page
    }

    const instructor = await phone(owner)
    await button(instructor, '以體驗學生進入').click()
    await instructor.waitForURL((url) => url.hash === '#levels')
    await instructor.getByRole('heading', { name: '關卡挑戰', exact: true }).waitFor()
    await checkNavigation(instructor)
    await checkQr(instructor)
    // A real submission should be visible after changing roles on the same device.
    await instructor.getByRole('link', { name: /控制超越量/ }).click()
    const damping = instructor.getByRole('spinbutton', { name: '阻尼比' })
    await damping.fill('0.60')
    await damping.press('Enter')
    await button(instructor, '作答與檢查').click()
    await instructor.getByRole('button', { name: /維持不變/ }).click()
    await button(instructor, '送出答案').click()
    await instructor.getByText(/100 分・過關成功/).waitFor()
    await instructor.goto(base + '#teacher')
    await button(instructor, '進入教師管理').click()
    await instructor.getByRole('heading', { name: '課程管理', level: 1 }).waitFor()
    const search = instructor.getByRole('searchbox', { name: '搜尋學生' })
    await search.fill('體驗')
    await instructor.getByRole('cell', { name: '體驗學生', exact: true }).waitFor()
    await instructor.getByRole('cell', { name: '1 / 42', exact: true }).waitFor()
    await checkNavigation(instructor)
    await instructor.reload()
    await instructor.getByRole('cell', { name: '體驗學生', exact: true }).waitFor()

    const guest = await phone(null)
    await checkNavigation(guest)
    await checkQr(guest)
    assert.equal(await button(guest, '以體驗學生進入').count(), 0)
    await guest.goto(base + '#teacher')
    await guest.getByRole('link', { name: /ChatGPT/ }).waitFor()
    assert.equal(await button(guest, '進入教師管理').count(), 0)
    assert.equal(await guest.getByRole('cell', { name: '體驗學生' }).count(), 0)
    if (process.env.LAB_DOCS_SCREENSHOTS === '1') {
      for (const [id, width, filename] of [
        ['pendulum', 1440, 'workbench'],
        ['motor', 390, 'mobile'],
      ]) {
        await guest.setViewportSize({ width, height: 900 })
        await guest.goto(base + '#lab/' + id)
        await guest.locator('a[href="#lab/' + id + '"][aria-current="true"]').waitFor()
        const timeline = guest.getByRole('slider', { name: '模擬時間' })
        await timeline.press('PageUp')
        assert.equal(await timeline.getAttribute('aria-valuetext'), '1.00 秒')
        await guest.evaluate(async () => {
          await document.fonts.ready
          window.scrollTo(0, 0)
          document.activeElement.blur()
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        })
        await guest.screenshot({
          path: fileURLToPath(new URL('../docs/' + filename + '.png', import.meta.url)),
          fullPage: true,
          animations: 'disabled',
        })
      }
    }
    assert.deepEqual(errors, [])
  },
)
