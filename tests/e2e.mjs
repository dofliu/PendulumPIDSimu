// Build first with npm run build. Run with node --test tests/e2e.mjs.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { chromium } from 'playwright'
import { createApi } from '../server/api.mjs'
import { labServer } from '../server/start.mjs'
import { openLab } from '../server/storage.mjs'

const student = { username: 'test_student', password: randomUUID(), name: '測試學生' }
const instructor = { username: 'test_teacher', password: randomUUID(), name: '測試教師' }
const button = (page, name) => page.getByRole('button', { name, exact: true })
const navigate = (page, name) => page.getByRole('link', { name, exact: true }).click()
const damping = (page) => page.getByRole('spinbutton', { name: '阻尼比' })

async function signIn(page, user, { register = false, suspended = false } = {}) {
  await button(page, '帳號選單').click()
  await button(page, '學生／教師登入').click()
  const dialog = page.getByRole('dialog')
  if (register) {
    await dialog.getByRole('button', { name: /註冊學生帳號/ }).click()
    await dialog.getByLabel('姓名').fill(user.name)
  }
  await dialog.getByLabel(/學號/).fill(user.username)
  await dialog.getByLabel('密碼').fill(user.password)
  await button(dialog, register ? '建立學生帳號' : '登入').click()
  if (suspended) {
    await dialog.getByRole('alert').filter({ hasText: '此帳號已停用' }).waitFor()
    await button(dialog, '關閉').click()
  }
  await dialog.waitFor({ state: 'hidden' })
}

async function saveExperiment(page, name) {
  await button(page, '儲存實驗').click()
  await page.getByLabel('實驗名稱').fill(name)
  await button(page, '儲存').click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
}

async function challenge(page, tune) {
  await navigate(page, '關卡挑戰')
  await page.getByRole('link', { name: /控制超越量/ }).click()
  await page.waitForURL('**/#challenge/second-1')
  if (tune) {
    await damping(page).fill('0.60')
    await damping(page).press('Enter')
    await saveExperiment(page, '學生調整結果')
  }
  await button(page, '作答與檢查').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByText(tune ? '實作目標已達成' : '實作目標尚未達成').waitFor()
  await dialog.getByRole('button', { name: /維持不變/ }).click()
  await button(dialog, '送出答案').click()
  await dialog.getByText(tune ? /100 分・過關成功/ : /50 分・請再調整參數/).waitFor()
  await navigate(dialog, '所有關卡')
  await navigate(page, '學習紀錄')
}

async function checkResult(page, score) {
  const row = page.getByRole('row').filter({ hasText: '控制超越量' })
  await row.getByRole('cell', { name: score + ' 分', exact: true }).waitFor()
  assert.equal(await row.getByRole('cell').nth(2).textContent(), '1')
}

async function checkExport(page, status) {
  const pending = page.waitForEvent('download')
  await button(page, '匯出成績').click()
  const download = await pending
  assert.equal(download.suggestedFilename(), 'ControlLab-成績.csv')
  const csv = readFileSync(await download.path(), 'utf8')
  assert.ok(csv.startsWith('\uFEFF'))
  const rows = csv
    .trim()
    .split(/\r?\n/)
    .map((row) => row.slice(1, -1).split('","'))
  assert.equal(rows.length, 2)
  const [columns, data] = rows
  assert.deepEqual(data.slice(0, 4), [student.username, student.name, status, '1'])
  assert.equal(data[columns.indexOf('控制超越量最佳成績')], '100')
  assert.equal(data[columns.indexOf('控制超越量嘗試次數')], '1')
}

