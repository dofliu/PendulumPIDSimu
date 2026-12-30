import { appliedLabs, appliedModel, type AppliedId } from './applied.ts'

/** Time is in seconds, angular frequency in rad/s. All feedback is negative. */
export type ChapterId = 'dynamics' | 'blocks' | 'transfer' | 'first' | 'second' | 'frequency' | 'pid'
export type LabId = ChapterId | AppliedId
export const applications: Record<ChapterId, [LabId, LabId]> = {
  dynamics: ['motor', 'rocket'],
  blocks: ['cruise', 'servo'],
  transfer: ['gears', 'pump'],
  first: ['fan', 'oven'],
  second: ['pendulum', 'drone'],
  frequency: ['suspension', 'antenna'],
  pid: ['carpid', 'dronepid'],
}
export type Params = Record<string, number>
export type Param = {
  key: string
  label: string
  symbol: string
  unit: string
  min: number
  max: number
  step: number
  default: number
}

export type Lab = {
  title: string
  theory: string
  formula: string
  params: Param[]
  inputLabel: string
  inputUnit: string
  outputLabel: string
  outputUnit: string
}
export type Point = { t: number; input: number; output: number }
export type BodePoint = { omega: number; db: number; phase: number }
export type Metric = Pick<Param, 'key' | 'label' | 'symbol' | 'unit'> & { value: number | null }
export type Simulation = {
  points: Point[]
  metrics: Metric[]
  finalValue: number | null
  formula: string
  analysis: string
  bode?: BodePoint[]
}

function param(
  key: string,
  label: string,
  symbol: string,
  unit: string,
  min: number,
  max: number,
  step: number,
  initial: number,
): Param {
  return { key, label, symbol, unit, min, max, step, default: initial }
}

const tex = String.raw
const gain = param('gain', '系統增益', 'K', '', 0.1, 5, 0.1, 1)
const tau = param('tau', '時間常數', tex`\tau`, 's', 0.1, 5, 0.1, 1)
const amplitude = param('amplitude', '階躍振幅', 'A', '', 0.1, 3, 0.1, 1)
const zeta = param('zeta', '阻尼比', tex`\zeta`, '', 0, 2, 0.01, 0.25)
const wn = param('wn', '自然頻率', tex`\omega_n`, 'rad/s', 1, 10, 0.1, 4)

