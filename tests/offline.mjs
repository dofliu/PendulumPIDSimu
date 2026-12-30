import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { labs } from '../src/engine.ts'

test(
  'offline edition runs all 21 labs without a server on desktop and mobile',
  { timeout: 240_000 },
  async (t) => {
    const executablePath =
      process.env.CHROMIUM_EXECUTABLE_PATH ||
      ['/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync)
    const browser = await chromium.launch({ executablePath, headless: true })
    t.after(() => browser.close())
    const page = await browser.newPage({ offline: true })
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('request', (r) => {
      if (/^https?:/.test(r.url()) && r.url() !== url) errors.push(r.url())
    })
    page.setDefaultTimeout(5_000)
    // Serve only the bundled HTML as an in-memory document. Network stays off.
    const url = 'http://localhost/ControlLab.html'
    const body = readFileSync(new URL('../offline/ControlLab.html', import.meta.url))
    await page.route(url, (route) => route.fulfill({ contentType: 'text/html;charset=utf-8', body }))
    await page.goto(url)
    await page.getByText('離線練習', { exact: true }).waitFor()
    await page.evaluate(() => document.fonts.ready)
    assert.ok(await page.locator('.brand img').evaluate((img) => img.naturalWidth > 0))
    await page.locator('.controls .play').click()
    await page.waitForFunction(() => Number(document.querySelector('.timeline .track').value) > 2)
    await page.locator('.controls .play').click()
    await page.locator('.controls .text-button').click()
    assert.equal(await page.locator('.track').inputValue(), '0')
    await page.getByRole('button', { name: '臨界阻尼', exact: true }).click()
    assert.equal(await page.locator('.metric-2 .metric-data').innerText(), '0.00 %')
    for (const id of Object.keys(labs)) {
      await page.locator('.title-button').click()
      await page
        .locator('a[href="#lab/' + id + '"]')
        .last()
        .click()
      await page.waitForURL(url + '#lab/' + id)
      await page.locator('.rig').waitFor()
      await page.getByRole('button', { name: '實驗講義' }).click()
      await page.getByRole('dialog').waitFor()
      await page.getByText('公式推導與計算', { exact: true }).click()
      assert.equal(await page.locator('.katex-error').count(), 0)
      await page.keyboard.press('Escape')
      await page.locator('.slider.track').focus()
      await page.keyboard.press('PageUp')
      assert.equal(await page.locator('.slider.track').inputValue(), '100')
      if (['frequency','suspension','antenna'].includes(id)) {
        await page.locator('.bode svg').click()
        await page.locator('.switch-chart').click()
      }
      await page.locator('.plot svg').click()
      assert.ok(Math.abs(500 - Number(await page.locator('.track').inputValue())) < 80)
      for (const width of [320, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 850 })
        const size = await page.evaluate(async () => {
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          return document.documentElement.scrollWidth
        })
        assert.equal(size, width, id + ' overflow at ' + width)
      }
      const csv = page.waitForEvent('download')
      await page.getByRole('button', { name: '下載曲線 CSV' }).click()
      assert.equal((await csv).suggestedFilename(), 'ControlLab-' + id + '.csv')
      await page.getByRole('button', { name: '放大模型' }).click()
      await page.keyboard.press('Escape')
      await page.locator('.expanded').waitFor({ state: 'hidden' })
    }
    await page.goto(url + '#challenge/second-1')
    await page.locator('#zeta-num').fill('0.6')
    await page.locator('#zeta-num').press('Enter')
    await page.getByRole('button', { name: '作答與檢查' }).click()
    await page.getByRole('button', { name: /維持不變/ }).click()
    await page.getByRole('button', { name: '送出答案' }).click()
    await page.getByText(/100 分・過關成功/).waitFor()
    await page.goto(url + '#records')
    await page.reload()
    await page.getByRole('cell', { name: '100 分' }).waitFor()
    assert.deepEqual(errors, [])
  },
)
