import { useState, useEffect, type FormEvent } from 'react'
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronRight,
  CircleCheck,
  Download,
  Flag,
  LockKeyhole,
  LogIn,
  RotateCw,
  ShieldCheck,
  Trash2,
  Users,
  Trophy,
} from 'lucide-react'
import { client, type Session, type Result, type Student } from '../server/client'
import {
  chapterNo,
  chapterIds,
  titles,
  icons,
  systemLabels,
  chapterOf,
  Modal,
  download,
  type Snapshot,
} from './common'
import { labs } from './engine'
import { levels } from './lessons'

export function Account({
  close,
  loggedIn,
  online,
  hosted,
}: {
  hosted?: boolean
  close: () => void
  loggedIn: (s: Session) => void
  online: boolean
}) {
  const [register, toggle] = useState(false)
  const [error, fail] = useState('')
  const [busy, setBusy] = useState(false)
  async function auth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const field = (s: string) => String(form.get(s))
    setBusy(true)
    try {
      const s = register
        ? await client.register(field('id'), field('name'), field('password'))
        : await client.login(field('id'), field('password'))
      loggedIn(s)
    } catch (e) {
      fail((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal title={register ? '註冊學生帳號' : '登入 ControlLab'} close={close}>
      <form onSubmit={auth}>
        <label>
          {register || hosted ? '學號' : '學號或教師帳號'}
          <input
            name="id"
            autoCapitalize="none"
            autoComplete="username"
            required
            minLength={2}
            maxLength={32}
            placeholder="輸入帳號"
          />
        </label>
        {register && (
          <label>
            姓名
            <input name="name" required autoComplete="name" maxLength={40} placeholder="輸入姓名" />
          </label>
        )}
        <label>
          密碼
          <input
            name="password"
            autoComplete={register ? 'new-password' : 'current-password'}
            type="password"
            required
            minLength={8}
            maxLength={128}
            placeholder="至少 8 個字元"
          />
        </label>
        <p className="muted">登入後可跨裝置查看關卡成績與實驗。訪客的練習紀錄會保留在此瀏覽器中。</p>
        {(!online || error) && (
          <p className="error" role="alert">
            {error || '目前無法連線到帳號服務，請確認伺服器已啟動。'}
          </p>
        )}
        <button className="primary full" disabled={busy}>
          <LogIn />
          {register ? '建立學生帳號' : '登入'}
        </button>
        <button
          type="button"
          className="link full"
          onClick={() => {
            toggle(!register)
            fail('')
          }}
        >
          {register ? '已有帳號，前往登入' : '第一次使用？註冊學生帳號'}
        </button>
      </form>
    </Modal>
  )
}

type CourseProps = { results: Result[]; closed: string[] }
export function Challenges({ results, closed, filter }: CourseProps & { filter?: string }) {
  const passed = results.filter((r) => r.score === 100).length
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>關卡挑戰</h1>
          <p>調整實驗參數並完成觀念題，兩項各占 50 分。</p>
        </div>
        <div className="progress">
          <Trophy />
          已通過 {passed} / {levels.length} 關<progress max={levels.length} value={passed} />
        </div>
      </div>
      <div className="course-filters">
        <a href="#levels" aria-current={!filter}>
          全部 42 關
        </a>
        {chapterIds.map((id) => (
          <a key={id} href={'#levels/' + id} aria-current={filter === id}>
            CH {chapterNo(id)}
          </a>
        ))}
      </div>
      <div className="chapter-grid">
        {chapterIds
          .filter((id) => !filter || !chapterIds.some((c) => c === filter) || id === filter)
          .map((id) => {
            const Icon = icons[id]
            return (
              <article className="card level-group" key={id}>
                <h2>
                  <Icon />
                  {titles[id]}
                  <span className="chapter">CH {chapterNo(id)}</span>
                </h2>
                {levels
                  .filter((l) => chapterOf(l.lab) === id)
                  .map((l, i) => {
                    const result = results.find((r) => r.id === l.id)
                    const locked = closed.includes(l.id)
                    return (
                      <a
                        key={l.id}
                        className="level-row"
                        aria-disabled={locked}
                        href={locked ? undefined : '#challenge/' + l.id}
                      >
                        <b>{i + 1}</b>
                        <div>
                          <h3>{l.title}</h3>
                          <span className="level-sub">
                            {systemLabels[l.lab]} ·{' '}
                            {locked ? (
                              '未開放'
                            ) : !result ? (
                              '尚未挑戰'
                            ) : result.score === 100 ? (
                              <strong>
                                <CircleCheck size={15} />
                                已通過
                              </strong>
                            ) : (
                              '最高 ' + result.score + ' 分'
                            )}
                          </span>
                        </div>
                        {locked ? <LockKeyhole /> : <ChevronRight />}
                      </a>
                    )
                  })}
              </article>
            )
          })}
      </div>
    </>
  )
}

const date = (ms: number) =>
  new Date(ms).toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
function Results({ results, closed, links = false }: CourseProps & { links?: boolean }) {
  return !results.length ? (
    <div className="empty">
      目前沒有作答紀錄
      {links && (
        <a href="#levels">
          開始挑戰
          <ArrowRight />
        </a>
      )}
    </div>
  ) : (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>關卡</th>
            <th>最佳成績</th>
            <th>作答次數</th>
            <th>最後作答</th>
          </tr>
        </thead>
        <tbody>
          {results.map((result) => {
            const l = levels.find((l) => l.id === result.id)
            if (!l) return null
            return (
              <tr key={result.id}>
                <td>
                  {links && !closed.includes(l.id) ? <a href={'#challenge/' + l.id}>{l.title}</a> : l.title}
                </td>
                <td>{result.score} 分</td>
                <td>{result.attempts}</td>
                <td>{date(result.updatedAt)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function Records({
  results,
  saved,
  remove,
  closed,
  login,
  guest,
}: CourseProps & {
  guest: boolean
  saved: Snapshot[]
  remove: (key: string) => Promise<void>
  login?: () => void
}) {
  const [confirm, ask] = useState<Snapshot>()
  const [error, fail] = useState('')
  const [deleting, setDeleting] = useState(false)
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>學習紀錄</h1>
          <p>{guest ? '訪客的成績與實驗只儲存在此瀏覽器。' : '關卡成績與已儲存的實驗會同步到你的帳號。'}</p>
        </div>
        {login && (
          <button className="secondary" onClick={login}>
            <LogIn />
            登入或註冊
          </button>
        )}
      </div>
      <div className="card records">
        <h2>
          <Bookmark />
          已儲存的實驗
        </h2>
        {!saved.length ? (
          <div className="empty">
            目前沒有儲存的實驗
            <a href="#lab">
              前往工作台
              <ArrowRight />
            </a>
          </div>
        ) : (
          saved.map((s) => (
            <div key={s.key} className="saved">
              <div>
                <h3>{s.title}</h3>
                <span>
                  {titles[s.lab]} · {date(s.date)}
                </span>
                <p>{labs[s.lab].params.map((field) => field.label + ' ' + s.params[field.key]).join('　')}</p>
              </div>
              <a className="secondary" href={'#lab/' + s.lab + '/' + s.key}>
                載入
                <ArrowRight />
              </a>
              <button
                className="icon"
                aria-label={'刪除 ' + s.title}
                onClick={() => {
                  fail('')
                  ask(s)
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))
        )}
      </div>
      <div className="card records">
        <h2>
          <Flag />
          關卡成績
        </h2>
        <Results results={results} closed={closed} links />
      </div>
      {confirm && (
        <Modal title="刪除實驗" close={() => ask(undefined)}>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <p>確定刪除「{confirm.title}」？刪除後無法還原。</p>
          <div className="action-row">
            <button className="secondary" onClick={() => ask(undefined)}>
              取消
            </button>
            <button
              className="primary"
              disabled={deleting}
              onClick={async () => {
                setDeleting(true)
                try {
                  await remove(confirm.key)
                  ask(undefined)
                } catch (e) {
                  fail((e as Error).message)
                } finally {
                  setDeleting(false)
                }
              }}
            >
              確認刪除
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

function exportScores(students: Student[]) {
  const quote = (v: string) => '"' + (/^[\s\uFEFF]*[=+@\-]/.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"'
  const rows = [
    [
      '學號',
      '姓名',
      '帳號狀態',
      '通過關數',
      ...levels.flatMap((l) => [l.title + '最佳成績', l.title + '嘗試次數']),
    ],
    ...students.map((s) => [
      s.username,
      s.name,
      s.active ? '啟用' : '停用',
      String(s.results.filter((r) => r.score === 100).length),
      ...levels.flatMap((l) => {
        const r = s.results.find((r) => r.id === l.id)
        return [String(r?.score ?? ''), String(r?.attempts ?? 0)]
      }),
    ]),
  ]
  download('ControlLab-成績.csv', rows.map((row) => row.map(quote).join(',')).join('\r\n'))
}

export function Teacher({ session, setSession }: { session: Session; setSession: (s: Session) => void }) {
  const [students, setStudents] = useState<Student[]>([])
  const [chapter, selectChapter] = useState('')
  const [view, setView] = useState<'students' | 'levels'>('students')
  const [selected, select] = useState<Student>()
  const [busy, setBusy] = useState(false)
  const [error, fail] = useState('')
  const [query, search] = useState('')
  const [target, ask] = useState<Student>()
  const filtered = students.filter((s) =>
    (s.username + ' ' + s.name).toLowerCase().includes(query.trim().toLowerCase()),
  )
  async function act(action: () => Promise<void>) {
    setBusy(true)
    fail('')
    try {
      await action()
    } catch (e) {
      fail((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const refresh = () =>
    act(async () => {
      const [list, s] = await Promise.all([client.students(), client.session()])
      setStudents(list)
      setSession(s)
    })
  useEffect(() => {
    void refresh()
  }, [])
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>課程管理</h1>
          <p>管理全班學生帳號、練習紀錄與關卡開放狀態。</p>
        </div>
        <div className="action-row">
          <button className="secondary" disabled={busy} onClick={refresh}>
            <RotateCw />
            更新
          </button>
          <button
            className="primary"
            disabled={!students.length || busy}
            onClick={() => exportScores(students)}
          >
            <Download />
            匯出成績
          </button>
        </div>
      </div>
      <div className="card records">
        <div className="tabs">
          <button aria-pressed={view === 'students'} onClick={() => setView('students')}>
            <Users />
            學生名單 ({students.length})
          </button>
          <button aria-pressed={view === 'levels'} onClick={() => setView('levels')}>
            <Flag />
            關卡管理
          </button>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {view === 'students' ? (
          <>
            <input
              type="search"
              value={query}
              aria-label="搜尋學生"
              placeholder="搜尋學號或姓名"
              onChange={(e) => search(e.target.value)}
            />
            {filtered.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>學號</th>
                      <th>姓名</th>
                      <th>通過關數</th>
                      <th>紀錄</th>
                      <th>帳號</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((s) => (
                      <tr key={s.username}>
                        <td>{s.username}</td>
                        <td>{s.name}</td>
                        <td>
                          {s.results.filter((r) => r.score === 100).length} / {levels.length}
                        </td>
                        <td>
                          <button className="link" onClick={() => select(s)}>
                            檢視
                          </button>
                        </td>
                        <td>
                          <button
                            className="secondary"
                            disabled={busy}
                            onClick={() => {
                              fail('')
                              ask(s)
                            }}
                          >
                            {s.active ? '停用' : '啟用'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty">{busy ? '讀取中…' : query ? '查無學生' : '尚未有學生註冊'}</div>
            )}
          </>
        ) : (
          <>
            <div className="course-filters">
              <button onClick={() => selectChapter('')} aria-pressed={!chapter}>
                全部關卡
              </button>
              {chapterIds.map((id) => (
                <button key={id} aria-pressed={id === chapter} onClick={() => selectChapter(id)}>
                  CH {chapterNo(id)}
                </button>
              ))}
            </div>
            {levels
              .filter((l) => !chapter || chapterOf(l.lab) === chapter)
              .map((l) => {
                const open = !session.closed.includes(l.id)
                return (
                  <div key={l.id} className="saved">
                    <div>
                      <h3>{l.title}</h3>
                      <span>
                        CH {chapterNo(l.lab)} · {titles[l.lab]}
                      </span>
                    </div>
                    <button
                      className={'secondary toggle ' + (open ? 'on' : '')}
                      disabled={busy}
                      aria-pressed={open}
                      aria-label={l.title}
                      onClick={() => act(async () => setSession(await client.setOpen(l.id, !open)))}
                    >
                      {open ? (
                        <>
                          <Check />
                          開放中
                        </>
                      ) : (
                        <>
                          <LockKeyhole />
                          已關閉
                        </>
                      )}
                    </button>
                  </div>
                )
              })}
          </>
        )}
      </div>
      {selected && (
        <Modal title={selected.name + ' · ' + selected.username} close={() => select(undefined)} wide>
          <Results results={selected.results} closed={session.closed} />
        </Modal>
      )}
      {target && (
        <Modal title="變更帳號狀態" close={() => ask(undefined)}>
          <p>
            確定{target.active ? '停用' : '啟用'}「{target.name}」的帳號？
            {target.active && '停用後將立即登出，保留原始成績。'}
          </p>
          <button
            className="primary"
            onClick={() => {
              ask(undefined)
              void act(async () => setStudents(await client.setActive(target.username, !target.active)))
            }}
          >
            <ShieldCheck />
            確認{target.active ? '停用' : '啟用'}
          </button>
        </Modal>
      )}
    </>
  )
}