const signals = { inputLabel: '輸入訊號 r(t)', inputUnit: '', outputLabel: '系統響應 y(t)', outputUnit: '' }
export const labs: Record<LabId, Lab> = {
  dynamics: {
    inputLabel: '外力 F(t)',
    inputUnit: 'N',
    outputLabel: '位移 x(t)',
    outputUnit: 'm',
    title: '系統動態',
    theory:
      '質量塊受外力、彈簧力與阻尼力作用。從靜止施加固定外力，彈簧剛性決定平衡位移，阻尼消耗能量，質量影響加速度。',
    formula: tex`m\ddot{x}+c\dot{x}+kx=F(t)`,
    params: [
      param('m', '質量', 'm', 'kg', 0.5, 4, 0.1, 1),
      param('c', '阻尼係數', 'c', 'N·s/m', 0, 10, 0.1, 2),
      param('k', '彈簧剛性', 'k', 'N/m', 1, 20, 0.5, 8),
      param('force', '外力', 'F', 'N', 1, 10, 0.5, 4),
    ],
  },
  blocks: {
    ...signals,
    title: '方塊圖',
    theory:
      '一階前向路徑 G(s) = K/(τs + 1) 接上負回授。比較點從參考輸入減去回授訊號 Hy，得到誤差 e。改變 H，觀察閉迴路增益與反應速度的變化。',
    formula: tex`T(s)=\frac{G(s)}{1+G(s)H}=\frac{K}{\tau s+1+KH}`,
    params: [
      { ...gain, label: '前向增益', default: 2 },
      { ...tau, default: 2 },
      param('h', '回授增益', 'H', '', 0, 2, 0.1, 1),
    ],
  },
  transfer: {
    ...signals,
    title: '轉移函數',
    theory:
      '初始條件為零時，輸出與輸入的拉氏轉換之比是轉移函數。固定直流增益 K，改變兩個實極點與一個實零點的位置，觀察暫態響應。',
    formula: tex`G(s)=K\frac{1+s/z}{(1+s/p_1)(1+s/p_2)}`,
    params: [
      { ...gain, label: '直流增益' },
      param('p1', '極點一距離', 'p_1', 'rad/s', 0.2, 6, 0.1, 1),
      param('p2', '極點二距離', 'p_2', 'rad/s', 0.2, 6, 0.1, 4),
      param('z', '零點距離', 'z', 'rad/s', 0.2, 6, 0.1, 2),
    ],
  },
  first: {
    ...signals,
    title: '一階系統',
    theory:
      '一階系統的階躍響應會以指數形式接近穩態值。經過一個時間常數 τ，輸出完成總變化量的 63.2%。增益影響穩態值，時間常數決定反應快慢。',
    formula: tex`G(s)=\frac{K}{\tau s+1}`,
    params: [gain, tau, amplitude],
  },
  second: {
    ...signals,
    title: '二階系統',
    theory:
      '阻尼比 ζ 決定振盪與超越量，自然頻率 ωₙ 決定反應快慢。固定阻尼比並提高自然頻率，響應曲線會沿時間軸壓縮，百分比超越量保持不變。',
    formula: tex`G(s)=\frac{\omega_n^2}{s^2+2\zeta\omega_n s+\omega_n^2}`,
    params: [zeta, wn, amplitude],
  },
  frequency: {
    ...signals,
    title: '頻域分析',
    theory:
      '波德圖呈現二階系統對不同頻率的增益與相位。輸入單位振幅的正弦波，穩態輸出仍是同頻正弦波，振幅與相位則由 G(jω) 決定。',
    formula: tex`G(j\omega)=\frac{\omega_n^2}{\omega_n^2-\omega^2+j2\zeta\omega_n\omega}`,
    params: [
      { ...zeta, min: 0.05, default: 0.4 },
      wn,
      param('omega', '輸入頻率', tex`\omega`, 'rad/s', 0.1, 20, 0.1, 2),
    ],
  },
  pid: {
    ...signals,
    title: 'PID 控制器設計',
    theory:
      '用理想 PID 控制 G(s) = 1/(s + 1)²，採單位負回授。比例項回應當下誤差，積分項累積誤差，微分項回應誤差變化率。比較反應速度、超越量與穩態誤差。',
    formula: tex`C(s)=K_p+\frac{K_i}{s}+K_d s`,
    params: [
      param('kp', '比例增益', 'K_p', '', 0.5, 12, 0.1, 4),
      param('ki', '積分增益', 'K_i', '', 0, 2.5, 0.1, 2),
      param('kd', '微分增益', 'K_d', '', 0, 5, 0.1, 0.5),
    ],
  },
  ...appliedLabs,
}

export function defaults(id: LabId): Params {
  return Object.fromEntries(labs[id].params.map((p) => [p.key, p.default]))
}

// Display precision only. Metrics and plots use unrounded values.
function fmt(n: number, digits = 2) {
  return Number(n.toFixed(digits)).toString()
}

function polynomial(...coefficients: number[]) {
  return coefficients
    .map((value, i) => {
      const degree = coefficients.length - 1 - i
      if (!value) return ''
      if (degree === 0) return fmt(value, 8)
      return (value === 1 ? '' : fmt(value, 8)) + (degree === 1 ? 's' : 's^' + degree)
    })
    .filter(Boolean)
    .join('+')
}

const dt = 0.01
const samples = 1001
const log50 = Math.log(50)

function pointsFor(input: number, output: (t: number) => number) {
  return Array.from({ length: samples }, (_, i) => {
    const t = i / 100
    return { t, input, output: output(t) }
  })
}

function metric(key: string, label: string, symbol: string, unit: string, value: number | null): Metric {
  return { key, label, symbol, unit, value }
}

function timeMetrics(rise: number, peak: number | null, overshoot: number, settling: number | null) {
  return [
    metric('rise', '上升時間', 't_r', 's', rise),
    metric('peak', '峰值時間', 't_p', 's', peak),
    metric('overshoot', '超越量', 'M_p', '%', overshoot),
    metric('settling', '安定時間', 't_s', 's', settling),
  ]
}

