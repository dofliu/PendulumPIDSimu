import { createHash, randomBytes } from 'node:crypto'
import { grade, findLevel, labValues } from './assessment.mjs'
import { account, authenticate, createUser, LabError, openLab } from './storage.mjs'

const lifetime = 7 * 24 * 60 * 60
const hash = (token) => createHash('sha256').update(token).digest('hex')

async function readJson(req) {
  if (
    req.headers['x-control-lab'] !== '1' ||
    !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '') ||
    (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
  ) {
    throw new LabError(403, '僅接受本平台的請求。')
  }
  const chunks = []
  let bytes = 0
  for await (const chunk of req) {
    bytes += chunk.length
    if (bytes > 4096) throw new LabError(413, '請求資料過長。')
    chunks.push(chunk)
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString())
    if (body && typeof body === 'object' && !Array.isArray(body)) return body
  } catch {}
  throw new LabError(400, '請求資料格式錯誤。')
}

function setCookie(req, res, token) {
  const secure =
    req.socket.encrypted ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.LAB_SECURE_COOKIE === '1'
  res.setHeader(
    'Set-Cookie',
    `control_sid=${token}; HttpOnly; Path=/api; SameSite=Lax; Max-Age=${token ? lifetime : 0}${secure ? '; Secure' : ''}`,
  )
}

function session(db, user) {
  const results = user
    ? db
        .prepare(
          `
    SELECT id, score, attempts, updatedAt FROM results WHERE username = ? ORDER BY updatedAt DESC
  `,
        )
        .all(user.username)
    : []
  const closed = db
    .prepare('SELECT id FROM closed ORDER BY id')
    .all()
    .map((row) => row.id)
  const saved = user
    ? db
        .prepare(
          `
    SELECT key, title, lab, params, date FROM experiments
    WHERE username = ? ORDER BY date DESC, rowid DESC
  `,
        )
        .all(user.username)
        .map((row) => ({ ...row, params: JSON.parse(row.params) }))
    : []
  return { user, results, closed, saved }
}

function saveExperiment(db, username, { title, lab, params }) {
  if (
    typeof title !== 'string' ||
    !title.trim() ||
    title.trim().length > 56 ||
    /[\u0000-\u001f\u007f]/.test(title)
  ) {
    throw new LabError(400, '實驗名稱長度須為 1 至 56 個字元。')
  }
  const values = labValues(lab, params)
  db.prepare(
    `
    INSERT INTO experiments(key, username, title, lab, params, date) VALUES (?, ?, ?, ?, ?, ?)
  `,
  ).run(randomBytes(16).toString('hex'), username, title.trim(), lab, JSON.stringify(values), Date.now())
}

function deleteExperiment(db, username, { key }) {
  if (typeof key !== 'string' || !/^[a-f0-9]{32}$/.test(key)) {
    throw new LabError(400, '實驗紀錄代碼錯誤。')
  }
  const removed = db.prepare('DELETE FROM experiments WHERE username = ? AND key = ?').run(username, key)
  if (!removed.changes) throw new LabError(404, '找不到此實驗紀錄。')
}

function students(db) {
  const list = db
    .prepare(
      `
    SELECT username, name, role, active FROM users WHERE role = 'student' ORDER BY username
  `,
    )
    .all()
    .map((user) => ({ ...user, active: Boolean(user.active), results: [] }))
  const lookup = new Map(list.map((student) => [student.username, student]))
  for (const { username, ...result } of db.prepare('SELECT * FROM results ORDER BY updatedAt DESC').iterate()) {
    lookup.get(username)?.results.push(result)
  }
  return list
}

function save(db, username, { id, params, answer }) {
  const level = findLevel(id)
  if (db.prepare('SELECT 1 FROM closed WHERE id = ?').get(id)) throw new LabError(403, '此關卡已關閉。')
  const score = grade(level, params, answer)
  db.prepare(
    `
    INSERT INTO results(username, id, score, attempts, updatedAt) VALUES (?, ?, ?, 1, ?)
    ON CONFLICT(username, id) DO UPDATE SET
      score = MAX(results.score, excluded.score),
      attempts = results.attempts + 1,
      updatedAt = excluded.updatedAt
  `,
  ).run(username, id, score, Date.now())
}

