import type { Lab, Param, Params } from './engine.ts'

const tex = String.raw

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

const speed = param('speed', '目標車速', 'v_r', 'm/s', 5, 30, 1, 15)
const height = param('height', '目標高度差', 'r', 'm', 0.5, 5, 0.1, 2)
const omega = param('omega', '輸入頻率', tex`\omega`, 'rad/s', 0.1, 20, 0.1, 8)

export const appliedLabs = {
  motor: {
    title: '直流馬達轉速',
    inputLabel: '電壓',
    inputUnit: 'V',
    outputLabel: '角速度',
    outputUnit: 'rad/s',
    theory:
      '電樞電流產生轉矩，轉軸轉動時又產生反電動勢。忽略外部負載，電感取 0.2 H，轉矩與反電動勢常數的 SI 數值均取 0.5。兩種儲能效應使這個模型呈二階響應。',
    formula: tex`\frac{\Omega(s)}{V(s)}=\frac{0.5}{(0.2s+R)(Js+b)+0.25}`,
    params: [
      param('voltage', '電樞電壓', 'V', 'V', 1, 12, 0.5, 6),
      param('inertia', '轉動慣量', 'J', 'kg·m²', 0.02, 0.3, 0.01, 0.1),
      param('friction', '黏滯摩擦', 'b', 'N·m·s/rad', 0.01, 0.3, 0.01, 0.1),
      param('resistance', '電樞電阻', 'R', 'Ω', 1, 5, 0.1, 2),
    ],
  },
  rocket: {
    title: '火箭垂直速度',
    inputLabel: '淨推力／質量',
    inputUnit: 'm/s²',
    outputLabel: '上升速度',
    outputUnit: 'm/s',
    theory:
      '只觀察懸停附近的垂直微小運動，假設質量固定，推力已抵消重力。輸入 a 是超過平衡推力的部分除以質量，阻力與速度成正比。模型不含姿態與軌跡控制。',
    formula: tex`m\dot v=ma-bv`,
    params: [
      param('mass', '質量', 'm', 'kg', 1, 4, 0.1, 2),
      param('drag', '線性阻力', 'b', 'N·s/m', 0.5, 4, 0.1, 1),
      param('excess', '額外加速度', 'a', 'm/s²', 0.2, 3, 0.1, 1),
    ],
  },
  cruise: {
    title: '汽車定速回授',
    inputLabel: '目標車速',
    inputUnit: 'm/s',
    outputLabel: '車速',
    outputUnit: 'm/s',
    theory:
      '平路行駛時，控制器把速度誤差乘上 K 得到驅動力，車身阻力以 bv 近似。以公噸與千牛頓為單位，從比較點到車身形成單位負回授。',
    formula: tex`\frac{V(s)}{V_r(s)}=\frac{K}{ms+b+K}`,
    params: [
      speed,
      param('gain', '控制增益', 'K', 'kN·s/m', 1, 10, 0.1, 3),
      param('mass', '車輛質量', 'm', 't', 1, 3, 0.1, 2),
      param('drag', '阻力係數', 'b', 'kN·s/m', 0.5, 3, 0.1, 1),
    ],
  },
  servo: {
    title: '伺服位置回授',
    inputLabel: '指令角度',
    inputUnit: '°',
    outputLabel: '軸角度',
    outputUnit: '°',
    theory:
      '旋轉軸的角加速度由位置誤差與速度阻尼決定。感測器只回傳 H 倍的實際角度。調整回授比例，比較感測器讀值與真實位置。',
    formula: tex`\ddot\theta=K(r-H\theta)-d\dot\theta`,
    params: [
      param('gain', '位置增益', 'K', 's⁻²', 4, 36, 1, 16),
      param('damping', '速度阻尼', 'd', 's⁻¹', 1, 12, 0.1, 3),
      param('h', '感測器增益', 'H', '', 0.5, 2, 0.1, 1),
      param('angle', '指令角度', 'r', '°', 5, 45, 1, 30),
    ],
  },
  gears: {
    title: '齒輪與彈性傳動',
    inputLabel: '輸入軸角度',
    inputUnit: '°',
    outputLabel: '負載角度',
    outputUnit: '°',
    theory:
      '理想減速齒輪的輸出角度為輸入角度除以齒數比 N，兩軸各以傳動方向為正。輸出軸經彈性聯軸器帶動負載，負載慣量為 1 kg·m²，阻尼來自負載軸承。',
    formula: tex`\frac{\Theta_L(s)}{\Theta_i(s)}=\frac{k}{N(s^2+ds+k)}`,
    params: [
      param('ratio', '減速比', 'N', '', 1, 6, 0.5, 3),
      param('stiffness', '扭轉剛性', 'k', 'N·m/rad', 4, 36, 1, 16),
      param('damping', '軸承阻尼', 'd', 'N·m·s/rad', 1, 12, 0.1, 2),
      param('angle', '輸入軸角度', tex`\theta_i`, '°', 30, 180, 5, 90),
    ],
  },
  pump: {
    title: '幫浦與管路流量',
    inputLabel: '驅動電壓',
    inputUnit: 'V',
    outputLabel: '出口流量',
    outputUnit: 'L/s',
    theory:
      '驅動電壓先改變幫浦出流，液體再經管路到達出口。把幫浦與管路各近似成一階系統，串聯後形成兩個實極點。忽略兩級之間的反向負載效應。',
    formula: tex`\frac{Q(s)}{V(s)}=\frac{K}{(\tau_p s+1)(\tau_f s+1)}`,
    params: [
      param('gain', '流量增益', 'K', 'L/(s·V)', 0.5, 3, 0.1, 1),
      param('tau', '幫浦時間常數', tex`\tau_p`, 's', 0.2, 3, 0.1, 1),
      param('lag', '管路時間常數', tex`\tau_f`, 's', 0.1, 2, 0.1, 0.4),
      param('voltage', '驅動電壓', 'V', 'V', 1, 10, 0.5, 4),
    ],
  },
  fan: {
    title: '風扇轉速',
    inputLabel: '工作週期',
    inputUnit: '%',
    outputLabel: '轉速',
    outputUnit: 'rpm',
    theory:
      '以脈波寬度調變（PWM）驅動風扇。假設穩態轉速與工作週期 D 成正比，忽略啟動死區。葉片慣性使實際轉速延遲上升。',
    formula: tex`\tau\dot n+n=n_{100}\frac{D}{100}`,
    params: [
      param('duty', '工作週期', 'D', '%', 10, 100, 1, 60),
      param('rated', '全速轉速', 'n_{100}', 'rpm', 1200, 3600, 100, 2400),
      param('tau', '時間常數', tex`\tau`, 's', 0.2, 3, 0.1, 0.8),
    ],
  },
  oven: {
    title: '電熱爐升溫',
    inputLabel: '加熱功率',
    inputUnit: 'W',
    outputLabel: '溫升',
    outputUnit: '°C',
    theory:
      '小型電熱爐從室溫 25 °C 開始加熱。將內部視為均溫熱容 C，向外散失的熱功率與溫升成正比。曲線顯示相對室溫的溫升。',
    formula: tex`C\frac{d\Delta T}{dt}=P-h\Delta T`,
    params: [
      param('power', '加熱功率', 'P', 'W', 50, 400, 10, 200),
      param('capacity', '熱容量', 'C', 'J/K', 5, 30, 1, 10),
      param('leak', '散熱係數', 'h', 'W/K', 2, 10, 0.5, 5),
    ],
  },
  pendulum: {
    title: '倒單擺平衡',
    inputLabel: '目標傾角',
    inputUnit: '°',
    outputLabel: '傾角',
    outputUnit: '°',
    theory:
      '以直立為零度，採用小角度線性模型與樞軸力矩控制。重力會放大傾角。位置與速度負回授穩定擺桿，並以參考前饋補償重力，使穩態傾角等於目標值。',
    formula: tex`\ddot\theta+K_d\dot\theta=(K_p-g/L)(r-\theta)`,
    params: [
      param('kp', '角度增益', 'K_p', 's⁻²', 22, 50, 1, 30),
      param('kd', '角速度增益', 'K_d', 's⁻¹', 1, 14, 0.1, 4),
      param('length', '擺長', 'L', 'm', 0.5, 2, 0.1, 1),
      param('angle', '目標傾角', 'r', '°', 1, 5, 0.5, 3),
    ],
  },
  drone: {
    title: '無人機高度響應',
    inputLabel: '目標高度差',
    inputUnit: 'm',
    outputLabel: '高度差',
    outputUnit: 'm',
    theory:
      '以懸停高度為零，基準推力抵消重量。控制器依高度誤差增加推力，並依上升速度減少推力。只分析懸停附近的垂直運動，忽略馬達延遲。',
    formula: tex`m\ddot z=K_p(r-z)-K_d\dot z`,
    params: [
      height,
      param('mass', '機體質量', 'm', 'kg', 0.5, 3, 0.1, 1),
      param('kp', '高度增益', 'K_p', 'N/m', 2, 24, 0.5, 12),
      param('kd', '速度增益', 'K_d', 'N·s/m', 1, 12, 0.1, 4),
    ],
  },
  suspension: {
    title: '汽車懸吊隔振',
    inputLabel: '路面起伏',
    inputUnit: 'cm',
    outputLabel: '車身位移',
    outputUnit: 'cm',
    theory:
      '以單一彈簧和阻尼器支撐四分之一車身，忽略輪胎變形與車輪慣量。路面作振幅 1 cm 的正弦起伏，彈簧與阻尼器依相對位移、相對速度傳遞作用力。',
    formula: tex`\frac{X(s)}{Y(s)}=\frac{cs+k}{ms^2+cs+k}`,
    params: [
      omega,
      param('mass', '支撐質量', 'm', 'kg', 150, 500, 10, 250),
      param('stiffness', '彈簧剛性', 'k', 'kN/m', 8, 32, 0.5, 16),
      param('damping', '阻尼係數', 'c', 'kN·s/m', 0.5, 4, 0.1, 1),
    ],
  },
  antenna: {
    title: '天線角度追蹤',
    inputLabel: '指令角度',
    inputUnit: '°',
    outputLabel: '天線角度',
    outputUnit: '°',
    theory:
      '天線追蹤振幅 1° 的正弦角度指令。角度誤差乘上 K 形成角速度命令，驅動器有一階延遲。角速度經積分得到角度，再送回比較點。',
    formula: tex`\frac{\Theta(s)}{R(s)}=\frac{K}{\tau s^2+s+K}`,
    params: [
      { ...omega, default: 4 },
      param('gain', '追蹤增益', 'K', 's⁻¹', 2, 30, 1, 20),
      param('tau', '驅動時間常數', tex`\tau`, 's', 0.1, 1, 0.1, 0.5),
    ],
  },
  carpid: {
    title: '汽車定速 PID',
    inputLabel: '目標車速',
    inputUnit: 'm/s',
    outputLabel: '車速',
    outputUnit: 'm/s',
    theory:
      '將驅動器延遲與車身阻力串聯，輸入為加速度命令，輸出為車速。比例與積分項使用速度誤差，微分項只對量測車速作用，避免目標突變造成微分衝擊。',
    formula: tex`G(s)=\frac{1}{(0.5s+1)(s+0.5)}`,
    params: [
      param('kp', '比例增益', 'K_p', 's⁻¹', 1, 12, 0.1, 4),
      param('ki', '積分增益', 'K_i', 's⁻²', 0, 3, 0.1, 2),
      param('kd', '微分增益', 'K_d', '', 0, 5, 0.1, 0.5),
      speed,
    ],
  },
  dronepid: {
    title: '無人機定高 PID',
    inputLabel: '目標高度差',
    inputUnit: 'm',
    outputLabel: '高度差',
    outputUnit: 'm',
    theory:
      '將懸停附近的額外推力除以質量作為控制輸入，加入與速度成正比的空氣阻力。比例與積分項使用高度誤差，微分項使用量測速度。受控體本身已有一個積分器。',
    formula: tex`G(s)=\frac{1}{s(s+1)}`,
    params: [
      param('kp', '比例增益', 'K_p', 's⁻²', 2, 12, 0.1, 6),
      param('ki', '積分增益', 'K_i', 's⁻³', 0, 1.5, 0.1, 1),
      param('kd', '微分增益', 'K_d', 's⁻¹', 0, 6, 0.1, 2),
      height,
    ],
  },
} satisfies Record<string, Lab>

