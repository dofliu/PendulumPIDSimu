// Hosted edition. Sites authenticates the course owner, while students use
// independent course accounts. Database schema lives in drizzle/.
import { LabError, account } from '../server/validation.mjs'
import { grade, findLevel, labValues } from '../server/assessment.mjs'

const encoder = new TextEncoder()
const hex = (buffer) => Array.from(new Uint8Array(buffer), (n) => n.toString(16).padStart(2, '0')).join('')
const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)))
const hash = async (value) => hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
const cookie = '__Host-control_lab'
const maxAge = 7 * 86400
const teacher = { username: '@instructor', name: '授課教師', role: 'teacher' }
const demo = { username: '@demo', name: '體驗學生', role: 'student' }
const ownerOnly = (user) => user.role === 'teacher' || user.username === demo.username
const insist = (ok, status, msg) => {
  if (!ok) throw new LabError(status, msg)
}
const textOK = (v, n) =>
  typeof v === 'string' && v.trim() && v.trim().length <= n && !/[\u0000-\u001f\u007f]/.test(v)

async function digest(password, salt) {
  insist(
    typeof password === 'string' && password.length >= 8 && password.length <= 128,
    400,
    '密碼需為 8 至 128 個字元。',
  )
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: encoder.encode(salt), hash: 'SHA-256', iterations: 100000 },
    key,
    256,
  )
  return hex(bits)
}
function same(a, b) {
  if (!a || !b || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
async function payload(req) {
  insist(
    req.headers.get('x-control-lab') === '1' &&
      /^application\/json(;|$)/i.test(req.headers.get('content-type') || '') &&
      ['same-origin', null].includes(req.headers.get('sec-fetch-site')),
    403,
    '僅接受同站台的請求。',
  )
  const reader = req.body?.getReader()
  insist(reader, 400, '請提供表單。')
  let size = 0,
    json = ''
  const decoder = new TextDecoder()
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    insist(size <= 4096, 413, '表單資料過長。')
    json += decoder.decode(value, { stream: true })
  }
  try {
    const body = JSON.parse(json + decoder.decode())
    if (body && typeof body === 'object' && !Array.isArray(body)) return body
  } catch {}
  throw new LabError(400, '請提供有效的表單。')
}

export async function api(request, env) {
  const headers = new Headers({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' })
  const db = env.DB
  const query = (sql, ...params) => (params.length ? db.prepare(sql).bind(...params) : db.prepare(sql))
  const all = async (sql, ...params) => (await query(sql, ...params).all()).results
  const now = Date.now()
  const id = request.headers.get('oai-authenticated-user-id')
  const email = request.headers.get('oai-authenticated-user-email')
  const canTeach = Boolean(
    id && env.COURSE_OWNER && email && email.trim().toLowerCase() === env.COURSE_OWNER.trim().toLowerCase(),
  )
  const token = request.headers
    .get('cookie')
    ?.split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(cookie + '='))
    ?.slice(cookie.length + 1)
  const removeCookie = () =>
    headers.set('Set-Cookie', cookie + '=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax; Secure')
  const sessionKey = token && /^[a-f\d]{64}$/.test(token) ? await hash(token) : null
  async function session(user) {
    const closed = (await all('SELECT id FROM closed ORDER BY id')).map((r) => r.id)
    const basic = { user, closed, canTeach, hosted: true, siteAuthenticated: Boolean(id) }
    if (!user) return { ...basic, results: [], saved: [] }
    const [results, saved] = await Promise.all([
      all(
        'SELECT id, score, attempts, updatedAt FROM results WHERE username=? ORDER BY updatedAt DESC',
        user.username,
      ),
      all(
        'SELECT key, title, lab, params, date FROM experiments WHERE username=? ORDER BY date DESC',
        user.username,
      ),
    ])
    return { ...basic, results, saved: saved.map((row) => ({ ...row, params: JSON.parse(row.params) })) }
  }
  async function students() {
    const [users, results] = await Promise.all([
      all("SELECT username, name, active, role FROM users WHERE role='student' ORDER BY username"),
      all('SELECT username, id, score, attempts, updatedAt FROM results ORDER BY updatedAt DESC'),
    ])
    const roster = new Map(users.map((u) => [u.username, { ...u, active: !!u.active, results: [] }]))
    for (const { username, ...r } of results) roster.get(username)?.results.push(r)
    return [...roster.values()]
  }
  async function start(user) {
    const t = random(32)
    await db.batch([
      query('DELETE FROM sessions WHERE expires<=? OR token_hash=?', now, sessionKey),
      query(
        'INSERT INTO sessions(token_hash,username,expires,owner_id) VALUES (?,?,?,?)',
        await hash(t),
        user.username,
        now + maxAge * 1000,
        ownerOnly(user) ? id : null,
      ),
    ])
    headers.set(
      'Set-Cookie',
      cookie + '=' + t + '; Max-Age=' + maxAge + '; Path=/; HttpOnly; SameSite=Lax; Secure',
    )
    return session(user)
  }
  async function throttle(key, limit) {
    const period = 300000
    const bucket = await hash(key + ':' + Math.floor(now / period))
    const row = await query(
      'INSERT INTO throttle(bucket,counter,expiry) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET counter=counter+1 RETURNING counter',
      bucket,
      now + period,
    ).first()
    insist(row.counter <= limit, 429, '登入或註冊次數過多，請稍後再試。')
  }
  async function route() {
    const path = new URL(request.url).pathname.slice('/api/'.length)
    const read = path === 'students' || path === 'session'
    insist(request.method === (read ? 'GET' : 'POST'), 405, '不支援這個請求方式。')
    const body = read ? {} : await payload(request)
    if (path === 'logout') {
      if (sessionKey) await query('DELETE FROM sessions WHERE token_hash=?', sessionKey).run()
      removeCookie()
      return session(null)
    }
    if (path === 'owner' || path === 'demo') {
      insist(canTeach, 403, '請以網站擁有者的 ChatGPT 帳號登入。')
      const profile = path === 'owner' ? teacher : demo
      await query(
        'INSERT OR IGNORE INTO users(username,name,role) VALUES (?,?,?)',
        profile.username,
        profile.name,
        profile.role,
      ).run()
      if (path === 'demo') {
        const row = await query(
          "SELECT active FROM users WHERE username=? AND role='student'",
          demo.username,
        ).first()
        insist(row?.active, 403, '體驗學生已停用，請先在教師管理中啟用。')
      }
      return start(profile)
    }
    if (path === 'register' || path === 'login') {
      const username = account(body.username)
      const ip = request.headers.get('cf-connecting-ip') || 'classroom'
      await throttle('name:' + username, 16)
      await throttle('ip:' + ip, 300)
      await query('DELETE FROM throttle WHERE expiry<?', now).run()
      if (path === 'register') {
        insist(textOK(body.name, 40), 400, '請輸入 1 至 40 字的姓名。')
        const salt = random(16),
          name = body.name.trim()
        const res = await query(
          "INSERT OR IGNORE INTO users(username,name,role,salt,digest) VALUES (?,?,'student',?,?)",
          username,
          name,
          salt,
          await digest(body.password, salt),
        ).run()
        insist(res.meta.changes === 1, 409, '此學號已註冊，請登入。')
        return start({ username, name, role: 'student' })
      }
      const row = await query(
        "SELECT name, salt, digest, active FROM users WHERE username=? AND role='student'",
        username,
      ).first()
      const check = await digest(body.password, row?.salt ?? random(16))
      insist(same(row?.digest, check), 401, '帳號或密碼不正確。')
      insist(row.active, 403, '此帳號已停用，請聯絡授課教師。')
      return start({ username, name: row.name, role: 'student' })
    }
    const row =
      sessionKey &&
      (await query(
        'SELECT username,name,role,owner_id FROM sessions JOIN users USING(username) WHERE token_hash=? AND expires>? AND active=1',
        sessionKey,
        now,
      ).first())
    const user =
      row && (!ownerOnly(row) || (canTeach && id === row.owner_id))
        ? { username: row.username, name: row.name, role: row.role }
        : null
    if (path === 'session') return session(user)
    insist(user, 401, '請先登入或重新登入。')
    const username = user.username
    if (path === 'results') {
      const level = findLevel(body.id)
      const score = grade(level, body.params, body.answer)
      const saved = await query(
        `INSERT INTO results(username,id,score,attempts,updatedAt)
       SELECT ?,?,?,1,? WHERE NOT EXISTS(SELECT 1 FROM closed WHERE id=?)
       ON CONFLICT(username,id) DO UPDATE SET score=MAX(score,excluded.score),attempts=attempts+1,updatedAt=excluded.updatedAt`,
        username,
        level.id,
        score,
        now,
        level.id,
      ).run()
      insist(saved.meta.changes === 1, 403, '此關卡目前未開放。')
      return session(user)
    }
    if (path === 'experiments') {
      insist(textOK(body.title, 56), 400, '實驗名稱需為 1 到 56 個字。')
      const params = labValues(body.lab, body.params)
      await query(
        'INSERT INTO experiments(key,username,title,lab,params,date) VALUES (?,?,?,?,?,?)',
        random(16),
        username,
        body.title.trim(),
        body.lab,
        JSON.stringify(params),
        now,
      ).run()
      return session(user)
    }
    if (path === 'experiments/delete') {
      insist(typeof body.key === 'string', 400, '請指定實驗。')
      const del = await query('DELETE FROM experiments WHERE username=? AND key=?', username, body.key).run()
      insist(del.meta.changes === 1, 404, '找不到此實驗。')
      return session(user)
    }
    insist(user.role === 'teacher', 403, '此功能限授課教師使用。')
    if (path === 'students') return students()
    if (path === 'active') {
      const target = body.username === demo.username ? demo.username : account(body.username)
      insist(typeof body.active === 'boolean', 400, '請指定帳號狀態。')
      const ops = [
        query("UPDATE users SET active=? WHERE username=? AND role='student'", Number(body.active), target),
      ]
      if (!body.active) ops.push(query('DELETE FROM sessions WHERE username=?', target))
      await db.batch(ops)
      return students()
    }
    if (path === 'open') {
      const level = findLevel(body.id)
      insist(typeof body.open === 'boolean', 400, '請指定開放狀態。')
      await query(
        body.open ? 'DELETE FROM closed WHERE id=?' : 'INSERT OR IGNORE INTO closed(id) VALUES (?)',
        level.id,
      ).run()
      return session(user)
    }
    throw new LabError(404, '找不到指定服務。')
  }
  try {
    return Response.json(await route(), { headers })
  } catch (error) {
    if (!(error instanceof LabError)) console.error('ControlLab D1', error.message)
    return Response.json(
      { error: error instanceof LabError ? error.message : '課程服務暫時無法使用，請稍後再試。' },
      { status: error instanceof LabError ? error.status : 500, headers },
    )
  }
}