function firstOrder(p: Params): Simulation {
  const { gain, tau, amplitude = 1, h = 0 } = p
  const denominator = 1 + gain * h
  const finalValue = (amplitude * gain) / denominator
  const tc = tau / denominator
  const formula = tex`${'h' in p ? 'T' : 'G'}(s)=\frac{${gain}}{${polynomial(tau, denominator)}}`
  return {
    points: pointsFor(amplitude, (t) => -finalValue * Math.expm1(-t / tc)),
    metrics: timeMetrics(Math.log(9) * tc, null, 0, log50 * tc),
    finalValue,
    formula,
    analysis:
      h > 0
        ? `負回授讓時間常數從 ${tau} s 縮短至 ${fmt(tc, 3)} s。單位階躍的穩態輸出為 ${fmt(finalValue, 3)}，比較點誤差為 ${fmt(1 / denominator, 3)}。`
        : `經過 ${tau} s，輸出約為 ${fmt(finalValue * (1 - Math.exp(-1)), 3)}，再逐漸趨近穩態值 ${fmt(finalValue, 3)}。`,
  }
}

// First true point on an interval with one false → true transition.
function crossing(lo: number, hi: number, passed: (t: number) => boolean) {
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2
    if (passed(mid)) hi = mid
    else lo = mid
  }
  return hi
}

function riseTime(y: (t: number) => number, upper: number) {
  return crossing(0, upper, (t) => y(t) >= 0.9) - crossing(0, upper, (t) => y(t) >= 0.1)
}

/** Unit DC gain step, poles -a, -b (possibly coincident), initial slope v.
 * A zero at -z gives v = ab/z. No finite zero gives v = 0. */
function realPoles(a: number, b: number, v: number) {
  if (a > b) [a, b] = [b, a]
  const d = b - a
  const y = (t: number) => {
    const modal = d === 0 ? t : -Math.expm1(-d * t) / d
    return -Math.expm1(-a * t) + (v - a) * Math.exp(-a * t) * modal
  }
  let peak: number | null = null
  if (v > b + 1e-12) {
    const q = v / (a * (v - b))
    peak = d === 0 ? q : Math.log1p(q * d) / d
  }
  const excess = peak === null ? 0 : y(peak) - 1
  const upper = 50 / a
  const settling =
    peak !== null && excess > 0.02
      ? crossing(peak, upper, (t) => y(t) <= 1.02)
      : crossing(0, peak ?? upper, (t) => y(t) >= 0.98)
  const metrics = timeMetrics(riseTime(y, peak ?? upper), peak, 100 * excess, settling)
  return { y, metrics }
}

