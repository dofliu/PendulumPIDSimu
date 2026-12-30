import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
// @ts-ignore The deployed module and its local runtime are plain ESM.
import { api } from '../hosted/api.mjs'
import { defaults, labs, type LabId } from '../src/engine.ts'
import { levels } from '../src/lessons.ts'

// Exercise the Worker's D1 statements using the shipped schema, without real student records.
function classroom() {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../drizzle/0000_course.sql', import.meta.url), 'utf8'))
  const prepare = (q: string) => {
    const stmt = db.prepare(q)
    const bind = (...args: (string | number | null)[]) => ({
      first: () => stmt.get(...args) ?? null,
      all: () => ({ results: stmt.all(...args) }),
      run: () => ({ meta: stmt.run(...args) }),
    })
    return { ...bind(), bind }
  }
  const env = {
    COURSE_OWNER: 'instructor@example.test',
    DB: { prepare, batch: (ops: { run: () => unknown }[]) => ops.map((o) => o.run()) },
  }
  return function device(account = '') {
    let cookie = ''
    return async function send(endpoint: string, body?: unknown, status = 200, as = account, email = as) {
      const headers = new Headers({ 'Content-Type': 'application/json', 'x-control-lab': '1', cookie })
      if (as) headers.set('oai-authenticated-user-id', as)
      if (email) headers.set('oai-authenticated-user-email', email + '@example.test')
      const res = await api(
        new Request('https://localhost/api/' + endpoint, {
          method: body ? 'POST' : 'GET',
          headers,
          body: body ? JSON.stringify(body) : undefined,
        }),
        env,
      )
      const data = await res.json()
      assert.equal(res.status, status, endpoint + ' ' + data.error)
      if (res.headers.has('set-cookie')) {
        const set = res.headers.get('set-cookie')
        assert.match(set, /HttpOnly.*Secure/)
        cookie = set.split(';')[0]
      }
      return data
    }
  }
}

test('Sites separates students, the site owner, and anonymous visitors across devices', async () => {
  const device = classroom()
  const student = device(),
    phone = device(),
    teacher = device('instructor'),
    stranger = device('other')
  const credentials = { username: 'learner2026', name: '測試學生', password: 'test-only-password' }
  assert.equal((await student('session')).canTeach, false)
  await student('owner', {}, 403)
  await stranger('owner', {}, 403)
  const s = await student('register', credentials)
  assert.equal(s.user.role, 'student')
  await student('students', undefined, 403)
  await phone('login', credentials)
  await phone('owner', {}, 403)
  assert.equal((await teacher('session')).canTeach, true)
  assert.equal((await teacher('owner', {})).user.role, 'teacher')
  await teacher('students', undefined, 401, 'other')
  const id = 'second-1'
  const result = { id, params: { ...defaults('second'), zeta: 0.6 }, answer: 2 }
  await student('results', result)
  await student('results', { ...result, answer: 1 })
  const grades = await phone('session')
  assert.equal(grades.results[0].score, 100)
  assert.equal(grades.results[0].attempts, 2)
  assert.equal((await teacher('students'))[0].results[0].score, 100)
  await teacher('open', { id, open: false })
  await phone('results', result, 403)
  await teacher('open', { id, open: true })
  await phone('results', result)
  for (const lab of Object.keys(labs) as LabId[]) {
    const exp = { title: labs[lab].title, lab, params: defaults(lab) }
    await student('experiments', exp)
    const row = (await phone('session')).saved[0]
    assert.equal(row.lab, lab)
    assert.deepEqual(row.params, exp.params)
    await teacher('experiments/delete', { key: row.key }, 404)
    await phone('experiments/delete', { key: row.key })
  }
  await teacher('active', { username: credentials.username, active: false })
  assert.equal((await phone('session')).user, null)
  await student('login', credentials, 403)
  await teacher('active', { username: credentials.username, active: true })
  assert.equal((await student('login', credentials)).results[0].attempts, 3)
  await student('logout', {})
  assert.equal((await student('session')).user, null)
  await teacher('logout', {})
  await teacher('students', undefined, 401)
})