test(
  'student challenge, synced experiments, mobile sync and instructor management',
  { timeout: 120_000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'control-lab-e2e-'))
    let browser, db, server
    t.after(async () => {
      await browser?.close()
      if (server?.listening) await new Promise((resolve) => server.close(resolve))
      db?.close()
      rmSync(dir, { recursive: true, force: true })
    })
    const cli = fileURLToPath(new URL('../server/teacher.mjs', import.meta.url))
    await promisify(execFile)(process.execPath, [cli, instructor.username, instructor.name], {
      env: { ...process.env, LAB_DATA_DIR: dir, LAB_TEACHER_PASSWORD: instructor.password },
    })
    db = openLab(dir)
    server = labServer(
      undefined,
      createApi(() => db),
    )
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const base = 'http://127.0.0.1:' + server.address().port + '/'
    const executablePath =
      process.env.CHROMIUM_EXECUTABLE_PATH ||
      ['/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync)
    browser = await chromium.launch({ executablePath, headless: true })
    const errors = []
    async function device(options) {
      // browser.newPage creates an isolated cookie jar and local storage per device.
      const page = await browser.newPage(options)
      page.setDefaultTimeout(10_000)
      page.on('pageerror', (e) => errors.push(e.message))
      await Promise.all([page.waitForResponse(base + 'api/session'), page.goto(base)])
      return page
    }

    const desktop = await device()
    await saveExperiment(desktop, '訪客實驗')
    await challenge(desktop, false)
    await checkResult(desktop, 50)
    await signIn(desktop, student, { register: true })
    await desktop.getByText('目前沒有作答紀錄').waitFor()
    await desktop.getByText('目前沒有儲存的實驗').waitFor()
    await challenge(desktop, true)
    await checkResult(desktop, 100)
    await desktop.getByText('學生調整結果', { exact: true }).waitFor()
    assert.equal(await desktop.getByText('訪客實驗', { exact: true }).count(), 0)
    await button(desktop, '帳號選單').click()
    await button(desktop, '登出').click()
    await desktop.waitForURL('**/#lab/second')
    await navigate(desktop, '學習紀錄')
    await checkResult(desktop, 50)
    await desktop.getByText('訪客實驗', { exact: true }).waitFor()
    assert.equal(await desktop.getByText('學生調整結果', { exact: true }).count(), 0)

    await signIn(desktop, student)
    await desktop.reload()
    await checkResult(desktop, 100)
    await navigate(desktop, '載入')
    await damping(desktop).waitFor()
    assert.equal(Number(await damping(desktop).inputValue()), 0.6)
    await navigate(desktop, '學習紀錄')
    const phone = await device({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    await signIn(phone, student)
    await navigate(phone, '學習紀錄')
    await checkResult(phone, 100)
    await phone.getByText('學生調整結果', { exact: true }).waitFor()
    await navigate(phone, '載入')
    assert.equal(Number(await damping(phone).inputValue()), 0.6)
    await button(desktop, '刪除 學生調整結果').click()
    await button(desktop, '確認刪除').click()
    await desktop.getByText('目前沒有儲存的實驗').waitFor()
    await desktop.getByText('目前沒有儲存的實驗').waitFor()

    await navigate(phone, '學習紀錄')
    await phone.getByText('目前沒有儲存的實驗').waitFor()

    const teacher = await device()
    await signIn(teacher, instructor)
    await teacher.getByRole('heading', { name: '課程管理' }).waitFor()
    const row = teacher.getByRole('row').filter({ hasText: student.username })
    await button(row, '檢視').click()
    await checkResult(teacher.getByRole('dialog'), 100)
    await button(teacher, '關閉').click()
    await checkExport(teacher, '啟用')
    await button(teacher, '關卡管理').click()
    const toggle = button(teacher, '控制超越量')
    await toggle.click()
    await toggle.getByText('已關閉').waitFor()
    await phone.goto(base + '#challenge/second-1')
    await phone.getByText('此關卡目前未開放。').waitFor()
    assert.equal(await phone.getByRole('link', { name: /控制超越量/ }).count(), 0)
    await toggle.click()
    await toggle.getByText('開放中').waitFor()
    await navigate(phone, '關卡挑戰')
    await phone.getByRole('link', { name: /控制超越量/ }).click()
    await button(phone, '作答與檢查').waitFor()

    await teacher.getByRole('button', { name: /學生名單/ }).click()
    await button(row, '停用').click()
    await button(teacher, '確認停用').click()
    await button(row, '啟用').waitFor()
    await checkExport(teacher, '停用')
    const suspendedSession = desktop.waitForResponse(base + 'api/session')
    await desktop.reload()
    assert.equal((await (await suspendedSession).json()).user, null)
    await button(desktop, '登入或註冊').waitFor()
    await desktop.getByText('訪客實驗', { exact: true }).waitFor()
    await checkResult(desktop, 50)
    await signIn(desktop, student, { suspended: true })
    await button(row, '啟用').click()
    await button(teacher, '確認啟用').click()
    await button(row, '停用').waitFor()
    await signIn(desktop, student)
    await checkResult(desktop, 100)
    assert.deepEqual(errors, [])
  },
)