function secondOrder(id: 'dynamics' | 'second', p: Params): Simulation {
  const mechanical = id === 'dynamics'
  const { m, c, k, force } = p
  const input = mechanical ? force : p.amplitude
  const target = mechanical ? force / k : input * (p.gain ?? 1)
  const wn = mechanical ? Math.sqrt(k / m) : p.wn
  const ratio = mechanical ? c / (2 * Math.sqrt(k * m)) : p.zeta
  const zeta = Math.abs(ratio - 1) < 1e-12 ? 1 : ratio
  const alpha = wn * zeta
  const formula = mechanical
    ? tex`\frac{X(s)}{F(s)}=\frac{1}{${polynomial(m, c, k)}}`
    : tex`G(s)=\frac{${fmt(wn * wn, 8)}}{${polynomial(1, 2 * alpha, wn * wn)}}`

  let y: (t: number) => number
  let metrics: Metric[]
  if (zeta >= 1) {
    const fast = wn * (zeta + Math.sqrt(zeta * zeta - 1))
    const response = realPoles((wn * wn) / fast, fast, 0)
    y = response.y
    metrics = response.metrics
  } else {
    const wd = wn * Math.sqrt(1 - zeta * zeta)
    y = (t) => 1 - Math.exp(-alpha * t) * (Math.cos(wd * t) + (alpha / wd) * Math.sin(wd * t))
    const peak = Math.PI / wd
    // Successive extrema are separated by π/ωd. Find the last outside the
    // 2% band, then solve the following crossing, even if it is past 10 s.
    let settling = null
    if (alpha > 0) {
      const last = (Math.ceil(log50 / (alpha * peak)) - 1) * peak
      settling = crossing(last, last + peak, (t) => Math.abs(y(t) - 1) <= 0.02)
    }
    metrics = timeMetrics(riseTime(y, peak), peak, 100 * Math.exp(-alpha * peak), settling)
  }
  const mode = zeta === 0 ? '無阻尼' : zeta < 1 ? '欠阻尼' : zeta === 1 ? '臨界阻尼' : '過阻尼'
  const description =
    zeta === 0
      ? '輸出持續振盪，沒有穩態值。超越量以平衡值為準。'
      : zeta < 1
        ? `輸出會越過平衡值，再以 ${fmt(wn * Math.sqrt(1 - zeta ** 2))} rad/s 的角頻率衰減振盪。`
        : zeta === 1
          ? '兩個實極點重合，在不產生超越量的條件下最快達到目標。'
          : '兩個實極點不同，輸出緩慢接近平衡值，不產生超越量。'
  return {
    points: pointsFor(input, (t) => target * y(t)),
    finalValue: zeta === 0 ? null : target,
    formula,
    metrics,
    analysis: mechanical
      ? `平衡位移 F/k = ${fmt(target, 3)} m，阻尼比為 ${fmt(zeta, 3)}（${mode}）。${description}`
      : `${mode}（ζ ${zeta === 0 ? '= 0' : zeta < 1 ? '< 1' : zeta === 1 ? '= 1' : '> 1'}）。${description}`,
  }
}

function transfer({ gain, p1, p2, z }: Params): Simulation {
  const { y, metrics } = realPoles(p1, p2, (p1 * p2) / z)
  const effect =
    z === p1 || z === p2
      ? '零點抵消一個極點，響應等同一階系統。'
      : z < Math.min(p1, p2)
        ? '零點比兩個極點更靠近原點，即使極點都是實數，輸出仍會超越穩態值。'
        : '輸出單調上升。把零點移近原點可以提高初始斜率。'
  return {
    points: pointsFor(1, (t) => gain * y(t)),
    metrics,
    finalValue: gain,
    formula: tex`G(s)=\frac{${fmt(gain * p1 * p2, 8)}(s+${z})}{${z}(s+${p1})(s+${p2})}`,
    analysis: `極點在 −${p1}、−${p2}，零點在 −${z}。${effect}`,
  }
}

function frequency({ wn, zeta, omega }: Params, baseExcited = false): Simulation {
  function polar(w: number) {
    const r = w / wn
    const x = 1 - r * r
    const y = 2 * zeta * r
    // Road excitation drives the damper as well as the spring, so the
    // numerator is 1 + j 2ζr instead of unity.
    const numeratorImag = baseExcited ? y : 0
    const magnitude = Math.hypot(1, numeratorImag) / Math.hypot(x, y)
    const phase = ((Math.atan(numeratorImag) - Math.atan2(y, x)) * 180) / Math.PI
    return { omega: w, db: 20 * Math.log10(magnitude), phase }
  }
  const { db, phase } = polar(omega)
  const amplitude = 10 ** (db / 20)
  const offset = (phase * Math.PI) / 180
  // Solve d|G|²/d(r²) = 0 and |G|² = 1/2 for the corresponding numerator.
  const a = 1 + (baseExcited ? 2 : -2) * zeta * zeta
  const resonance = baseExcited
    ? wn * Math.sqrt(2 / (1 + Math.sqrt(1 + 8 * zeta * zeta)))
    : a > 1e-12
      ? wn * Math.sqrt(a)
      : null
  const bandwidth = wn * Math.sqrt(a + Math.hypot(a, 1))
  return {
    points: Array.from({ length: samples }, (_, i) => {
      const t = i / 100
      return { t, input: Math.sin(omega * t), output: amplitude * Math.sin(omega * t + offset) }
    }),
    finalValue: null,
    bode: Array.from({ length: 301 }, (_, i) => polar(10 ** (i / 100 - 1))),
    metrics: [
      metric('db', '增益', 'M', 'dB', db),
      metric('phase', '相位', tex`\phi`, '°', phase),
      metric('resonance', '共振頻率', tex`\omega_r`, 'rad/s', resonance),
      metric('bandwidth', '頻寬', tex`\omega_B`, 'rad/s', bandwidth),
    ],
    formula: tex`G(j\omega)=\frac{${fmt(wn * wn, 8)}}{${fmt(wn * wn, 8)}-\omega^2+j${fmt(2 * zeta * wn, 8)}\omega}`,
    analysis:
      `在 ${omega} rad/s 下，穩態輸出振幅為輸入的 ${fmt(amplitude, 3)} 倍，落後 ${fmt(-phase)}°。` +
      (resonance === null ? '此阻尼比下沒有共振峰。' : `共振峰出現在 ${fmt(resonance)} rad/s。`),
  }
}