test('Sites reserves the demo account and binds its session to the verified owner', async () => {
  const device = classroom()
  const guest = device(),
    other = device('other'),
    owner = device('instructor')
  const reserved = { username: '@demo', name: '體驗學生', password: 'tests-only' }
  await guest('demo', {}, 403)
  await other('demo', {}, 403)
  await guest('demo', {}, 403, '', 'instructor')
  await guest('demo', {}, 403, 'instructor', '')
  await guest('register', reserved, 400)
  await guest('login', reserved, 400)
  await owner('owner', {})
  assert.deepEqual(await owner('students'), [])

  await owner('demo', undefined, 405)
  const view = await owner('demo', {})
  assert.deepEqual(view.user, { username: '@demo', name: '體驗學生', role: 'student' })
  assert.equal(view.canTeach, true)
  await owner('students', undefined, 403)
  await owner('active', { username: '@demo', active: false }, 403)
  await owner('open', { id: 'second-1', open: false }, 403)
  assert.equal((await owner('session', undefined, 200, '')).user, null)
  assert.equal((await owner('session', undefined, 200, 'other')).user, null)
  assert.equal((await owner('session', undefined, 200, 'other', 'instructor')).user, null)
  assert.equal((await owner('session', undefined, 200, 'instructor', 'other')).user, null)
  await owner('results', {}, 401, 'other', 'instructor')
  assert.equal((await owner('session')).user.username, '@demo')
  await owner('logout', {})
  assert.equal((await owner('session')).user, null)
})

test('Sites shares demo progress across devices and keeps teacher actions separate', async () => {
  const device = classroom()
  const desktop = device('instructor'),
    phone = device('instructor')
  const params = { ...defaults('second'), zeta: 0.6 }
  const attempt = { id: 'second-1', params, answer: 2 }
  await desktop('demo', {})
  await desktop('results', { ...attempt, answer: 1 })
  await desktop('experiments', { title: '測試阻尼比', lab: 'second', params })
  const synced = await phone('demo', {})
  assert.equal(synced.results[0].score, 50)
  assert.deepEqual(synced.saved[0].params, params)
  await phone('results', attempt)
  const teacherView = await desktop('owner', {})
  assert.equal(teacherView.user.role, 'teacher')
  assert.deepEqual(teacherView.saved, [])
  assert.deepEqual(teacherView.results, [])
  const roster = await desktop('students')
  assert.equal(roster.length, 1)
  assert.equal(roster[0].username, '@demo')
  assert.equal(roster[0].results[0].score, 100)
  assert.equal(roster[0].results[0].attempts, 2)

  await desktop('open', { id: attempt.id, open: false })
  await phone('results', attempt, 403)
  await desktop('open', { id: attempt.id, open: true })
  await desktop('active', { username: '@instructor', active: false }, 400)
  const disabled = await desktop('active', { username: '@demo', active: false })
  assert.equal(disabled[0].active, false)
  assert.equal((await phone('session')).user, null)
  await desktop('demo', {}, 403)
  await phone('demo', {}, 403)
  const enabled = await desktop('active', { username: '@demo', active: true })
  assert.equal(enabled[0].active, true)
  assert.equal((await phone('session')).user, null)
  const restored = await desktop('demo', {})
  assert.equal(restored.results[0].attempts, 2)
  assert.deepEqual(restored.saved, synced.saved)
  await desktop('experiments/delete', { key: restored.saved[0].key })
  assert.deepEqual((await phone('demo', {})).saved, [])
})

test('Sites uses the course simulations to regrade every exercise', async () => {
  const device = classroom(),
    user = device()
  await user('register', { username: 'learner', name: '本地測試', password: 'local-tests-only' })
  for (const level of levels) {
    const params = defaults(level.lab)
    const view = await user('results', { id: level.id, params, answer: level.correct })
    assert.equal(view.results.find((r: { id: string }) => r.id === level.id).score, 50)
  }
  await user('results', { id: 'motor-1', params: {}, answer: 0 }, 400)
})
