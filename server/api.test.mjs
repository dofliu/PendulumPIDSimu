import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { createApi } from './api.mjs'
import { labServer } from './start.mjs'
import { openLab } from './storage.mjs'

const second = { id: 'second-1', params: { zeta: 0.6, wn: 4, amplitude: 1 }, answer: 2 }
const pid = { id: 'pid-1', params: { kp: 9, ki: 0, kd: 0 }, answer: 0 }
const credentials = { username: 'A20261', password: 'test-only-pass' }

async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'control-lab-test-'))
  const dist = join(dir, 'dist')
  mkdirSync(dist)
  writeFileSync(join(dist, 'index.html'), '<title>Lab</title>')
  let db = openLab(dir)
  const server = labServer(
    dist,
    createApi(() => db),
  )
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = 'http://127.0.0.1:' + server.address().port
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve))
    db.close()
    rmSync(dir, { recursive: true, force: true })
  })

  function browser() {
    let cookie = ''
    return async function request(endpoint, body, status = 200, extra = {}) {
      const response = await fetch(base + '/api/' + endpoint, {
        method: body ? 'POST' : 'GET',
        headers: { 'X-Control-Lab': '1', 'Content-Type': 'application/json', cookie, ...extra },
        body: body ? JSON.stringify(body) : undefined,
      })
      const result = await response.json()
      assert.equal(response.status, status, JSON.stringify(result))
      if (status !== 200) assert.ok(result.error)
      const next = response.headers.get('set-cookie')
      if (next) {
        assert.match(next, /HttpOnly; Path=\/api; SameSite=Lax/)
        cookie = next.split(';')[0]
      }
      return result
    }
  }
  return { dir, dist, base, browser, db }
}

test('register, sign in on another device and keep best score and attempt count', async (t) => {
  const { browser, db, dir } = await fixture(t)
  const first = browser()
  const phone = browser()
  assert.deepEqual(await first('session'), { user: null, results: [], closed: [], saved: [] })
  const user = { username: 'a20261', role: 'student', name: '林同學' }
  assert.deepEqual((await first('register', { ...credentials, name: user.name, role: 'teacher' })).user, user)
  const row = db.prepare('SELECT salt, digest FROM users').get()
  assert.equal(row.salt.length, 16)
  assert.equal(row.digest.length, 64)
  await first('results', second)
  await phone('login', { ...credentials, password: 'wrong-test-pass' }, 401)
  const loggedIn = await phone('login', { ...credentials, username: 'a20261' })
  assert.deepEqual(loggedIn.user, user)
  assert.equal(loggedIn.results[0].score, 100)
  await phone('results', { ...second, answer: 1 })
  const result = (await first('session')).results[0]
  assert.ok(result.updatedAt > 0)
  assert.deepEqual(result, { id: 'second-1', score: 100, attempts: 2, updatedAt: result.updatedAt })

  const reopened = openLab(dir)
  assert.equal(reopened.prepare('SELECT score FROM results').get().score, 100)
  reopened.close()
  await first('logout', {})
  await first('results', second, 401)
  assert.equal((await phone('session')).results.length, 1)
  db.prepare('UPDATE sessions SET expires = 0').run()
  assert.equal((await phone('session')).user, null)
})

test('saved experiments sync across devices and remain private to the owner', async (t) => {
  const { browser, dir } = await fixture(t)
  const desktop = browser()
  const phone = browser()
  const other = browser()
  const setup = { title: '測試阻尼比', lab: 'second', params: second.params }
  await desktop('experiments', setup, 401)
  await desktop('register', { ...credentials, name: '吳同學' })
  const {
    saved: [item],
  } = await desktop('experiments', { ...setup, title: ' 測試阻尼比 ', key: 'x', date: -1 })
  assert.match(item.key, /^[a-f0-9]{32}$/)
  assert.ok(item.date > 0)
  assert.deepEqual(item, { ...setup, key: item.key, date: item.date })
  assert.deepEqual((await phone('login', credentials)).saved, [item])
  const { saved } = await phone('experiments', { title: '比例控制', lab: 'pid', params: pid.params })
  assert.equal(saved.length, 2)
  assert.notEqual(saved[0].key, item.key)
  assert.equal(saved[0].lab, 'pid')
  assert.deepEqual((await desktop('session')).saved, saved)
  const reopened = openLab(dir)
  assert.equal(reopened.prepare('SELECT COUNT(*) AS n FROM experiments').get().n, 2)
  reopened.close()
  await other('experiments/delete', { key: item.key }, 401)
  await other('register', { ...credentials, username: 'S2030', name: '林同學' })
  assert.deepEqual((await other('session')).saved, [])
  await other('experiments/delete', { key: item.key }, 404)
  assert.deepEqual((await desktop('experiments/delete', { key: item.key })).saved, [saved[0]])
  assert.deepEqual((await phone('session')).saved, [saved[0]])
  assert.deepEqual((await phone('logout', {})).saved, [])
})

