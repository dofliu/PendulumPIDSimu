import { memo, useState, useEffect, useMemo, useRef, type CSSProperties } from 'react'
import {
  SlidersHorizontal,
  RotateCcw,
  Play,
  Pause,
  SkipBack,
  Box,
  Maximize2,
  Minimize2,
  ChevronDown,
  Activity,
  Bookmark,
  Download,
  Sigma,
  Lightbulb,
  Timer,
  TrendingUp,
  Layers,
  Goal,
  Flag,
  ArrowRight,
  CircleCheck,
  CircleX,
  BookOpen,
  ChartNoAxesCombined,
  Waves,
  Radio,
  MoveHorizontal,
  ChartSpline,
  ChevronsUp,
  ScanLine,
  CircleHelp,
} from 'lucide-react'
import { defaults, labs, simulate, type Param, type Params, type LabId, type Simulation } from './engine'
import { derivations } from './derivations'
import { levels, type Level } from './lessons'
import {
  Modal,
  MathText,
  chapterIds,
  chapterNo,
  chapterOf,
  systems,
  systemLabels,
  titles,
  icons,
  download,
} from './common'
import { Machine } from './Machine'
import { ResponseChart, BodeChart } from './Chart'

const rangeStyle = (n: number) => ({ '--progress': Math.min(100, Math.max(0, n * 100)) + '%' }) as CSSProperties
const modelNames: Partial<Record<LabId, string>> = {
  dynamics: '質量－彈簧－阻尼系統',
  blocks: '負回授方塊圖',
  transfer: '極零點圖',
  first: '水槽液位系統',
  second: '質量－彈簧－阻尼系統',
  frequency: '正弦穩態響應',
  pid: 'PID 閉迴路系統',
}
const mode = (n: number) => (!n ? '無阻尼' : n < 1 ? '欠阻尼' : n === 1 ? '臨界阻尼' : '過阻尼')
const fmt = (n: number, step: number) => n.toFixed(step < 0.1 ? 2 : 1)

function Parameter({ param, value, update }: { param: Param; value: number; update: (value: number) => void }) {
  const { key, min, max, step, label, symbol, unit } = param
  const [editing, draft] = useState<string>()
  function commit() {
    if (editing?.trim() && Number.isFinite(Number(editing))) {
      const snapped = min + Math.round((Number(editing) - min) / step + 1e-9) * step
      update(Number(Math.min(max, Math.max(min, snapped)).toFixed(3)))
    }
    draft(undefined)
  }
  return (
    <div className="parameter">
      <div className="parameter-title">
        <label htmlFor={key + '-num'}>
          {label} <MathText tex={symbol} />
        </label>
        <div className="number-entry">
          <input
            id={key + '-num'}
            aria-label={label}
            type="number"
            min={min}
            max={max}
            step={step}
            inputMode="decimal"
            value={editing ?? fmt(value, step)}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => draft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
              if (e.key === 'Escape') draft(undefined)
            }}
          />
          {unit && <span>{unit}</span>}
        </div>
      </div>
      <input
        className="slider"
        aria-label={label + '滑桿'}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={rangeStyle((value - min) / (max - min))}
        onChange={(e) => update(Number(e.target.value))}
      />
      <div className="limits">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  )
}

const Metrics = memo(function Metrics({ sim }: { sim: Simulation }) {
  const glyphs = sim.bode ? [Radio, Waves, Activity, MoveHorizontal] : [TrendingUp, Timer, ChevronsUp, ScanLine]
  const desc = sim.bode
    ? [
        '輸出與輸入振幅比的分貝值',
        '輸出相對輸入的相位差',
        '振幅響應達峰值時的正角頻率',
        '振幅降至直流值的 1/√2 時的角頻率',
      ]
    : [
        '從目標變化量的 10% 升至 90% 所需時間',
        '輸出達到最大超越量的時間',
        '峰值超過穩態值的百分比',
        '進入並保持在穩態值 ±2% 範圍的時間',
      ]
  return (
    <section className="card metrics" aria-label="性能指標">
      {sim.metrics.map(({ key, label, symbol, value, unit }, i) => {
        const Icon = glyphs[i]
        return (
          <div className={'metric metric-' + i} key={key} title={desc[i]}>
            <div className="metric-icon">
              <Icon size={21} />
            </div>
            <div>
              <div className="metric-name">
                {label} <MathText tex={symbol} />
              </div>
              <div className="metric-data">
                {value == null ? '—' : value.toFixed(2)} {value != null && <small>{unit}</small>}
              </div>
            </div>
          </div>
        )
      })}
    </section>
  )
})