/**
 * PID on 1/(As²+Bs+C), unity feedback. Compute the unit step and scale it.
 * x = y - y∞, v = y', z = (integral effort - final effort)/A give
 * x' = v, v' = z - b x - a v, z' = -(Ki/A) x.
 * Only the ideal derivative of the error has a velocity jump at t=0+.
 */
function pid(
  { kp, ki: integral, kd }: Params,
  [A, B, C]: [number, number, number] = [1, 2, 1],
  input = 1,
  derivativeOnMeasurement = false,
): Simulation {
  const a = (B + kd) / A,
    b = (C + kp) / A,
    ki = integral / A
  const kick = derivativeOnMeasurement ? 0 : kd
  const finalValue = ki === 0 ? kp / (C + kp) : 1
  const num = ki === 0 ? polynomial(kick, kp) : polynomial(kick, kp, integral)
  const den = ki === 0 ? polynomial(A, B + kd, C + kp) : polynomial(A, B + kd, C + kp, integral)
  const points: Point[] = [{ t: 0, input, output: 0 }]
  let x = -finalValue,
    v = kick / A,
    z = ki === 0 ? 0 : -C / A
  let t10 = 0,
    t90 = 0,
    peak: number | null = null,
    excess = 0,
    settling: number | null = null

  // The ODE is linear. Run fourth-order Runge–Kutta on the three basis
  // vectors once to obtain the columns of its 10 ms transition matrix.
  function advance(x: number, v: number, z: number) {
    const k1 = z - b * x - a * v
    const x2 = x + (dt * v) / 2,
      v2 = v + (dt * k1) / 2
    const k2 = z - (dt * ki * x) / 2 - b * x2 - a * v2
    const x3 = x + (dt * v2) / 2,
      v3 = v + (dt * k2) / 2
    const k3 = z - (dt * ki * x2) / 2 - b * x3 - a * v3
    const x4 = x + dt * v3,
      v4 = v + dt * k3
    const k4 = z - dt * ki * x3 - b * x4 - a * v4
    return [
      x + (dt / 6) * (v + 2 * v2 + 2 * v3 + v4),
      v + (dt / 6) * (k1 + 2 * k2 + 2 * k3 + k4),
      z - ((dt * ki) / 6) * (x + 2 * x2 + 2 * x3 + x4),
    ]
  }
  const [xx, vx, zx] = advance(1, 0, 0)
  const [xv, vv, zv] = advance(0, 1, 0)
  const [xz, vz, zz] = advance(0, 0, 1)

  // The allowed gains always satisfy a*b > Ki (Routh-Hurwitz).
  // For poles -r, -σ±jω, 1/r ≤ b/Ki and 1/σ = 2(b+r²)/(ab-Ki).
  // For three real poles the sum of time constants is b/Ki.
  const slow = ki === 0 ? Math.max(a / b, 2 / a) : Math.max(b / ki, (2 * (b + a * a)) / (a * b - ki))
  const limit = Math.max(samples - 1, Math.ceil((30 * slow) / dt))
  const band = 0.02 * finalValue
  function timeAt(t: number, previous: number, current: number, threshold: number) {
    return t - (dt * (current - threshold)) / (current - previous)
  }
  for (let i = 1; i <= limit; i++) {
    const t = i / 100
    const x0 = x,
      v0 = v
    x = xx * x0 + xv * v0 + xz * z
    v = vx * x0 + vv * v0 + vz * z
    z = zx * x0 + zv * v0 + zz * z
    if (i < samples) points.push({ t, input, output: input * (finalValue + x) })

    if (!t10 && x >= -0.9 * finalValue) t10 = timeAt(t, x0, x, -0.9 * finalValue)
    if (!t90 && x >= -0.1 * finalValue) t90 = timeAt(t, x0, x, -0.1 * finalValue)
    if (v0 > 0 && v <= 0) {
      const offset = (dt * v0) / (v0 - v)
      const maximum = x0 + (v0 * offset) / 2
      if (maximum > excess + 1e-10) {
        excess = maximum
        peak = t - dt + offset
      }
    }
    if (Math.abs(x0) > band && Math.abs(x) <= band) settling = timeAt(t, x0, x, Math.sign(x0) * band)
    if (i >= samples - 1 && Math.max(Math.abs(x), Math.abs(v), Math.abs(z)) < 1e-11) break
  }
  return {
    points,
    finalValue: input * finalValue,
    metrics: timeMetrics(t90 - t10, peak, (100 * excess) / finalValue, settling),
    formula: tex`T(s)=\frac{${num}}{${den}}`,
    analysis:
      (ki === 0
        ? `未啟用積分，單位階躍的穩態誤差為 ${fmt(1 / b, 3)}。超越量以穩態值 ${fmt(finalValue, 3)} 為準。`
        : '積分作用使單位階躍的穩態誤差趨近零。') +
      (kd > 0 ? `理想微分作用使輸出的初始斜率為 ${kd}。` : '加入微分作用可改變暫態阻尼。'),
  }
}