test('experiment titles, labs and slider values are checked before storage', async (t) => {
  const { browser } = await fixture(t)
  const student = browser()
  await student('register', { ...credentials, name: '張同學' })
  const setup = { title: '阻尼', lab: 'second', params: second.params }
  for (const invalid of [
    { title: '  ' },
    { title: 'A'.repeat(57) },
    { title: null },
    { lab: 'unknown' },
    { lab: 'constructor' },
    { params: pid.params },
    { params: { ...second.params, zeta: 3 } },
    { params: { ...second.params, zeta: 0.605 } },
  ])
    await student('experiments', { ...setup, ...invalid }, 400)
  assert.deepEqual((await student('session')).saved, [])
  const { saved } = await student('experiments', { ...setup, title: 'A'.repeat(56) })
  assert.equal(saved.length, 1)
})

test('teacher CLI, access control, closing a challenge and suspending accounts', async (t) => {
  const { dir, browser } = await fixture(t)
  const teacher = browser()
  const student = browser()
  const cli = fileURLToPath(new URL('teacher.mjs', import.meta.url))
  await promisify(execFile)(process.execPath, [cli, 'lecturer', '吳老師'], {
    env: { ...process.env, LAB_DATA_DIR: dir, LAB_TEACHER_PASSWORD: credentials.password },
  })
  await teacher('students', undefined, 401)
  assert.equal((await teacher('login', { ...credentials, username: 'lecturer' })).user.role, 'teacher')
  await student('register', { ...credentials, name: '陳同學' })
  await student('students', undefined, 403)
  await student('open', { id: 'pid-1', open: false }, 403)
  await student('active', { username: credentials.username, active: true }, 403)
  await teacher('open', { id: 'unknown', open: false }, 400)
  await teacher('open', { id: 'pid-1', open: false })
  assert.deepEqual((await student('session')).closed, ['pid-1'])
  assert.deepEqual((await browser()('session')).closed, ['pid-1'])
  await student('results', pid, 403)
  await teacher('open', { id: 'pid-1', open: true })
  await student('results', pid)
  await teacher('results', { ...pid, answer: 1 })
  const records = await teacher('students')
  assert.equal(records.length, 1)
  assert.equal(records[0].active, true)
  assert.equal(records[0].results[0].score, 100)
  assert.deepEqual(Object.keys(records[0]).sort(), ['active', 'name', 'results', 'role', 'username'])
  await teacher('active', { username: 'lecturer', active: false }, 404)
  const inactive = await teacher('active', { username: credentials.username, active: false })
  assert.equal(inactive[0].active, false)
  assert.equal((await student('session')).user, null)
  await student('login', credentials, 403)
  await teacher('active', { username: credentials.username, active: true })
  assert.equal((await student('session')).user, null)
  assert.equal((await student('login', credentials)).results[0].score, 100)
})

test('invalid forms and wrong origins do not mutate data', async (t) => {
  const { browser } = await fixture(t)
  const student = browser()
  const form = { ...credentials, name: '林同學' }
  await student('register', form, 403, { 'Sec-Fetch-Site': 'cross-site' })
  await student('register', form, 403, { 'X-Control-Lab': '' })
  await student('register', { ...form, password: 'short' }, 400)
  await student('register', { ...form, name: '   ' }, 400)
  await student('register', { ...form, username: 'x' }, 400)
  await student('register', { ...form, name: 'a'.repeat(5000) }, 413)
  await student('register', form)
  await student('register', form, 409)
  await student('results', { ...pid, id: 'unknown' }, 400)
  await student('results', { id: 'pid-1', score: 100 }, 400)
  await student('results', { ...pid, answer: -1 }, 400)
  await student('results', { ...pid, answer: 3 }, 400)
  await student('results', { ...pid, answer: '0' }, 400)
  for (const params of [
    { ...pid.params, kp: -1 },
    { ...pid.params, ki: 4 },
    { ...pid.params, kd: 0.01 },
    { ...pid.params, kp: '9' },
    { ...pid.params, extra: 1 },
    { kp: 9, kd: 0 },
    null,
  ])
    await student('results', { ...pid, params }, 400)
  assert.deepEqual((await student('session')).results, [])
})

test('server independently scores the numerical result and the concept question', async (t) => {
  const { browser } = await fixture(t)
  const student = browser()
  await student('register', { ...credentials, name: '陳同學' })
  const attempt = async (body) =>
    (await student('results', body)).results.find((row) => row.id === body.id).score
  const offTarget = { ...second, params: { ...second.params, zeta: 0.3 } }
  assert.equal(await attempt({ ...offTarget, answer: 0, score: 100 }), 0)
  assert.equal(await attempt(offTarget), 50)
  assert.equal(await attempt({ ...pid, answer: 2 }), 50)
  assert.equal(await attempt(second), 100)
  assert.equal(await attempt(pid), 100)
})

test('production only serves files under dist', async (t) => {
  const { base, dist, dir } = await fixture(t)
  symlinkSync(join(dir, 'control.sqlite'), join(dist, 'link'))
  assert.match(await (await fetch(base)).text(), /<title>Lab/)
  assert.equal((await fetch(base + '/link')).status, 404)
  assert.equal((await fetch(base + '/control.sqlite')).status, 404)
  assert.equal((await fetch(base + '/%')).status, 404)
})