export type AppliedId = keyof typeof appliedLabs

// Physical parameters become transfer functions before the shared solvers run.
// Coefficients are ordered in descending powers of s.
type Denominator = [number, number] | [number, number, number]
type AppliedModel =
  | { kind: 'step'; input: number; numerator: number; denominator: Denominator; analysis: string }
  | { kind: 'bode'; baseExcited: boolean; denominator: [number, number, number]; analysis: string }
  | { kind: 'pid'; input: number; denominator: [number, number, number]; analysis: string }

function fmt(n: number) {
  return Number(n.toFixed(3))
}

function step(input: number, numerator: number, denominator: Denominator, analysis: string): AppliedModel {
  return { kind: 'step', input, numerator, denominator, analysis }
}

export function appliedModel(id: AppliedId, p: Params): AppliedModel {
  const {
    voltage,
    inertia,
    friction,
    resistance,
    mass,
    drag,
    excess,
    speed,
    gain,
    angle,
    h,
    damping,
    stiffness,
    ratio,
    tau,
    lag,
    duty,
    rated,
    power,
    capacity,
    leak,
    height,
    length,
    kp,
    ki,
    kd,
  } = p

  switch (id) {
    case 'motor': {
      const load = resistance * friction + 0.25
      return step(
        voltage,
        0.5,
        [0.2 * inertia, resistance * inertia + 0.2 * friction, load],
        `穩態角速度為 ${fmt((0.5 * voltage) / load)} rad/s。改變轉動慣量只會改變暫態，電樞電阻與摩擦則會改變終值。`,
      )
    }
    case 'rocket':
      return step(
        excess,
        mass,
        [mass, drag],
        `初始加速度為 ${excess} m/s²，時間常數為 ${fmt(mass / drag)} s。當阻力達到 ${fmt(mass * excess)} N，速度趨近 ${fmt((mass * excess) / drag)} m/s。`,
      )
    case 'cruise':
      return step(
        speed,
        gain,
        [mass, drag + gain],
        `穩態車速為 ${fmt((speed * gain) / (drag + gain))} m/s，與指令相差 ${fmt((speed * drag) / (drag + gain))} m/s。純比例控制需要保留速度誤差，才能產生抵消阻力的驅動力。`,
      )
    case 'servo':
      return step(
        angle,
        gain,
        [1, damping, gain * h],
        `當感測器讀值達到 ${angle}°，實際軸角為 ${fmt(angle / h)}°。閉迴路自然頻率為 ${fmt(Math.sqrt(gain * h))} rad/s。`,
      )
    case 'gears':
      return step(
        angle,
        stiffness,
        [ratio, ratio * damping, ratio * stiffness],
        `負載最終轉過 ${fmt(angle / ratio)}°。改變減速比只會縮放角度，改變彈性聯軸器的剛性則會移動極點。當前自然頻率為 ${fmt(Math.sqrt(stiffness))} rad/s。`,
      )
    case 'pump':
      return step(
        voltage,
        gain,
        [tau * lag, tau + lag, 1],
        (lag === tau
          ? `兩個極點重合在 −${fmt(1 / tau)}。`
          : `兩個極點為 −${fmt(1 / tau)}、−${fmt(1 / lag)}，較慢的一級主導後段變化。`) +
          `穩態流量為 ${fmt(gain * voltage)} L/s，起始斜率為零。`,
      )
    case 'fan':
      return step(
        duty,
        rated / 100,
        [tau, 1],
        `穩態轉速為 ${fmt((duty * rated) / 100)} rpm。經過 ${tau} s，轉速約為 ${fmt(((duty * rated) / 100) * (1 - Math.exp(-1)))} rpm，達到終值的 63.2%。`,
      )
    case 'oven':
      return step(
        power,
        1,
        [capacity, leak],
        `熱時間常數為 ${fmt(capacity / leak)} s。穩態溫升為 ${fmt(power / leak)} °C，加上室溫後爐溫為 ${fmt(25 + power / leak)} °C。`,
      )
    case 'pendulum': {
      const restoring = kp - 9.81 / length
      return step(
        angle,
        restoring,
        [1, kd, restoring],
        `角度增益須大於 g/L = ${fmt(9.81 / length)} s⁻² 才能抵消重力的不穩定效應。目前自然頻率為 ${fmt(Math.sqrt(restoring))} rad/s，阻尼比為 ${fmt(kd / (2 * Math.sqrt(restoring)))}。`,
      )
    }
    case 'drone':
      return step(
        height,
        kp,
        [mass, kd, kp],
        `自然頻率為 ${fmt(Math.sqrt(kp / mass))} rad/s，阻尼比為 ${fmt(kd / (2 * Math.sqrt(mass * kp)))}。保持兩個增益不變，增加負載會同時降低自然頻率與阻尼比。`,
      )
    case 'suspension':
      // Convert kg to tonnes for consistency with kN/m, kN·s/m.
      return {
        kind: 'bode',
        baseExcited: true,
        denominator: [mass / 1000, damping, stiffness],
        analysis: `自然頻率為 ${fmt(Math.sqrt((1000 * stiffness) / mass))} rad/s。因阻尼器也受路面帶動，頻率超過 ${fmt(Math.sqrt((2000 * stiffness) / mass))} rad/s 才開始隔振。`,
      }
    case 'antenna':
      return {
        kind: 'bode',
        baseExcited: false,
        denominator: [tau, 1, gain],
        analysis: `自然頻率為 ${fmt(Math.sqrt(gain / tau))} rad/s。增加增益雖可加快追蹤，也會降低阻尼比，須留意共振峰。`,
      }
    case 'carpid': {
      const error = ki === 0 ? (speed * 0.5) / (kp + 0.5) : 0
      return {
        kind: 'pid',
        input: speed,
        denominator: [0.5, 1.25, 0.5],
        analysis:
          `穩態車速為 ${fmt(speed - error)} m/s，穩態誤差為 ${fmt(error)} m/s。` +
          (ki === 0
            ? '加入積分項能補償定速行駛時的阻力。'
            : '積分項在速度誤差消失後，仍保留抵消阻力所需的控制量。'),
      }
    }
    case 'dronepid':
      return {
        kind: 'pid',
        input: height,
        denominator: [1, 1, 0],
        analysis: `目標高度差為 ${height} m。無持續外力時，關閉積分仍可追蹤固定高度。啟用積分後，穩定條件為 Ki < (1 + Kd)Kp = ${fmt((1 + kd) * kp)} s⁻³。`,
      }
  }
}
