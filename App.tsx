import { useEffect, useState, useRef } from 'react'
import {
  FlaskConical,
  CircleHelp,
  ChevronDown,
  UserRound,
  GraduationCap,
  QrCode,
  Copy,
  ChartNoAxesColumn,
  LogOut,
  Flag,
  Settings2,
  LogIn,
  CircleCheck,
  BookOpen,
  ArrowRight,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { client, type Session, type Result } from './server/client'
import { type LabId, type Params, normalizeParams, simulate } from './src/engine'
import { levels, type Level } from './src/lessons'
import { labIds, Modal, readLocal, writeLocal, type Snapshot } from './src/common'
import Workbench from './src/Workbench'
import { Challenges, Records, Teacher, Account } from './src/Course'

type Menu = 'user' | 'help' | 'auth' | 'phone'
const offline = import.meta.env.MODE === 'offline'
const blank: Session = { user: null, closed: [], results: [], saved: [] }
const guestKey = 'cl:guest:results'
function getHash() {
  return location.hash.slice(1) || 'lab'
}

export default function App() {
  const [route, setRoute] = useState(getHash)
  const [session, setSession] = useState<Session>(blank)
  const revision = useRef(0)
  function sign(s: Session) {
    revision.current++
    setSession(s)
  }
  const [online, network] = useState(true)
  const [loading, setLoading] = useState(true)
  const [guest, record] = useState<Result[]>(() => readLocal(guestKey, []))
  const [menu, setMenu] = useState<Menu>()
  const [toast, notify] = useState('')
  const [lastLab, remember] = useState<LabId>('second')
  const user = session.user
  const key = 'cl:bookmarks:guest'
  const [local, save] = useState<Snapshot[]>(() => readLocal(key, []))
  const saved = user ? session.saved : local
  const menuRef = useRef<HTMLDivElement>(null)
  const [page, slug, bookmark] = route.split('/')
  const level = page === 'challenge' ? levels.find((l) => l.id === slug) : undefined
  const id = level?.lab ?? (labIds.includes(slug as LabId) ? (slug as LabId) : lastLab)
  const selected = bookmark ? saved.find((s) => s.key === bookmark && s.lab === id) : undefined
  const locked = !!level && session.closed.includes(level.id)
  const teacher = user?.role === 'teacher'
  const results = user ? session.results : guest
  useEffect(() => {
    let active = true
    function refresh() {
      if (offline) {
        setLoading(false)
        return
      }
      const current = ++revision.current
      client
        .session()
        .then((s) => {
          if (active && revision.current === current) {
            sign(s)
            network(true)
          }
        })
        .catch(() => {
          if (active && revision.current === current) network(false)
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }
    refresh()
    const change = () => {
      setRoute(getHash())
      setMenu(undefined)
      window.scrollTo(0, 0)
      refresh()
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.removeEventListener('hashchange', change)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  useEffect(() => {
    if (page === 'lab') remember(id)
  }, [page, id])
  useEffect(() => {
    const dismiss = (e: PointerEvent) => {
      if (menu === 'user' && !menuRef.current?.contains(e.target as Node)) setMenu(undefined)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menu === 'user') setMenu(undefined)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [menu])
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => notify(''), 3000)
    return () => clearTimeout(timer)
  }, [toast])
  function close() {
    setMenu(undefined)
  }
  function auth() {
    setMenu(offline ? 'help' : 'auth')
  }
  const [switching, switchRole] = useState(false)
  const teach = () => changeRole('owner')
  const demo = () => changeRole('demo')
  async function changeRole(role: 'owner' | 'demo') {
    if (switching) return
    close()
    switchRole(true)
    try {
      sign(await client[role]())
      location.hash = role === 'owner' ? 'teacher' : 'levels'
      if (role === 'demo') notify('已切換為體驗學生')
    } catch (e) {
      notify((e as Error).message)
    } finally {
      switchRole(false)
    }
  }
  async function logout() {
    close()
    try {
      sign(await client.logout())
      location.hash = 'lab/' + lastLab
      notify('已登出')
    } catch (e) {
      notify((e as Error).message)
    }
  }
  async function submit(l: Level, p: Params, answer: number) {
    if (user) {
      sign(await client.save(l.id, p, answer))
    } else {
      const existing = guest.find((r) => r.id === l.id)
      const score = 50 * (Number(l.check(p, simulate(l.lab, p))) + Number(l.correct === answer))
      const next = [
        {
          id: l.id,
          score: Math.max(existing?.score ?? 0, score),
          attempts: (existing?.attempts ?? 0) + 1,
          updatedAt: Date.now(),
        },
        ...guest.filter((r) => r.id !== l.id),
      ]
      writeLocal(guestKey, next)
      record(next)
    }
  }
  function editLocal(data: Snapshot[]) {
    try {
      writeLocal(key, data)
      save(data)
    } catch {
      throw new Error('瀏覽器無法儲存，請檢查儲存空間與權限。')
    }
  }
  async function saveExperiment(title: string, params: Params) {
    if (user) sign(await client.saveExperiment(title, id, params))
    else editLocal([{ key: Date.now().toString(36), title, date: Date.now(), params, lab: id }, ...local])
    notify('已儲存至學習紀錄')
  }
  async function removeExperiment(k: string) {
    if (user) sign(await client.deleteExperiment(k))
    else editLocal(local.filter((s) => s.key !== k))
    notify('已刪除實驗')
  }
  const nav = [
    { page: 'lab', href: '#lab/' + lastLab, title: '實驗工作台', Icon: FlaskConical },
    { page: 'levels', href: '#levels', title: '關卡挑戰', Icon: Flag },
    { page: 'records', href: '#records', title: '學習紀錄', Icon: ChartNoAxesColumn },
    ...(teacher || session.canTeach
      ? [{ page: 'teacher', href: '#teacher', title: '課程管理', Icon: Settings2 }]
      : []),
  ]
  const phoneRoute =
    page === 'lab'
      ? 'lab/' + id
      : page === 'challenge' && level
        ? 'challenge/' + level.id
        : ['levels', 'records', 'student', 'teacher'].includes(page)
          ? page
          : 'lab/second'
  const phoneLink = location.origin + '/#' + phoneRoute
  const active = page === 'challenge' ? 'levels' : page
  return (
    <>
      <header className="topbar">
        <div className="wrap bar-inner">
          <a className="brand" href={'#lab/' + lastLab}>
            <img alt="" src="./mark.svg" width="37" height="37" />
            ControlLab
            <span>自動控制與實習</span>
          </a>
          <nav aria-label="主選單">
            {nav.map((n) => (
              <a key={n.page} href={n.href} aria-current={active === n.page ? 'page' : undefined}>
                <n.Icon />
                {n.title}
              </a>
            ))}
          </nav>
          <div className="user-tools">
            <button
              className="icon help"
              aria-label="使用說明"
              title="使用說明"
              onClick={() => setMenu('help')}
            >
              <CircleHelp />
            </button>
            <div ref={menuRef} className="account">
              <button
                className="profile"
                aria-label="帳號選單"
                aria-expanded={menu === 'user'}
                onClick={() => setMenu(menu === 'user' ? undefined : 'user')}
              >
                <span className="avatar">{user ? user.name.slice(0, 1) : <UserRound size={19} />}</span>
                <span>{user?.name ?? (offline ? '離線練習' : '訪客模式')}</span>
                <ChevronDown size={15} />
              </button>
              {menu === 'user' && (
                <div className="dropdown">
                  <div className="user-intro">
                    <strong>{user?.name || (offline ? '離線練習' : '訪客模式')}</strong>
                    <span>
                      {user
                        ? (teacher ? '教師' : '學生') + ' · ' + user.username
                        : offline
                          ? '離線版僅在本機保存學習紀錄'
                          : '登入可跨裝置同步關卡成績與實驗'}
                    </span>
                  </div>
                  {session.canTeach && !teacher && (
                    <button onClick={teach}>
                      <Settings2 />
                      進入教師管理
                    </button>
                  )}
                  {session.canTeach && user?.username !== '@demo' && (
                    <button onClick={demo} disabled={switching}>
                      <GraduationCap />
                      以體驗學生進入
                    </button>
                  )}
                  {session.hosted && (
                    <button onClick={() => setMenu('phone')}>
                      <QrCode />
                      手機掃碼開啟
                    </button>
                  )}
                  {user ? (
                    <>
                      {teacher && (
                        <a href="#teacher" onClick={close}>
                          <Settings2 />
                          課程管理
                        </a>
                      )}
                      <button onClick={logout}>
                        <LogOut />
                        登出
                      </button>
                    </>
                  ) : offline ? (
                    <a href="#records" onClick={close}>
                      <ChartNoAxesColumn />
                      查看學習紀錄
                    </a>
                  ) : (
                    <>
                      <button onClick={auth}>
                        <LogIn />
                        {session.hosted ? '學生登入／註冊' : '學生／教師登入'}
                      </button>
                      {session.hosted && !session.canTeach && (
                        <a href="#teacher" onClick={close}>
                          <Settings2 />
                          教師登入
                        </a>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="wrap">
        {page === 'levels' || (page === 'challenge' && (!level || locked)) ? (
          <>
            {locked && <p className="warning">此關卡目前未開放。</p>}
            <Challenges results={results} closed={session.closed} filter={slug} />
          </>
        ) : page === 'records' ? (
          <Records
            results={results}
            closed={session.closed}
            saved={saved}
            guest={!user}
            login={!user && !offline ? auth : undefined}
            remove={removeExperiment}
          />
        ) : page === 'student' ? (
          <section className="card empty admin-guard">
            <h2>
              <GraduationCap />
              學生實驗室
            </h2>
            {loading ? (
              <p>讀取中…</p>
            ) : offline ? (
              <p>離線版會在本機保存練習紀錄。</p>
            ) : (
              <>
                {session.canTeach && user?.username !== '@demo' && (
                  <>
                    <p>使用專屬的體驗帳號挑戰 42 關，成績會出現在教師的學生名單。手機和電腦可共用這份紀錄。</p>
                    <button className="primary" onClick={demo} disabled={switching}>
                      <GraduationCap />
                      以體驗學生進入
                    </button>
                  </>
                )}
                {user?.role === 'student' ? (
                  <>
                    <p>目前以「{user.name}」登入。</p>
                    <a className="primary" href="#levels">
                      <Flag />
                      前往關卡挑戰
                    </a>
                    <a href="#records">查看學習紀錄</a>
                  </>
                ) : (
                  <button className={session.canTeach ? 'secondary' : 'primary'} onClick={auth}>
                    <LogIn />
                    學生登入／註冊
                  </button>
                )}
              </>
            )}
            <a href="#lab/second">前往實驗工作台</a>
          </section>
        ) : page === 'teacher' ? (
          teacher ? (
            <Teacher session={session} setSession={sign} />
          ) : (
            <div className="card empty admin-guard">
              <h2>
                <Settings2 />
                課程管理
              </h2>
              {offline ? (
                '請使用伺服器版管理課程。'
              ) : loading ? (
                '讀取中…'
              ) : session.canTeach ? (
                <>
                  <p>你已通過網站擁有者驗證，切換後即可管理關卡與學生成績。</p>
                  <button className="primary" disabled={switching} onClick={teach}>
                    進入教師管理
                  </button>
                </>
              ) : session.hosted && !session.siteAuthenticated ? (
                <a className="primary" target="_top" href="/signin-with-chatgpt?returnTo=%2F%23teacher">
                  以網站擁有者的 ChatGPT 帳號登入
                </a>
              ) : session.hosted || user ? (
                '此頁面僅開放授課教師。請使用網站擁有者帳號。'
              ) : (
                <button className="primary" onClick={auth}>
                  教師登入
                </button>
              )}
            </div>
          )
        ) : (
          <Workbench
            key={route + (selected?.key || '')}
            id={id}
            level={level}
            submit={submit}
            closed={session.closed}
            initial={selected ? normalizeParams(id, selected.params) : undefined}
            onSave={saveExperiment}
            loggedIn={!!user}
          />
        )}
      </main>
      {menu === 'auth' && (
        <Account
          hosted={session.hosted}
          online={online}
          close={close}
          loggedIn={(s) => {
            sign(s)
            network(true)
            close()
            notify('已登入 ' + s.user?.name)
            if (s.user?.role === 'teacher') location.hash = 'teacher'
            else if (page === 'student' || page === 'teacher') location.hash = 'levels'
          }}
        />
      )}
      {menu === 'phone' && (
        <Modal title="手機掃碼開啟" close={close}>
          <div className="phone-code">
            <QRCodeSVG
              value={phoneLink}
              size={204}
              level="M"
              marginSize={4}
              fgColor="#20223b"
              title="目前頁面網址"
            />
            <p>掃描後會開啟同一頁。請在手機登入相同帳號，就能在「學習紀錄」載入已儲存的實驗。</p>
            <a href={phoneLink}>{phoneLink}</a>
            <button
              className="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(phoneLink)
                  notify('已複製網址')
                  close()
                } catch {
                  notify('請長按網址複製')
                }
              }}
            >
              <Copy />
              複製網址
            </button>
          </div>
        </Modal>
      )}
      {menu === 'help' && (
        <Modal title="使用說明" close={close} wide>
          <div className="guide">
            <h3>
              <FlaskConical />
              自由實驗
            </h3>
            <p>
              點選「全部實驗」切換七個章節，每章可選三個系統。拖動滑桿或輸入數字後按
              Enter，曲線與性能指標會重新計算。點選「開始模擬」觀察動作，也可拖動時間軸或點選曲線定位。
            </p>
            <h3>
              <BookOpen />
              搭配講義練習
            </h3>
            <p>
              每章的實驗講義都包含公式、觀察步驟與對應挑戰。下載圖示可匯出曲線資料。「儲存實驗」則會把參數留在學習紀錄，之後可重新載入。
            </p>
            <h3>
              <Flag />
              練習與測驗
            </h3>
            <p>
              每關有一個參數調整目標和一道觀念題。按「作答與檢查」送出答案，即可看到成績與解析，並重試未完成的題目。
            </p>
            <h3>
              <UserRound />
              學生與教師
            </h3>
            <p>
              {offline
                ? '此為離線練習版，所有紀錄僅保存在本機。登入與教師功能請使用伺服器版。'
                : '在右上角的帳號選單登入或註冊學生帳號，即可跨裝置同步關卡成績與實驗。教師可從課程管理檢視學生、開放關卡與匯出成績。'}
            </p>
            <a href="#levels" onClick={close}>
              查看全部關卡
              <ArrowRight size={16} />
            </a>
          </div>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <CircleCheck size={18} />
          {toast}
        </div>
      )}
    </>
  )
}