function Task({
  level,
  p,
  sim,
  submit,
  closed,
}: {
  level: Level
  p: Params
  sim: Simulation
  submit: Submit
  closed: string[]
}) {
  const [open, show] = useState(false)
  const [hint, hints] = useState(false)
  const [answer, choose] = useState<number>()
  const [outcome, setOutcome] = useState<{ tuned: boolean; right: boolean }>()
  const [busy, setBusy] = useState(false)
  const [error, failed] = useState('')
  const tuned = level.check(p, sim)
  const next = levels.slice(levels.indexOf(level) + 1).find((l) => !closed.includes(l.id))
  async function grade() {
    if (answer == null || busy) return
    setBusy(true)
    try {
      await submit(level, p, answer)
      setOutcome({ tuned, right: level.correct === answer })
    } catch (e) {
      failed((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  function close() {
    if (busy) return
    show(false)
    if (outcome) choose(undefined)
    setOutcome(undefined)
    failed('')
  }
  return (
    <div className="task card">
      <div>
        <h3>
          <Flag size={17} />
          {level.title}
        </h3>
        <p>{level.goal}</p>
        {hint && <p className="tip">提示　{level.hint}</p>}
      </div>
      <div className="action-row">
        <button className="text-button" onClick={() => hints(!hint)}>
          <Lightbulb />
          {hint ? '收起提示' : '查看提示'}
        </button>
        <button className="primary" onClick={() => show(true)}>
          作答與檢查
          <ArrowRight />
        </button>
      </div>
      {open && (
        <Modal title={level.title} close={close}>
          <p className={'checkline ' + (tuned ? 'success' : 'warning')}>
            {tuned ? <CircleCheck /> : <Goal />}實作目標{tuned ? '已達成' : '尚未達成'}
          </p>
          <p>{level.goal}</p>
          <h3>{level.question}</h3>
          <div className="choices">
            {level.choices.map((v, i) => (
              <button
                key={v}
                disabled={!!outcome || busy}
                aria-pressed={answer === i}
                className={outcome && i === level.correct ? 'right' : ''}
                onClick={() => choose(i)}
              >
                {'ABC'[i]}.　{v}
              </button>
            ))}
          </div>
          {outcome ? (
            <div>
              <p className={'checkline ' + (outcome.tuned && outcome.right ? 'success' : 'warning')}>
                {outcome.tuned && outcome.right ? <CircleCheck /> : <CircleX />}
                {50 * (Number(outcome.tuned) + Number(outcome.right))} 分・
                {outcome.tuned && outcome.right
                  ? '過關成功'
                  : outcome.right
                    ? '請再調整參數'
                    : '再試一次觀念題'}
              </p>
              <p>{level.explanation}</p>
              <div className="action-row">
                <a className="secondary" href="#levels">
                  所有關卡
                </a>
                {outcome.right && outcome.tuned && next ? (
                  <a className="primary" href={'#challenge/' + next.id}>
                    下一關
                    <ArrowRight />
                  </a>
                ) : (
                  <button className="primary" onClick={close}>
                    回實驗台
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <p className="muted">實作與觀念題各占 50 分，兩者答對即可過關。</p>
              {error && <p className="error">{error}</p>}
              <div className="action-row">
                <button className="secondary" onClick={close} disabled={busy}>
                  返回調整
                </button>
                <button className="primary" disabled={busy || answer == null} onClick={grade}>
                  送出答案
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}

type Submit = (l: Level, params: Params, answer: number) => Promise<void>
type LabProps = {
  id: LabId
  level?: Level
  initial?: Params
  loggedIn: boolean
  onSave: (title: string, p: Params) => Promise<void>
  submit: Submit
  closed: string[]
}
type Overlay = 'chapter' | 'save' | 'guide' | 'model' | 'plot'
const guideText: Record<LabId, string> = {
  motor: '先提高電壓，接著只改轉動慣量。比較起轉斜率與最後的角速度，判斷哪個參數會改變穩態。',
  rocket:
    '先固定淨推力與質量之比，再把阻力加倍。用曲線找出終端速度與達到 63.2% 的時間。動畫是懸停附近的垂直小訊號示意，沒有軌道或姿態預測。',
  cruise: '保持目標速度不變，先調高控制增益，再改變車身質量。記下穩態誤差，與第七章的汽車定速 PID 比較。',
  servo: '將感測器增益從 1 改為 0.5，觀察實際角度與指令的差異。再增加速度阻尼，找出抑制振盪的設定。',
  gears: '固定輸入軸角度，比較減速比 2 和 4 的負載終值。接著調整聯軸器剛性，觀察振盪週期如何變化。',
  pump: '先令兩級時間常數相同，再只增加管路時間常數。比較流量達到終值 90% 的時間與最終流量。',
  fan: '固定工作週期，增加時間常數來模擬慣性較大的扇葉。調整工作週期，檢查轉速的終值是否成比例。',
  oven: '先調整熱容量，再調整散熱係數。觀察溫升速度與穩態溫度，注意溫升還需加上室溫才是爐溫。',
  pendulum:
    '這是直立點附近的線性模型。固定小角度指令，調整擺長與速度回授，找出臨界阻尼附近的響應。此處不模擬大角度擺起。',
  drone: '固定目標高度，模擬掛載重物後增加質量。逐步調整速度增益，讓懸停附近的定高響應減少振盪。',
  suspension: '點選波德圖找到車身位移放大最明顯的頻率。增加阻尼後，切到時域觀察路面起伏和車身位移的相位差。',
  antenna: '調高輸入頻率，觀察天線開始落後的時機。比較兩種驅動時間常數造成的頻寬與共振峰變化。',
  carpid: '先把積分與微分調到零，對照第二章的比例回授。加入積分以降低穩態誤差，再加入微分觀察超越量。',
  dronepid:
    '先關閉積分並調整微分，找出平穩的高度響應。再打開積分，檢查本身帶積分器的高度模型是否出現額外超越。',
  dynamics:
    '先固定質量與彈簧剛性，將阻尼係數降至零，再逐步增加。比較小車每次到達的最遠位置，確認阻尼如何耗散能量。位移按平衡位置等比例縮放。',
  blocks:
    '先設 H = 0 測試開迴路，再設 H = 1。沿方塊圖比較誤差信號、回授量和穩態輸出。前向路徑的極點是否因閉合迴路而移動？',
  transfer:
    '極點和零點距離為正數，圖上的位置在負實軸。把零點距離設為其中一個極點距離，觀察極零相消如何改變響應。圖下的長條表示個別指數因子的衰減。',
  first:
    '把時間常數改為 2 s，拖曳時間軸到 2 s，檢查液位是否到達穩態的 63.2%。改變增益後比較相對比例。水槽液位按本次穩態值縮放。',
  second:
    '依序切換欠阻尼、臨界阻尼與過阻尼。比較第一次到達目標的時間與超越量。模型將外力除以彈簧剛性作為輸入，位移按本次階躍振幅縮放。',
  frequency:
    '點選波德圖改變驅動頻率，再切換到時域曲線比較正弦輸入和穩態輸出的振幅與相位。小車行程按各次輸出振幅縮放。掃頻範圍為 0.1～100 rad/s，動畫輸入頻率最高為 20 rad/s。',
  pid: '先將積分與微分增益設為零，觀察比例控制的穩態誤差。再逐漸增加積分增益，最後用微分項抑制振盪。模型採理想微分，未包含雜訊、飽和與致動器限制。',
}

export default function Workbench({ id, level, initial, onSave, submit, closed, loggedIn }: LabProps) {
  const lab = labs[id]
  const chapter = chapterOf(id)
  const options = systems(chapter)
  const [saveError, failSave] = useState('')
  const [saving, setSaving] = useState(false)
  const [p, setParams] = useState<Params>(() => initial ?? defaults(id))
  const sim = useMemo(() => simulate(id, p), [id, p])
  const [overlay, setOverlay] = useState<Overlay>()
  const [index, setIndex] = useState(0)
  const [running, run] = useState(false)
  const [speed, rate] = useState(1)
  const [bode, setBode] = useState(!!sim.bode)
  const frame = useRef(0)
  const point = sim.points[index]
  const zeta = id === 'dynamics' ? p.c / (2 * Math.sqrt(p.k * p.m)) : p.zeta
  const last = sim.points.length - 1
  function seek(next: number) {
    run(false)
    setIndex(next)
    frame.current = next
  }
  function play() {
    if (index === last) seek(0)
    run(!running)
  }
  function reset() {
    seek(0)
    setParams(defaults(id))
    rate(1)
  }
  function update(key: string, value: number) {
    setParams((prev) => ({ ...prev, [key]: value }))
  }
  const close = () => setOverlay(undefined)
  const expanded = overlay === 'plot' || overlay === 'model'
  useEffect(() => {
    if (!expanded) return
    const exit = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOverlay(undefined)
    }
    window.addEventListener('keydown', exit)
    return () => window.removeEventListener('keydown', exit)
  }, [expanded])
  useEffect(() => {
    if (!running) return
    let prev = performance.now()
    let request = 0
    const tick = (ms: number) => {
      frame.current = Math.min(last, frame.current + (Math.max(0, Math.min(ms - prev, 150)) * speed) / 10)
      prev = ms
      setIndex(Math.floor(frame.current))
      if (frame.current >= last) run(false)
      else request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(request)
  }, [running, speed, last])
  function exportData() {
    const csv =
      bode && sim.bode
        ? ['omega_rad_s,gain_db,phase_deg', ...sim.bode.map((d) => [d.omega, d.db, d.phase].join(','))]
        : ['t_s,input,output', ...sim.points.map((d) => [d.t, d.input, d.output].join(','))]
    download('ControlLab-' + id + (bode ? '-bode' : '') + '.csv', csv.join('\r\n'))
  }
  const expand = (which: 'model' | 'plot') => {
    const label = overlay === which ? '縮小' : '放大' + (which === 'model' ? '模型' : '圖表')
    return (
      <button
        className="icon"
        aria-label={label}
        title={label}
        onClick={() => setOverlay(overlay === which ? undefined : which)}
      >
        {overlay === which ? <Minimize2 /> : <Maximize2 />}
      </button>
    )
  }
  const caption = index === last ? '重新播放' : running ? '暫停模擬' : index > 0 ? '繼續模擬' : '開始模擬'
  const playControl = (
    <button className="primary play" onClick={play}>
      {running ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      {caption}
    </button>
  )
  const timeline = (
    <div className="timeline">
      <button className="tiny-play" aria-label={caption} onClick={play}>
        {running ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      </button>
      <button className="icon" onClick={() => seek(0)} aria-label="回到起點" title="回到起點">
        <SkipBack size={16} fill="currentColor" />
      </button>
      <input
        type="range"
        className="slider track"
        aria-label="模擬時間"
        aria-valuetext={point.t.toFixed(2) + ' 秒'}
        min={0}
        max={last}
        value={index}
        style={rangeStyle(index / last)}
        onChange={(e) => seek(Number(e.target.value))}
      />
      <span className="elapsed">
        {point.t.toFixed(2)} <span>/ 10 s</span>
      </span>
      <label className="speed">
        <select value={speed} aria-label="播放速度" onChange={(e) => rate(Number(e.target.value))}>
          {[0.25, 0.5, 1, 1.5, 2].map((n) => (
            <option value={n} key={n}>
              {n}×
            </option>
          ))}
        </select>
        <ChevronDown size={13} />
      </label>
    </div>
  )
  const free = !level
  return (
    <>
      <div className="workspace-heading">
        <button
          className="title-button"
          aria-label={'切換章節，' + titles[chapter]}
          onClick={() => setOverlay('chapter')}
        >
          <span className="chapter">CH {chapterNo(id)}</span>
          <h1>{titles[chapter]}</h1>
          <ChevronDown size={21} />
        </button>
        <div className="action-row">
          <button className="secondary" onClick={() => setOverlay('guide')}>
            <BookOpen />
            實驗講義
          </button>
          <button
            className="secondary"
            onClick={() => {
              failSave('')
              setOverlay('save')
            }}
          >
            <Bookmark />
            儲存實驗
          </button>
        </div>
      </div>
      <div className="systems-row">
        <div className="system-options" aria-label="本章實驗系統">
          {options.map((item, i) => (
            <a
              key={item}
              href={'#lab/' + item}
              aria-current={item === id ? 'true' : undefined}
              onClick={(e) => {
                if (item === id && !level) e.preventDefault()
              }}
            >
              <span>0{i + 1}</span>
              {systemLabels[item]}
            </a>
          ))}
        </div>
        <button className="all-systems" onClick={() => setOverlay('chapter')}>
          <Layers size={16} />
          全部實驗
        </button>
      </div>
      {level && <Task level={level} p={p} sim={sim} submit={submit} closed={closed} />}
      {expanded && <div className="backdrop" onClick={close} />}
      <div className="lab-grid">
        <section className="card controls">
          <div className="card-head">
            <h2>
              <SlidersHorizontal />
              參數設定
            </h2>
            <button className="text-button" onClick={reset}>
              <RotateCcw />
              重設
            </button>
          </div>
          <div className={'fields count-' + lab.params.length}>
            {lab.params.map((param) => (
              <Parameter
                key={param.key}
                param={param}
                value={p[param.key]}
                update={(v) => update(param.key, v)}
              />
            ))}
            {id === 'second' && (
              <div className="presets">
                <h3>阻尼預設</h3>
                <div className="segmented">
                  {[0.25, 1, 1.5].map((n) => (
                    <button key={n} aria-pressed={mode(n) === mode(p.zeta)} onClick={() => update('zeta', n)}>
                      {mode(n)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          {playControl}
        </section>

        <section className={'card model-panel' + (overlay === 'model' ? ' expanded' : '')}>
          <div className="card-head">
            <h2>
              <Box />
              系統模型
            </h2>
            {Number.isFinite(zeta) && <span className="tag">{mode(zeta)}</span>}
            {expand('model')}
          </div>
          <div className="stage">
            <Machine id={id} p={p} sim={sim} index={index} />
            <div className="model-caption">
              {index === 0
                ? (modelNames[id] ?? lab.title)
                : '輸入 ' +
                  point.input.toFixed(2) +
                  ' ' +
                  lab.inputUnit +
                  '　輸出 ' +
                  point.output.toFixed(3) +
                  ' ' +
                  lab.outputUnit}
            </div>
          </div>
          {timeline}
          {overlay === 'model' && playControl}
        </section>
        <section className={'card plot-panel' + (overlay === 'plot' ? ' expanded' : '')}>
          <div className="card-head">
            <h2>
              <Activity />
              {sim.bode ? (bode ? '波德圖' : '正弦響應') : '階躍響應'}
            </h2>
            {sim.bode && (
              <button className="switch-chart" onClick={() => setBode(!bode)}>
                <ChartSpline size={16} />
                {bode ? '時域' : '頻域'}
              </button>
            )}
            <button className="icon" onClick={exportData} aria-label="下載曲線 CSV" title="下載曲線 CSV">
              <Download />
            </button>
            {expand('plot')}
          </div>
          {bode ? (
            <BodeChart sim={sim} omega={p.omega} change={(v) => update('omega', v)} />
          ) : (
            <ResponseChart sim={sim} index={index} seek={seek} lab={lab} />
          )}
          {overlay === 'plot' && !bode && (
            <>
              {timeline}
              {playControl}
            </>
          )}
        </section>
        <Metrics sim={sim} />
      </div>
      <div className="study">
        <section className="card formula">
          <h2>
            <Sigma />
            {id === 'dynamics'
              ? '運動方程式與轉移函數'
              : id === 'pid'
                ? '控制器與閉迴路轉移函數'
                : sim.bode
                  ? '頻率響應函數'
                  : chapter !== id
                    ? '系統方程式與轉移函數'
                    : '轉移函數'}
          </h2>
          <div className="equation">
            <MathText tex={lab.formula} display />
            <ArrowRight />
            <MathText tex={sim.formula} display />
          </div>
        </section>
        <section className="card analysis">
          <h2>
            <Lightbulb />
            理論分析
          </h2>
          <p>{sim.analysis}</p>
          <p>{lab.theory}</p>
        </section>
      </div>
      <div className="lab-bottom">
        <a href={free ? '#levels/' + chapter : '#lab/' + id}>
          <Flag size={16} />
          {free ? '前往關卡挑戰' : '回到自由實驗'}
          <ArrowRight size={15} />
        </a>
      </div>
      {overlay === 'chapter' && (
        <Modal close={close} title="全部實驗 · 7 章 21 個系統" wide>
          <div className="system-library">
            {chapterIds.map((cid) => {
              const Icon = icons[cid]
              return (
                <section key={cid}>
                  <h3>
                    <Icon size={17} />
                    <span>{chapterNo(cid)}</span>
                    {titles[cid]}
                  </h3>
                  <div>
                    {systems(cid).map((item) => (
                      <a
                        href={'#lab/' + item}
                        key={item}
                        className={id === item ? 'current' : ''}
                        onClick={close}
                      >
                        {systemLabels[item]}
                      </a>
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        </Modal>
      )}
      {overlay === 'guide' && (
        <Modal close={close} title={titles[id] + '・實驗講義'} wide>
          <div className="guide">
            <h3>
              <BookOpen />
              核心概念
            </h3>
            <p>{lab.theory}</p>
            <MathText tex={lab.formula} display />
            <h3>
              <ChartNoAxesCombined />
              觀察步驟
            </h3>
            <p>{guideText[id]}</p>
            <details className="derivation">
              <summary>公式推導與計算</summary>
              {derivations[id].map(({ formula, note }) => (
                <div key={formula}>
                  <MathText tex={formula} display />
                  <p>{note}</p>
                </div>
              ))}
            </details>
            <h3>
              <CircleHelp />
              如何判讀
            </h3>
            <p>
              {sim.bode
                ? '增益 M 為 20 log₁₀ |G(jω)|，相位 φ 為輸出相對於輸入的角度。共振頻率對應正頻率的增益峰值，頻寬對應相對直流增益的半功率點。'
                : '上升時間為輸出從穩態變化量的 10% 上升到 90% 所需的時間。峰值時間對應最大超越量。安定時間以進入並維持在穩態值的 ±2% 範圍為準。無阻尼時以平衡值為基準。'}
            </p>
            <p>「—」表示該項指標不存在。{!sim.bode && '響應曲線顯示前 10 秒，性能指標可涵蓋更長的暫態。'}</p>
            <h3>
              <Flag />
              本實驗挑戰
            </h3>
            {levels
              .filter((l) => l.lab === id)
              .map((l) =>
                closed.includes(l.id) ? (
                  <p key={l.id}>{l.title}（未開放）</p>
                ) : (
                  <a key={l.id} href={'#challenge/' + l.id} onClick={close}>
                    {l.title}
                    <ArrowRight size={16} />
                  </a>
                ),
              )}
          </div>
        </Modal>
      )}
      {overlay === 'save' && (
        <Modal close={close} title="儲存實驗">
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const title = String(new FormData(e.currentTarget).get('title')).trim()
              if (!title || saving) return
              setSaving(true)
              try {
                await onSave(title, p)
                close()
              } catch (e) {
                failSave((e as Error).message)
              } finally {
                setSaving(false)
              }
            }}
          >
            <label>
              實驗名稱
              <input
                name="title"
                required
                maxLength={56}
                pattern=".*\S.*"
                defaultValue={titles[id] + ' ' + new Date().toLocaleDateString('zh-TW')}
              />
            </label>
            <p className="muted">
              {loggedIn
                ? '儲存至你的帳號，之後可在其他裝置從「學習紀錄」還原。'
                : '在此瀏覽器儲存目前的參數，之後可從「學習紀錄」還原。'}
            </p>
            {saveError && (
              <p role="alert" className="error">
                {saveError}
              </p>
            )}
            <button className="primary full" disabled={saving}>
              <Bookmark />
              儲存
            </button>
          </form>
        </Modal>
      )}
    </>
  )
}
