import type { LabId, Params, Simulation } from './engine.ts'

export type Level = {
  id: string
  lab: LabId
  title: string
  goal: string
  hint: string
  check: (p: Params, result: Simulation) => boolean
  question: string
  choices: string[]
  correct: number
  explanation: string
}

const equal = (value: number, target: number) => Math.abs(value - target) < 1e-8
const between = (value: number, low: number, high: number) => value >= low && value <= high

// A missing measurement (e.g. no settling within the simulation) cannot pass a limit.
function metric(result: Simulation, key: string): number {
  const value = result.metrics.find((item) => item.key === key)?.value
  return value == null ? NaN : Number(value.toFixed(2))
}

function outputAt(result: Simulation, time: number): number {
  const point = result.points.find((sample) => equal(sample.t, time))
  return point == null ? NaN : Number(point.output.toFixed(3))
}

export const levels: Level[] = [
  {
    id: 'dynamics-1',
    lab: 'dynamics',
    title: '找出平衡位置',
    goal: '施加 4 N 的階躍外力，讓質量塊的穩態位移達到 1 m。',
    hint: '穩態時速度與加速度都為零。想想哪個元件仍能平衡外力。',
    check: ({ force }, result) => equal(force, 4) && equal(result.finalValue ?? NaN, 1),
    question: '固定外力，把彈簧剛性加倍，穩態位移會如何變化？',
    choices: ['變成兩倍', '變成一半', '維持不變'],
    correct: 1,
    explanation: '靜力平衡時 kx = F，所以位移 x = F/k。剛性加倍，位移就減半。',
  },
  {
    id: 'dynamics-2',
    lab: 'dynamics',
    title: '調出臨界阻尼',
    goal: '設定 m = 1 kg、k = 4 N/m，調整阻尼係數讓系統達到臨界阻尼。',
    hint: '臨界阻尼下，特徵方程式 ms² + cs + k = 0 有重根。令判別式為零。',
    check: ({ m, k, c }) => equal(m, 1) && equal(k, 4) && equal(c, 2 * Math.sqrt(m * k)),
    question: '保持質量與剛性不變，將阻尼係數降為臨界值的一半，會看到什麼？',
    choices: ['位移振盪並逐漸收斂', '位移持續等幅振盪', '位移單調趨近平衡位置'],
    correct: 0,
    explanation: '此時阻尼比為 0.5，系統有一對實部為負的共軛複數極點，振幅會逐漸衰減。',
  },
  {
    id: 'motor-1',
    lab: 'motor',
    title: '校準馬達轉速',
    goal: '固定電阻 2 Ω、黏滯摩擦係數 0.1 N·m·s/rad，調整電壓使穩態角速度達 10 rad/s。',
    hint: '在穩態，電壓要同時克服電阻壓降與反電動勢。先令 s = 0 求出每伏特對應的角速度。',
    check: ({ resistance, friction }, sim) =>
      equal(resistance, 2) && equal(friction, 0.1) && equal(sim.finalValue ?? NaN, 10),
    question: '在相同電壓與摩擦下，加裝飛輪只增加轉動慣量，穩態角速度如何變化？',
    choices: ['升高', '降低', '維持不變'],
    correct: 2,
    explanation: '轉動慣量影響角加速度。達到穩態時角加速度為零，轉速由電壓、摩擦與電機常數決定。',
  },
  {
    id: 'motor-2',
    lab: 'motor',
    title: '限制啟動轉速峰值',
    goal: '讓馬達啟動時的超越量介於 8%～12%，且安定時間不超過 1.2 s。',
    hint: '先降低電阻，觀察阻尼變化。再減少轉動慣量，加快馬達反應。',
    check: (_, sim) => between(metric(sim, 'overshoot'), 8, 12) && metric(sim, 'settling') <= 1.2,
    question: '若忽略電樞電感，這個馬達模型的電壓到轉速轉移函數會變成幾階？',
    choices: ['一階', '二階', '三階'],
    correct: 0,
    explanation: '忽略電感後，電流由電壓和反電動勢直接決定。只剩轉動慣量儲存動能，分母最高次為 s。',
  },
  {
    id: 'rocket-1',
    lab: 'rocket',
    title: '保持等速上升',
    goal: '以 2 kg 質量、1 N·s/m 阻力係數，讓穩態上升速度達 3 m/s。',
    hint: '懸停推力已平衡重力。將額外推力視為質量乘上額外加速度，再與速度阻力平衡。',
    check: ({ mass, drag }, sim) => equal(mass, 2) && equal(drag, 1) && equal(sim.finalValue ?? NaN, 3),
    question: '當上升速度已穩定，這個模型中的高度如何變化？',
    choices: ['高度固定', '高度隨時間線性增加', '高度隨時間平方增加'],
    correct: 1,
    explanation: '高度的導數是速度。正的定速上升表示每秒增加相同高度，速度穩定不代表高度固定。',
  },
  {
    id: 'rocket-2',
    lab: 'rocket',
    title: '縮短加速階段',
    goal: '讓穩態上升速度維持 2 m/s，且 1 s 時的速度介於 1.24～1.29 m/s。',
    hint: '1 s 時需要達到終速的約 63%。先調質量與阻力的比例決定時間常數，再補償終速。',
    check: (_, sim) => equal(sim.finalValue ?? NaN, 2) && between(outputAt(sim, 1), 1.24, 1.29),
    question: '其餘條件相同，若把線性阻力係數加倍，時間常數和終速會如何變化？',
    choices: ['都減半', '都加倍', '時間常數減半，終速不變'],
    correct: 0,
    explanation: '時間常數為 m/b，終速為額外加速度乘上時間常數。加倍 b 會讓兩者都減半。',
  },
  {
    id: 'blocks-1',
    lab: 'blocks',
    title: '調整閉迴路增益',
    goal: '維持回授增益 H = 1，讓單位階躍的穩態輸出達到 0.8。',
    hint: '將 s = 0 代入負回授轉移函數，利用 K/(1 + KH) 反推前向增益 K。',
    check: ({ h }, result) => equal(h, 1) && equal(result.finalValue ?? NaN, 0.8),
    question: '固定正的前向增益 K，增加正的回授增益 H，閉迴路直流增益會如何變化？',
    choices: ['增加', '保持不變', '減少'],
    correct: 2,
    explanation: '直流增益為 K/(1 + KH)。H 增加時，分母增加而分子固定，所以直流增益下降。',
  },
  {
    id: 'blocks-2',
    lab: 'blocks',
    title: '補償回授效應',
    goal: '固定前向增益 K = 2，讓穩態輸出達到 1，且上升時間介於 1.0～1.2 s。',
    hint: '先調 H 滿足穩態要求，再用閉迴路時間常數 τ/(1 + KH) 調整反應速度。',
    check: ({ gain }, result) =>
      equal(gain, 2) && equal(result.finalValue ?? NaN, 1) && between(metric(result, 'rise'), 1, 1.2),
    question: '只將前向系統的時間常數 τ 加倍，上升時間會如何變化？',
    choices: ['變成一半', '變成兩倍', '維持不變'],
    correct: 1,
    explanation: '一階系統從 10% 升到 90% 需約 2.2 個時間常數。K 與 H 固定時，閉迴路時間常數也會加倍。',
  },
  {
    id: 'cruise-1',
    lab: 'cruise',
    title: '量測巡航速差',
    goal: '設定車速指令 20 m/s、阻力係數 1 kN·s/m，調整比例增益讓穩態車速達 16 m/s。',
    hint: '在穩態，驅動力等於阻力。用目標車速與實際車速的差來求比例增益。',
    check: ({ speed, drag }, sim) => equal(speed, 20) && equal(drag, 1) && equal(sim.finalValue ?? NaN, 16),
    question: '比例控制下，為什麼平路等速行駛仍需保留正的速度誤差？',
    choices: ['誤差用來提供克服阻力的驅動力', '誤差用來讓車輛持續加速', '誤差只來自車速表延遲'],
    correct: 0,
    explanation: '若誤差為零，比例控制器輸出也為零。車輛要克服行駛阻力，就需要保留一定速差。',
  },
  {
    id: 'cruise-2',
    lab: 'cruise',
    title: '改善重車巡航',
    goal: '車輛質量 3 公噸、車速指令 20 m/s，讓穩態車速至少達 18 m/s，且安定時間不超過 1.2 s。',
    hint: '提高控制增益可同時縮小速差與閉迴路時間常數。車重會影響加速時間。',
    check: ({ mass, speed }, sim) =>
      equal(mass, 3) &&
      equal(speed, 20) &&
      (sim.finalValue ?? NaN) >= 18 - 1e-8 &&
      metric(sim, 'settling') <= 1.2,
    question: '若只增加車重，這個線性模型的穩態車速與上升時間如何改變？',
    choices: ['車速下降，時間不變', '車速不變，時間縮短', '車速不變，時間增加'],
    correct: 2,
    explanation: '穩態車速由阻力與控制增益決定。質量只出現在閉迴路時間常數的分子，車重增加會拉長加速時間。',
  },
  {
    id: 'servo-1',
    lab: 'servo',
    title: '校正角度感測器',
    goal: '給定 30° 指令，調整感測回授使轉軸最終停在 20°。',
    hint: '位置迴路穩定時，比較點誤差趨近零。讓回授增益乘上實際角度等於指令。',
    check: ({ angle }, sim) => equal(angle, 30) && equal(sim.finalValue ?? NaN, 20),
    question: '此時比較點顯示零誤差，指令和實際角度相差多少？',
    choices: ['0°', '10°', '30°'],
    correct: 1,
    explanation: '比較點使用經過感測器縮放的角度。實際角度為 20°，與 30° 指令仍相差 10°。',
  },
  {
    id: 'servo-2',
    lab: 'servo',
    title: '無振盪定位',
    goal: '令 H = 1，使伺服軸達臨界阻尼，並在 1.2 s 內進入 2% 安定範圍。',
    hint: '令 d² = 4KH 求臨界阻尼，再增大 K 並同步提高 d，讓兩個重合極點往左移。',
    check: ({ h, damping, gain }, sim) =>
      equal(h, 1) && equal(damping ** 2, 4 * gain * h) && metric(sim, 'settling') <= 1.2,
    question: '若維持 H 與阻尼係數不變，把 K 提高為臨界阻尼當下的四倍，阻尼比變成多少？',
    choices: ['1', '2', '0.5'],
    correct: 2,
    explanation: '阻尼比為 d/(2√(KH))。K 增為四倍使分母加倍，阻尼比從 1 降至 0.5，定位時會出現超越。',
  },
  {
    id: 'transfer-1',
    lab: 'transfer',
    title: '消去慢極點',
    goal: '設定 p₁ = 1 rad/s、p₂ = 4 rad/s，調整零點位置以消去較慢的極點。',
    hint: '找出最靠近原點的極點。零點與它重合時，分子、分母會出現相同因式。',
    check: ({ p1, p2, z }) => equal(p1, 1) && equal(p2, 4) && equal(z, 1),
    question: '消去慢極點後，剩餘極點位於 −4，其時間常數為多少？',
    choices: ['0.25 s', '1 s', '4 s'],
    correct: 0,
    explanation: '剩餘暫態項為 exp(−4t)，與 exp(−t/τ) 比較可得 τ = 1/4 s。這裡假設模型精確且初始狀態為零。',
  },
  {
    id: 'transfer-2',
    lab: 'transfer',
    title: '零點與超越量',
    goal: '維持 p₁ = 1 rad/s、p₂ = 4 rad/s 與 K = 1，調整零點使超越量至少達 40%。',
    hint: '把零點移到慢極點與原點之間，觀察響應從哪一側接近穩態值。',
    check: ({ p1, p2, gain }, result) =>
      equal(p1, 1) && equal(p2, 4) && equal(gain, 1) && metric(result, 'overshoot') >= 40,
    question: '兩個極點都是負實數，為什麼階躍響應仍可能超過穩態值？',
    choices: ['零點改變了極點位置', '系統一定有隱藏的不穩定極點', '零點改變了各暫態項的權重'],
    correct: 2,
    explanation: '極點決定指數項的衰減速率，零點影響各項係數。兩個衰減項若符號相反，響應可能先超越再回落。',
  },
  {
    id: 'gears-1',
    lab: 'gears',
    title: '選擇減速比',
    goal: '輸入軸轉動 120°，讓負載軸穩定在 30°。',
    hint: '角度的直流增益等於減速比的倒數。先把兩個角度相除。',
    check: ({ angle }, sim) => equal(angle, 120) && equal(sim.finalValue ?? NaN, 30),
    question: '在此模型中只更換減速比，哪一項會改變？',
    choices: ['自然頻率', '穩態輸出角度', '阻尼比'],
    correct: 1,
    explanation: '減速比 N 只縮放輸入角度。模型把負載慣量固定為 1，因此傳動系統的極點不隨 N 變動。',
  },
  {
    id: 'gears-2',
    lab: 'gears',
    title: '調整扭轉振動',
    goal: '讓負載軸在 0.70～0.75 s 首次達到峰值，且超越量介於 15%～18%。',
    hint: '先用阻尼與剛性調出約 0.5 的阻尼比，再改變剛性並配合調整阻尼來移動第一個波峰。',
    check: (_, sim) => between(metric(sim, 'peak'), 0.7, 0.75) && between(metric(sim, 'overshoot'), 15, 18),
    question: '只提高傳動軸扭轉剛性，兩個共軛極點的虛部大小會如何變化？',
    choices: ['增加', '減少', '維持不變'],
    correct: 0,
    explanation: '在單位慣量、欠阻尼的條件下，虛部大小為 √(k − d²/4)。剛性增加使振動更快，首峰更早出現。',
  },
  {
    id: 'pump-1',
    lab: 'pump',
    title: '校準幫浦流量',
    goal: '供電 3 V 時，讓穩態流量達 6 L/s，且安定時間不超過 2 s。',
    hint: '先由流量除以電壓求增益，再縮短幫浦與管路的時間常數，避免其中一段拖慢反應。',
    check: ({ voltage }, sim) =>
      equal(voltage, 3) && equal(sim.finalValue ?? NaN, 6) && metric(sim, 'settling') <= 2,
    question: '若將兩段時間常數互換，在這個串聯模型中會看到什麼？',
    choices: ['流量加倍', '極點變成共軛複數', '出口流量曲線完全相同'],
    correct: 2,
    explanation: '兩個一階因式的乘積與排列順序無關。內部訊號可能改變，但總轉移函數相同。',
  },
  {
    id: 'pump-2',
    lab: 'pump',
    title: '重現雙重延遲',
    goal: '使兩個時間常數相等，穩態流量達 4 L/s，且 1 s 時流量介於 2.35～2.40 L/s。',
    hint: '相同極點的兩段串聯後，暫態包含 t 乘上指數函數。同步縮短兩段時間常數可提高第 1 秒的流量。',
    check: ({ tau, lag }, sim) =>
      equal(tau, lag) && equal(sim.finalValue ?? NaN, 4) && between(outputAt(sim, 1), 2.35, 2.4),
    question: '零初始條件下，電壓突然升高的瞬間，出口流量的斜率是多少？',
    choices: ['無限大', '零', '等於穩態流量除以時間常數'],
    correct: 1,
    explanation: '第一段的輸出需要時間建立，第二段一開始沒有輸入差。兩段串聯使出口流量從零斜率開始上升。',
  },
  {
    id: 'first-1',
    lab: 'first',
    title: '辨識時間常數',
    goal: '維持 K = 1、階躍振幅為 1，讓 t = 2 s 時的輸出介於 0.62～0.64。',
    hint: '經過一個時間常數，輸出會達到穩態變化量的 1 − e⁻¹，約為 63.2%。',
    check: ({ gain, amplitude }, result) =>
      equal(gain, 1) && equal(amplitude, 1) && between(outputAt(result, 2), 0.62, 0.64),
    question: '從零初始狀態施加階躍，經過兩個時間常數，輸出約達穩態值的多少？',
    choices: ['63.2%', '86.5%', '98.2%'],
    correct: 1,
    explanation: '一階系統階躍響應的完成比例為 1 − exp(−t/τ)。代入 t = 2τ 得 1 − e⁻² ≈ 86.5%。',
  },
  {
    id: 'first-2',
    lab: 'first',
    title: '指定增益與速度',
    goal: '輸入單位階躍，讓穩態輸出達到 2，且 2% 安定時間介於 2.9～3.3 s。',
    hint: '用增益設定終值，再把期望的安定時間除以約 4，估算所需的時間常數。',
    check: ({ amplitude }, result) =>
      equal(amplitude, 1) &&
      equal(result.finalValue ?? NaN, 2) &&
      between(metric(result, 'settling'), 2.9, 3.3),
    question: '若把輸入振幅加倍，採用相對於新終值的 2% 誤差帶，安定時間會怎麼變？',
    choices: ['維持不變', '變成兩倍', '變成一半'],
    correct: 0,
    explanation: '相對誤差為 exp(−t/τ)，與振幅無關。降到 2% 所需的時間為 τ ln(50)，約為 3.91τ。',
  },
  {
    id: 'fan-1',
    lab: 'fan',
    title: '設定散熱風扇',
    goal: '全速轉速 2400 rpm，調整工作週期使風扇穩定在 1800 rpm。',
    hint: '依此線性模型，穩態轉速除以全速轉速，即為工作週期的小數值。',
    check: ({ rated }, sim) => equal(rated, 2400) && equal(sim.finalValue ?? NaN, 1800),
    question: '若風扇已達 100% 工作週期但轉速不足，調整哪個參數能提高穩態轉速上限？',
    choices: ['縮短時間常數', '延長時間常數', '換用全速轉速更高的風扇'],
    correct: 2,
    explanation: '時間常數只影響暫態。在工作週期達到 100% 時，穩態轉速上限就是全速轉速。',
  },
  {
    id: 'fan-2',
    lab: 'fan',
    title: '加快風扇啟動',
    goal: '工作週期不超過 80%，穩態轉速為 2400 rpm，且啟動 1 s 後至少達到 2000 rpm。',
    hint: '選擇全速轉速足夠的風扇，再縮短時間常數，使 1 s 內達到終值的六分之五。',
    check: ({ duty }, sim) => duty <= 80 && equal(sim.finalValue ?? NaN, 2400) && outputAt(sim, 1) >= 2000,
    question: '對相同的終速，若將時間常數減半，從靜止啟動的初始轉速斜率如何變化？',
    choices: ['加倍', '減半', '維持不變'],
    correct: 0,
    explanation: '初始轉速斜率等於終速除以時間常數。時間常數減半會使轉速起初增加得更快。',
  },
  {
    id: 'oven-1',
    lab: 'oven',
    title: '設定電熱爐溫度',
    goal: '環境為 25°C，散熱係數為 5 W/K，調整功率使穩態爐溫達 85°C。',
    hint: '曲線顯示的是溫升。用目標爐溫減去環境溫度，再乘上散熱係數。',
    check: ({ leak }, sim) => equal(leak, 5) && equal(sim.finalValue ?? NaN, 60),
    question: '保持加熱功率不變，若加強保溫使散熱係數減半，穩態下哪個量會加倍？',
    choices: ['以攝氏表示的爐溫', '爐內外溫差', '散熱功率'],
    correct: 1,
    explanation: '熱平衡時 P = hΔT。h 減半，溫差從 60°C 增至 120°C，爐溫為 145°C。',
  },
  {
    id: 'oven-2',
    lab: 'oven',
    title: '縮短預熱時間',
    goal: '加熱功率為 200 W，讓穩態溫升達 40°C，且 2 s 時的溫升至少為 34°C。',
    hint: '先用穩態溫升求散熱係數，保持散熱不變並降低熱容量，再觀察達溫速度。',
    check: ({ power }, sim) =>
      equal(power, 200) && equal(sim.finalValue ?? NaN, 40) && outputAt(sim, 2) >= 34,
    question: '爐內加入更多待加熱物品，若只增加等效熱容量，初始升溫速率如何變化？',
    choices: ['降低', '提高', '維持不變'],
    correct: 0,
    explanation: '初始溫差為零，輸入功率全用於升溫。初始升溫速率為 P/C，熱容量越大，升溫越慢。',
  },
  {
    id: 'second-1',
    lab: 'second',
    title: '控制超越量',
    goal: '保持自然頻率為 4 rad/s，將階躍響應的超越量調到 8%～12%。',
    hint: '固定自然頻率，逐步增加阻尼比，觀察第一個波峰如何變化。',
    check: ({ wn }, result) => equal(wn, 4) && between(metric(result, 'overshoot'), 8, 12),
    question: '對標準欠阻尼二階系統，固定阻尼比並提高自然頻率，超越量百分比如何變化？',
    choices: ['變大', '變小', '維持不變'],
    correct: 2,
    explanation: '標準二階模型的超越量百分比只由阻尼比決定。提高自然頻率會提早到達第一個波峰。',
  },
  {
    id: 'second-2',
    lab: 'second',
    title: '兼顧速度與平穩',
    goal: '讓上升時間不超過 0.45 s、2% 安定時間不超過 1.3 s，且超越量不超過 5%。',
    hint: '先提高阻尼比壓低超越量，再提高自然頻率縮短響應時間。',
    check: (_, result) =>
      metric(result, 'rise') <= 0.45 && metric(result, 'settling') <= 1.3 && metric(result, 'overshoot') <= 5,
    question: '在自然頻率固定的過阻尼區，持續增加阻尼比，為何響應會變慢？',
    choices: ['慢極點逐漸靠近原點', '兩極點都往左移', '極點變成共軛複數'],
    correct: 0,
    explanation: '過阻尼時有兩個負實極點。隨阻尼比增加，較慢的極點靠近原點，對應的暫態項衰減更慢。',
  },
  {
    id: 'pendulum-1',
    lab: 'pendulum',
    title: '壓低擺桿回彈',
    goal: '保持擺長 1 m、角度指令 3°，讓超越量介於 1%～2%，且安定時間不超過 1 s。',
    hint: '把角速度增益提高到接近臨界阻尼所需值的八成，再確認第一個波峰。',
    check: ({ length, angle }, sim) =>
      equal(length, 1) &&
      equal(angle, 3) &&
      between(metric(sim, 'overshoot'), 1, 2) &&
      metric(sim, 'settling') <= 1,
    question: '保持相同的正角速度增益，哪個條件能讓直立點附近的小角度系統漸近穩定？',
    choices: ['Kp = g/L', 'Kp < g/L', 'Kp > g/L'],
    correct: 2,
    explanation: '重力使擺桿偏離直立點。只有比例增益大於 g/L，閉迴路才有正的等效回復係數。',
  },
  {
    id: 'pendulum-2',
    lab: 'pendulum',
    title: '更換短擺桿',
    goal: '改用 0.5 m 擺桿。使阻尼比至少為 1，且安定時間不超過 1.25 s。',
    hint: '縮短擺桿會增大重力項 g/L。先提高角度增益補償，再令角速度增益略高於兩倍自然頻率。',
    check: ({ length, kp, kd }, sim) =>
      equal(length, 0.5) && kd ** 2 >= 4 * (kp - 9.81 / length) && metric(sim, 'settling') <= 1.25,
    question: '若擺長減半且要維持原本的自然頻率，角度增益應如何調整？',
    choices: ['保持不變', '增加原本的 g/L', '減少原本的 g/L'],
    correct: 1,
    explanation: '自然頻率平方等於 Kp − g/L。擺長減半後重力項加倍，要讓差值固定，Kp 應增加原來的 g/L。',
  },
  {
    id: 'drone-1',
    lab: 'drone',
    title: '載重後平穩升高',
    goal: '質量 2 kg，升高指令 2 m。限制超越量不超過 5%，安定時間不超過 2.1 s。',
    hint: '增加載重後，先讓 Kp/m 接近 9 s⁻²，再依阻尼比約 0.7 估算速度增益。',
    check: ({ mass, height }, sim) =>
      equal(mass, 2) && equal(height, 2) && metric(sim, 'overshoot') <= 5 && metric(sim, 'settling') <= 2.1,
    question: '若總質量變成兩倍，要維持完全相同的高度響應，應如何調整兩個增益？',
    choices: ['Kp 與 Kd 都加倍', '只將 Kp 加倍', 'Kp 與 Kd 都減半'],
    correct: 0,
    explanation: '將運動方程式除以質量，係數為 Kp/m 與 Kd/m。兩個增益都加倍才能保持這兩個比值。',
  },
  {
    id: 'drone-2',
    lab: 'drone',
    title: '接近懸停位置',
    goal: '質量 1.5 kg，要求臨界阻尼，並在 0.85 s 內由目標高度的 10% 升到 90%。',
    hint: '提高高度增益以縮短上升時間，再令 Kd² = 4mKp，避免飛越目標高度。',
    check: ({ mass, kp, kd }, sim) =>
      equal(mass, 1.5) && equal(kd ** 2, 4 * mass * kp) && metric(sim, 'rise') <= 0.85,
    question: '若已到達指定高度，但仍以正速度上升，控制器相對於懸停推力會做何調整？',
    choices: ['增加推力', '減少推力', '推力不變'],
    correct: 1,
    explanation: '即使位置誤差為零，速度回授項 −Kd v 仍為負，會降低推力以減速。',
  },
  {
    id: 'frequency-1',
    lab: 'frequency',
    title: '尋找相位交點',
    goal: '固定自然頻率為 4 rad/s，調整輸入頻率，讓相位介於 −91°～−89°。',
    hint: '把 s = jω 代入二階模型。當分母實部為零且虛部為正，輸出落後輸入四分之一週期。',
    check: ({ wn }, result) => equal(wn, 4) && between(metric(result, 'phase'), -91, -89),
    question: '當輸入頻率等於自然頻率且阻尼比 ζ > 0，標準二階低通系統的振幅比為何？',
    choices: ['2ζ', '1/(2ζ)', '恆為 1'],
    correct: 1,
    explanation: '此時分母實部為零。將分子與分母同除以自然頻率的平方，得到 G(jω) = 1/(j2ζ)。',
  },
  {
    id: 'frequency-2',
    lab: 'frequency',
    title: '捕捉共振峰',
    goal: '讓輸入頻率與共振頻率相差不超過 0.1 rad/s，且該處增益至少為 7 dB。',
    hint: '降低阻尼比使峰值升高，再把輸入頻率移到波德圖的共振峰附近。',
    check: ({ omega }, result) =>
      Math.abs(omega - metric(result, 'resonance')) <= 0.1 + 1e-8 && metric(result, 'db') >= 7,
    question: '標準二階低通系統的阻尼比增加到 1/√2 或更高時，共振峰會如何變化？',
    choices: ['移到自然頻率的兩倍', '峰值持續增加', '正頻率範圍內不再有共振峰'],
    correct: 2,
    explanation: '共振峰所在頻率為自然頻率乘上 √(1 − 2ζ²)。當 ζ ≥ 1/√2，就沒有正的共振頻率。',
  },
  {
    id: 'suspension-1',
    lab: 'suspension',
    title: '找出隔振起點',
    goal: '質量 250 kg、剛性 16 kN/m。從 8 rad/s 以上找出增益介於 −0.1～0.1 dB 的路面頻率。',
    hint: '令轉移函數分子、分母的模長相等，消去相同的阻尼項。找出非零的交點。',
    check: ({ mass, stiffness, omega }, sim) =>
      equal(mass, 250) && equal(stiffness, 16) && omega >= 8 && Math.abs(metric(sim, 'db')) <= 0.1,
    question: '只改變阻尼係數，非零的 0 dB 交點如何移動？',
    choices: ['往低頻移動', '往高頻移動', '維持原頻率'],
    correct: 2,
    explanation: '令 (k − mω²)² = k² 可得非零交點 ω = √(2k/m)。阻尼會改變峰值，但不影響這個頻率。',
  },
  {
    id: 'suspension-2',
    lab: 'suspension',
    title: '隔離高頻顛簸',
    goal: '質量 250 kg，輸入頻率 20 rad/s。調整懸吊使車身位移增益不超過 −15 dB。',
    hint: '高頻時，阻尼器也會把路面的速度傳給車身。試著同時降低剛性與阻尼，再觀察共振峰的變化。',
    check: ({ mass, omega }, sim) => equal(mass, 250) && equal(omega, 20) && metric(sim, 'db') <= -15,
    question: '若路面起伏振幅為 1 cm，增益為 −20 dB 時車身振幅是多少？',
    choices: ['0.1 cm', '0.01 cm', '0.5 cm'],
    correct: 0,
    explanation: '由 20 log₁₀(振幅比) = −20 可知，車身振幅是路面振幅的十分之一。',
  },
  {
    id: 'antenna-1',
    lab: 'antenna',
    title: '追蹤緩慢掃描',
    goal: '以 2 rad/s 掃描，要求增益介於 −0.3～0.3 dB，相位落後不超過 6°。',
    hint: '提高追蹤增益使相位接近零，縮短時間常數以減少振幅放大。',
    check: ({ omega }, sim) =>
      equal(omega, 2) && Math.abs(metric(sim, 'db')) <= 0.3 && Math.abs(metric(sim, 'phase')) <= 6,
    question: '當增益為 0 dB 但相位落後 6°，天線和目標的角度是否永遠相同？',
    choices: ['相同，振幅相等即可', '不同，波峰出現時間有差距', '不同，天線掃描頻率較低'],
    correct: 1,
    explanation: '0 dB 只保證振幅相等。正弦穩態下輸入與輸出同頻，但落後 6° 表示波峰晚了 1/60 週期。',
  },
  {
    id: 'antenna-2',
    lab: 'antenna',
    title: '量測半功率頻寬',
    goal: '調出無共振峰的響應，頻寬為 7.0～7.2 rad/s，再讓輸入頻率與頻寬相差不超過 0.1 rad/s。',
    hint: '令 4Kτ 接近且不超過 2，可消除共振峰。若頻寬太窄，就縮短 τ 並配合提高 K。',
    check: ({ omega }, sim) =>
      sim.metrics.find((m) => m.key === 'resonance')?.value === null &&
      between(metric(sim, 'bandwidth'), 7, 7.2) &&
      Math.abs(metric(sim, 'bandwidth') - omega) <= 0.1 + 1e-8,
    question: '相對於低頻增益，半功率點的振幅比約為多少？',
    choices: ['0.5', '1', '0.707'],
    correct: 2,
    explanation: '振幅平方降到一半時，振幅比為 1/√2，換成分貝約為 −3.01 dB。',
  },
  {
    id: 'pid-1',
    lab: 'pid',
    title: '純比例控制',
    goal: '關閉積分與微分，只用比例增益讓單位階躍的穩態誤差為 10%。',
    hint: '將 Ki、Kd 歸零。受控體的直流增益為 1，單位負回授下穩態誤差為 1/(1 + Kp)。',
    check: ({ ki, kd }, result) => equal(ki, 0) && equal(kd, 0) && equal(result.finalValue ?? NaN, 0.9),
    question: '這個受控體使用有限的正比例增益時，如何讓穩定閉迴路的階躍穩態誤差降至零？',
    choices: ['加入正的積分增益並維持穩定', '只提高微分增益', '只將比例增益加倍'],
    correct: 0,
    explanation: '積分項會累積持續存在的誤差。若閉迴路穩定，對固定階躍的誤差就能趨近零。',
  },
  {
    id: 'pid-2',
    lab: 'pid',
    title: '整定三項控制器',
    goal: '啟用 P、I、D 三項，使階躍穩態誤差為零、超越量不超過 5%、2% 安定時間不超過 2.5 s。',
    hint: '嘗試增強微分抑制超越。也可以讓 Kd s² + Kp s + Ki 與受控體分母 (s + 1)² 成比例。',
    check: ({ kp, ki, kd }, result) =>
      kp > 0 &&
      ki > 0 &&
      kd > 0 &&
      equal(result.finalValue ?? NaN, 1) &&
      metric(result, 'overshoot') <= 5 &&
      metric(result, 'settling') <= 2.5,
    question: '在實機上把微分增益調得很大，最需要留意哪個問題？',
    choices: ['控制器失去積分作用', '量測中的高頻雜訊被放大', '所有閉迴路極點都回到原點'],
    correct: 1,
    explanation: '理想微分項的增益隨頻率增加，容易放大量測雜訊。實務上常加上微分濾波器並限制控制輸出。',
  },
  {
    id: 'carpid-1',
    lab: 'carpid',
    title: '量測無積分速差',
    goal: '關閉積分，目標車速設為 20 m/s。讓穩態車速達 18 m/s，且超越量不超過 5%。',
    hint: '用穩態速差比例 0.5/(0.5 + Kp) 求比例增益，再提高微分增益以限制超越量。',
    check: ({ ki, speed }, sim) =>
      equal(ki, 0) && equal(speed, 20) && equal(sim.finalValue ?? NaN, 18) && metric(sim, 'overshoot') <= 5,
    question: '只增加微分增益，為什麼無法消除定速行駛的穩態誤差？',
    choices: ['因為感測器增益變小', '因為定速時加速度為零', '因為阻力也會變成零'],
    correct: 1,
    explanation: '這裡對量測車速微分，定速時微分輸出為零。若沒有積分或前饋，抵銷阻力仍需要速度誤差。',
  },
  {
    id: 'carpid-2',
    lab: 'carpid',
    title: '用 PI 消除速差',
    goal: '只用 PI 控制定速，讓穩態速差為零、上升時間不超過 0.9 s，超越量不超過 17%。',
    hint: '關閉微分並啟用積分。先令 Ki/Kp = 0.5，讓控制器零點抵消車身極點，再調整反應速度。',
    check: ({ speed, ki, kd }, sim) =>
      ki > 0 &&
      equal(kd, 0) &&
      equal(sim.finalValue ?? NaN, speed) &&
      metric(sim, 'rise') <= 0.9 &&
      metric(sim, 'overshoot') <= 17,
    question: '達到目標車速後，哪一項能在零速差時持續供應克服阻力的控制量？',
    choices: ['比例項', '微分項', '積分項'],
    correct: 2,
    explanation: '誤差歸零時，積分值停止改變，但先前累積的控制量仍會保留，讓車速不因阻力而下降。',
  },
  {
    id: 'dronepid-1',
    lab: 'dronepid',
    title: '無積分定高',
    goal: '關閉積分，讓高度差穩定在 2 m。要求臨界阻尼，且安定時間不超過 2 s。',
    hint: 'Ki 歸零後，特徵式降為二階。令 (1 + Kd)² = 4Kp，再往左移動重合的極點。',
    check: ({ kp, ki, kd }, sim) =>
      equal(ki, 0) &&
      equal((1 + kd) ** 2, 4 * kp) &&
      equal(sim.finalValue ?? NaN, 2) &&
      metric(sim, 'settling') <= 2,
    question: '為什麼這個模型沒有額外擾動時，關閉積分控制仍可追蹤固定高度？',
    choices: ['受控體已有一個積分器', '微分增益會消除所有偏差', '空氣阻力等於重量'],
    correct: 0,
    explanation:
      '垂直速度經積分才得到高度，受控體因此具有原點極點。閉迴路穩定時，固定高度指令的穩態誤差為零。',
  },
  {
    id: 'dronepid-2',
    lab: 'dronepid',
    title: '抑制定高回彈',
    goal: '目標高度差為 1 m、Ki = 0.5 s⁻³，要求超越量不超過 2.5%，且安定時間不超過 7 s。',
    hint: '先提高比例增益，再用微分增益限制上升速度。留意積分項造成的緩慢回落。',
    check: ({ height, ki }, sim) =>
      equal(height, 1) && equal(ki, 0.5) && metric(sim, 'overshoot') <= 2.5 && metric(sim, 'settling') <= 7,
    question: '與直接對高度誤差微分相比，只對量測高度微分有何好處？',
    choices: ['消除所有量測雜訊', '避免高度指令跳變造成微分衝擊', '可以移除速度回授'],
    correct: 1,
    explanation: '當目標高度突然改變，真實高度仍連續。微分項取自量測速度，可避開指令階躍造成的理想脈衝。',
  },
]