function applied(id: AppliedId, p: Params): Simulation {
  const model = appliedModel(id, p)
  const { denominator, analysis } = model
  if (model.kind === 'pid') {
    return { ...pid(p, model.denominator, model.input, true), analysis }
  }
  if (model.kind === 'bode') {
    const [m, c, k] = model.denominator
    const wn = Math.sqrt(k / m),
      zeta = c / (2 * Math.sqrt(k * m))
    const sim = frequency({ wn, zeta, omega: p.omega }, model.baseExcited)
    const numerator = model.baseExcited ? polynomial(c, k) : polynomial(k)
    return {
      ...sim,
      formula: tex`G(s)=\frac{${numerator}}{${polynomial(m, c, k)}}`,
      analysis: `${sim.analysis}${analysis}`,
    }
  }
  const { input, numerator } = model
  const formula = tex`T(s)=\frac{${polynomial(numerator)}}{${polynomial(...denominator)}}`
  if (denominator.length === 2) {
    const [a, b] = denominator
    const sim = firstOrder({ gain: numerator / b, tau: a / b, amplitude: input })
    return { ...sim, formula, analysis }
  }
  const [a, b, c] = denominator
  const sim = secondOrder('second', {
    amplitude: input,
    gain: numerator / c,
    wn: Math.sqrt(c / a),
    zeta: b / (2 * Math.sqrt(a * c)),
  })
  return { ...sim, formula, analysis }
}

/** Validate slider values, including restored records. This also bounds the
 * slowest nonzero integral gain and the required PID simulation horizon. */
export function normalizeParams(id: LabId, params: Params): Params {
  const p: Params = {}
  for (const field of labs[id].params) {
    const value = params[field.key]
    const bounded = Number.isFinite(value) ? Math.min(field.max, Math.max(field.min, value)) : field.default
    const ticks = Math.round((bounded - field.min) / field.step + 1e-9)
    p[field.key] = Number((field.min + ticks * field.step).toFixed(8))
  }
  return p
}

export function simulate(id: LabId, params: Params = {}): Simulation {
  const p = normalizeParams(id, params)
  switch (id) {
    case 'dynamics':
    case 'second':
      return secondOrder(id, p)
    case 'first':
    case 'blocks':
      return firstOrder(p)
    case 'transfer':
      return transfer(p)
    case 'frequency':
      return frequency(p)
    case 'pid':
      return pid(p)
    default:
      return applied(id, p)
  }
}
