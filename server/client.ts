import type { LabId, Params } from '../src/engine.ts'

export type User = { username: string; name: string; role: 'student' | 'teacher' }
export type Result = { id: string; score: number; attempts: number; updatedAt: number }
export type SavedExperiment = { key: string; title: string; lab: LabId; params: Params; date: number }
export type Session = {
  canTeach?: boolean
  hosted?: boolean
  siteAuthenticated?: boolean
  user: User | null
  results: Result[]
  closed: string[]
  saved: SavedExperiment[]
}
export type Student = User & { active: boolean; results: Result[] }

async function request<T>(endpoint: string, body?: object): Promise<T> {
  let response: Response
  try {
    response = await fetch('/api/' + endpoint, {
      method: body ? 'POST' : 'GET',
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json', 'X-Control-Lab': '1' } : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(12_000),
    })
  } catch {
    throw new Error('無法連線到課程伺服器，請稍後再試。')
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('此頁面尚未連接帳號服務，請聯絡授課教師。')
  }
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || '操作失敗，請稍後再試。')
  return data
}

export const client = {
  demo: () => request<Session>('demo', {}),
  owner: () => request<Session>('owner', {}),
  session: () => request<Session>('session'),
  register: (username: string, name: string, password: string) =>
    request<Session>('register', { username, name, password }),
  login: (username: string, password: string) => request<Session>('login', { username, password }),
  logout: () => request<Session>('logout', {}),
  save: (id: string, params: Record<string, number>, answer: number) =>
    request<Session>('results', { id, params, answer }),
  saveExperiment: (title: string, lab: LabId, params: Params) =>
    request<Session>('experiments', { title, lab, params }),
  deleteExperiment: (key: string) => request<Session>('experiments/delete', { key }),
  students: () => request<Student[]>('students'),
  setActive: (username: string, active: boolean) => request<Student[]>('active', { username, active }),
  setOpen: (id: string, open: boolean) => request<Session>('open', { id, open }),
}