function setActive(db, { username, active }) {
  username = account(username)
  if (typeof active !== 'boolean') throw new LabError(400, '帳號狀態錯誤。')
  const change = db
    .prepare("UPDATE users SET active = ? WHERE username = ? AND role = 'student'")
    .run(Number(active), username)
  if (!change.changes) throw new LabError(404, '找不到此學生。')
  if (!active) db.prepare('DELETE FROM sessions WHERE username = ?').run(username)
}

function setOpen(db, { id, open }) {
  findLevel(id)
  if (typeof open !== 'boolean') throw new LabError(400, '關卡狀態錯誤。')
  db.prepare(open ? 'DELETE FROM closed WHERE id = ?' : 'INSERT OR IGNORE INTO closed(id) VALUES (?)').run(id)
}

export function createApi(load = openLab) {
  let db
  // Bound CPU-intensive credential checks, allowing many different students on a campus network.
  const checks = new Map()
  let pending = 0
  async function signIn(body, register) {
    const username = account(body.username)
    const now = Date.now()
    for (const [key, entry] of checks) if (entry.until < now) checks.delete(key)
    const window = checks.get(username) ?? { count: 0, until: now + 300_000 }
    if (window.count >= 12 || pending >= 64 || checks.size >= 5000) {
      throw new LabError(429, '嘗試次數過多，請稍後再試。')
    }
    window.count++
    checks.set(username, window)
    pending++
    try {
      const user = register
        ? await createUser(db, username, body.name, body.password, 'student')
        : await authenticate(db, username, body.password)
      checks.delete(username)
      return user
    } finally {
      pending--
    }
  }

  async function route(req, res, path) {
    const read = path === '/api/session' || path === '/api/students'
    if (req.method !== (read ? 'GET' : 'POST')) throw new LabError(405, '不支援此請求方式。')
    const body = read ? null : await readJson(req)
    db ??= load()
    const token = req.headers.cookie?.match(/(?:^|;\s*)control_sid=([0-9a-f]{64})(?:;|$)/)?.[1]
    const key = token && hash(token)
    const user =
      key &&
      db
        .prepare(
          `
      SELECT username, name, role FROM users JOIN sessions USING(username)
      WHERE token_hash = ? AND expires > ? AND active = 1
    `,
        )
        .get(key, Date.now())

    if (path === '/api/session') return session(db, user || null)
    if (path === '/api/login' || path === '/api/register') {
      const nextUser = await signIn(body, path === '/api/register')
      const nextToken = randomBytes(32).toString('hex')
      db.prepare('DELETE FROM sessions WHERE token_hash = ? OR expires <= ?').run(key ?? '', Date.now())
      db.prepare('INSERT INTO sessions(token_hash, username, expires) VALUES (?, ?, ?)').run(
        hash(nextToken),
        nextUser.username,
        Date.now() + lifetime * 1000,
      )
      setCookie(req, res, nextToken)
      return session(db, nextUser)
    }
    if (path === '/api/logout') {
      if (key) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(key)
      setCookie(req, res, '')
      return session(db, null)
    }
    if (!user) throw new LabError(401, '請先登入或重新登入。')
    if (path === '/api/results') {
      save(db, user.username, body)
      return session(db, user)
    }
    if (path === '/api/experiments') {
      saveExperiment(db, user.username, body)
      return session(db, user)
    }
    if (path === '/api/experiments/delete') {
      deleteExperiment(db, user.username, body)
      return session(db, user)
    }
    if (user.role !== 'teacher') throw new LabError(403, '僅限教師使用。')
    if (path === '/api/students') return students(db)
    if (path === '/api/active') {
      setActive(db, body)
      return students(db)
    }
    if (path === '/api/open') {
      setOpen(db, body)
      return session(db, user)
    }
    throw new LabError(404, '找不到指定服務。')
  }

  return function api(req, res, next) {
    const path = req.url.split('?')[0]
    if (!path.startsWith('/api/')) return next()
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    route(req, res, path)
      .then((data) => res.end(JSON.stringify(data)))
      .catch((error) => {
        const known = error instanceof LabError
        if (!known) console.error('Control Lab API', error)
        res.statusCode = known ? error.status : 500
        res.end(JSON.stringify({ error: known ? error.message : '伺服器發生錯誤，請稍後再試。' }))
      })
  }
}

export const api = createApi()
