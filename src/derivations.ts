import type { LabId } from './engine'

const tex = String.raw

export const derivations: Record<LabId, { formula: string; note: string }[]> = {
  dynamics: [
    {
      formula: tex`\frac{X(s)}{F(s)}=\frac{1}{ms^2+cs+k}`,
      note: '從平衡位置靜止起步，初始位移與速度都為零。對運動方程式做拉氏轉換，速度項變成 sX(s)，加速度項變成 s²X(s)。',
    },
    {
      formula: tex`\omega_n=\sqrt{\frac{k}{m}},\quad \zeta=\frac{c}{2\sqrt{km}}`,
      note: '將分母除以 m，與標準二階分母比較。令阻尼比等於 1，可得臨界阻尼係數為 2√(km)。',
    },
    {
      formula: tex`x_{\rm eq}=\frac{F_0}{k}`,
      note: '令速度與加速度為零，彈簧力恰好平衡固定外力 F₀。若 c = 0，質量塊會持續繞這個位置振盪。',
    },
  ],
  motor: [
    {
      formula: tex`(Ls+R)I=V-K_e\Omega,\quad (Js+b)\Omega=K_t I`,
      note: '由電壓平衡和轉矩平衡分別列式。此處 L = 0.2 H，轉矩常數與反電動勢常數的數值都是 0.5。',
    },
    {
      formula: tex`\Omega_\infty=\frac{K_t V_0}{Rb+K_tK_e}`,
      note: '消去電流 I 並令 s = 0。反電動勢隨轉速增加，會減少流過電樞的電流。',
    },
  ],
  rocket: [
    {
      formula: tex`m\dot v=ma-bv,\quad \tau=\frac{m}{b}`,
      note: '以懸停為工作點，a 表示額外推力除以質量。把線性阻力移到等號左邊，再除以 b 得一階標準式。',
    },
    {
      formula: tex`v(t)=a\tau(1-e^{-t/\tau})`,
      note: '由靜止施加固定的額外推力。初始速度斜率為 a，速度上升後阻力漸增，最後達到 aτ。',
    },
  ],
  blocks: [
    {
      formula: tex`\frac{E(s)}{R(s)}=\frac{1}{1+HG(s)}`,
      note: '把 Y = GE 代回比較點的關係式 E = R − HY。當 H 不等於 1，這裡的誤差是參考值與回授量的差。',
    },
    {
      formula: tex`y(\infty)=T(0)=\frac{K}{1+KH}`,
      note: '施加單位階躍，閉迴路穩定時可用終值定理求輸出。若 K = 4、H = 1，穩態輸出為 0.8。',
    },
    {
      formula: tex`\tau_{\rm cl}=\frac{\tau}{1+KH}`,
      note: '把閉迴路分母的常數項化為 1，讀出 s 的係數。固定 K 與 τ，增加 H 會縮短時間常數，也會降低穩態輸出。',
    },
  ],
  cruise: [
    {
      formula: tex`m\dot v+bv=K(v_r-v)`,
      note: '以速度差乘上增益得到驅動力，扣掉行駛阻力後即為淨力。用公噸和千牛頓配合計算，速度單位是 m/s。',
    },
    {
      formula: tex`\tau_c=\frac{m}{b+K},\quad e_\infty=\frac{bv_r}{b+K}`,
      note: '把含車速的項移至左邊並除以 b + K。提高 K 可加快反應並縮小定速誤差，模型未考慮驅動力上限。',
    },
  ],
  servo: [
    {
      formula: tex`\ddot\theta+d\dot\theta=K(r-H\theta)`,
      note: '驅動器收到的是指令角度減去感測值。穩定後角速度與角加速度為零，因此實際角度為 r/H。',
    },
    {
      formula: tex`s_{1,2}=\frac{-d\pm\sqrt{d^2-4KH}}{2}`,
      note: '對閉迴路特徵方程式求根。感測器倍率也會改變極點，因此校正後要重新確認阻尼與定位時間。',
    },
  ],
  transfer: [
    {
      formula: tex`Y(s)=\frac{G(s)}{s},\; y(\infty)=G(0)=K`,
      note: '單位階躍的拉氏轉換為 1/s。此處兩極點都在左半平面，因此可用終值定理。移動零點時，直流增益仍為 K。',
    },
    {
      formula: tex`\dot y(0^+)=\lim_{s\to\infty}sG(s)=\frac{Kp_1p_2}{z}`,
      note: '初始輸出為零，對輸出的導數使用初值定理。固定極點並把零點移近原點，初始斜率就會增大。',
    },
    {
      formula: tex`z=p_1\quad\Rightarrow\quad G(s)=\frac{Kp_2}{s+p_2}`,
      note: '當零點與第一個極點重合，分子分母可以約去相同因式。試著從曲線確認剩餘時間常數是否為 1/p₂。',
    },
  ],
  gears: [
    {
      formula: tex`J\ddot\theta+d\dot\theta=k(\theta_i/N-\theta)`,
      note: '先將輸入角度除以減速比 N。等效輸入角與負載角的差產生扭矩，此處負載慣量 J = 1 kg·m²。',
    },
    {
      formula: tex`s_{1,2}=-d/2\pm\sqrt{d^2/4-k}`,
      note: '分母為 s² + ds + k。若剛性大於 d²/4，兩極點具有虛部，負載會繞著最終角度振盪。',
    },
  ],
  pump: [
    {
      formula: tex`\frac{Q(s)}{V(s)}=\frac{K}{1+\tau_p s}\frac{1}{1+\tau_f s}`,
      note: '幫浦和管路各有一個一階延遲。兩段串聯，總直流增益為 K，各段極點都是其時間常數倒數的負值。',
    },
    {
      formula: tex`\frac{q(t)}{KV_0}=1-(1+t/\tau)e^{-t/\tau}`,
      note: '兩段時間常數都為 τ 時，轉移函數出現重極點。從靜止啟動，經過一個 τ，流量只達終值的約 26.4%。',
    },
  ],
  first: [
    {
      formula: tex`y(t)=AK(1-e^{-t/\tau})`,
      note: '從零初始狀態施加振幅 A 的階躍。將 G(s) 乘以 A/s，再做拉氏反轉換，可得穩態值 AK 與指數衰減項。',
    },
    {
      formula: tex`t_r=t_{90\%}-t_{10\%}=\tau\ln 9`,
      note: '令輸出分別達到終值的 10% 與 90%，解出兩個時間再相減。上升時間約為 2.20 個時間常數。',
    },
    {
      formula: tex`e^{-t_s/\tau}=0.02\Rightarrow t_s=\tau\ln 50`,
      note: '此響應單調上升，相對誤差降到 2% 後不會再超出誤差帶。若 τ = 1 s，安定時間約為 3.91 s。',
    },
  ],
  fan: [
    {
      formula: tex`n_\infty=n_{100}\,\frac{D}{100}`,
      note: '用百分數 D 表示工作週期。假設轉速與平均驅動電壓成正比，忽略風扇的最低啟動電壓。',
    },
    {
      formula: tex`t_*=-\tau\ln(1-n_*/n_\infty)`,
      note: '由一階系統的階躍響應反解首次達到指定轉速的時間。目標轉速越接近終速，所需時間越長。',
    },
  ],
  oven: [
    {
      formula: tex`C\frac{d\Delta T}{dt}=P-h\Delta T`,
      note: '以環境溫度 25°C 為基準。加熱功率扣除散熱後等於儲熱速率，ΔT 為爐內溫度減去環境溫度。',
    },
    {
      formula: tex`T(t)=25+\frac{P}{h}(1-e^{-ht/C})`,
      note: '從環境溫度開始加熱，穩態溫升為 P/h。把時間常數 C/h 代入一階解，再加回環境溫度即為攝氏爐溫。',
    },
  ],
  second: [
    {
      formula: tex`\omega_d=\omega_n\sqrt{1-\zeta^2}`,
      note: '在欠阻尼範圍 0 < ζ < 1，兩個共軛極點的虛部大小就是阻尼振盪頻率。固定自然頻率時，增加阻尼比會拉長振盪週期。',
    },
    {
      formula: tex`t_p=\frac{\pi}{\omega_d}`,
      note: '對階躍響應微分，找出 t > 0 時斜率第一次為零的時刻。第一個波峰出現在半個振盪週期後。',
    },
    {
      formula: tex`M_p=e^{-\zeta\omega_n t_p}\times 100\%`,
      note: '將峰值時間代入響應式，計算波峰高出穩態值的百分比。若 ζ = 0.25、ωₙ = 4 rad/s，峰值時間約 0.81 s，超越量約 44.43%。',
    },
  ],
  pendulum: [
    {
      formula: tex`\ddot\theta=(g/L)\theta+u`,
      note: '以直立為零點，u 為控制力矩除以轉動慣量。重力項與傾角同號，所以開迴路的偏差會放大。',
    },
    {
      formula: tex`\omega_n^2=K_p-g/L,\quad 2\zeta\omega_n=K_d`,
      note: '用角度與角速度負回授抵銷重力的不穩定作用。指令端再乘上 Kp − g/L，使穩定後的角度跟隨指令。',
    },
  ],
  drone: [
    {
      formula: tex`m\ddot z=K_p(r-z)-K_d\dot z`,
      note: '假設基準推力已抵銷重量。高度差決定額外推力，垂直速度回授則抑制上升或下降過快。',
    },
    {
      formula: tex`\omega_n=\sqrt{K_p/m},\quad \zeta=\frac{K_d}{2\sqrt{mK_p}}`,
      note: '將方程式除以質量並比較二階分母。增加載重時，若維持原增益，自然頻率與阻尼比都會降低。',
    },
  ],
  frequency: [
    {
      formula: tex`|G|=\tfrac{1}{\sqrt{(1-r^2)^2+(2\zeta r)^2}}`,
      note: '令 r = ω/ωₙ，分子分母同除以自然頻率的平方。把分母實部與虛部分別平方相加再開根號，即可求出振幅比。',
    },
    {
      formula: tex`M_{\rm dB}=20\log_{10}|G|`,
      note: '0 dB 代表輸出與輸入振幅相等。當 ω = ωₙ，振幅比為 1/(2ζ)，輸出相位落後 90°。',
    },
    {
      formula: tex`\omega_r=\omega_n\sqrt{1-2\zeta^2}`,
      note: '找出使振幅比分母最小的正頻率。只有 0 < ζ < 1/√2 時才有共振峰，峰值位置會低於自然頻率。',
    },
  ],
  suspension: [
    {
      formula: tex`m\ddot x=c(\dot y-\dot x)+k(y-x)`,
      note: '路面位移 y 同時驅動彈簧和阻尼器。將剛性與阻尼換成 N/m 與 N·s/m，再與公斤制質量一起計算。',
    },
    {
      formula: tex`|T|^2=\frac{k^2+c^2\omega^2}{(k-m\omega^2)^2+c^2\omega^2}`,
      note: '代入 s = jω，比較分子與分母的模長平方。當 mω² 大於 2k，車身振幅會小於路面振幅。',
    },
  ],
  antenna: [
    {
      formula: tex`\omega_n=\sqrt{K/\tau},\quad \zeta=\frac{1}{2\sqrt{K\tau}}`,
      note: '將追蹤迴路分母 τs² + s + K 除以 τ。單獨提高增益可提高自然頻率，但也會降低阻尼比。',
    },
    {
      formula: tex`\phi=-\operatorname{atan2}(\omega,K-\tau\omega^2)`,
      note: '由複數分母求相位，atan2 的弧度值乘上 180/π 可換成度。當掃描頻率超過自然頻率，相位落後會超過 90°。',
    },
  ],
  pid: [
    {
      formula: tex`s^3+as^2+bs+K_i=0`,
      note: '啟用積分時，將控制器與受控體代入單位負回授特徵方程式 1 + CG = 0，整理後得到 a = 2 + Kd、b = 1 + Kp。',
    },
    {
      formula: tex`0<K_i<(2+K_d)(1+K_p)`,
      note: '比例與微分增益非負時，依勞斯穩定判據，三次式還需滿足 ab > Ki。本實驗的增益範圍符合這個條件，加入積分可消除階躍穩態誤差。',
    },
    {
      formula: tex`K_i=0\quad\Rightarrow\quad e(\infty)=\frac{1}{1+K_p}`,
      note: '關閉積分時，回到二階閉迴路。對單位階躍使用終值定理，微分項在穩態消失。若 Kp = 9，穩態誤差為 0.1。',
    },
  ],
  carpid: [
    {
      formula: tex`U=(K_p+K_i/s)(V_r-V)-K_d sV`,
      note: '比例與積分根據速差運作。微分項只看車速變化，所以目標車速突然改變時不會直接產生微分衝擊。',
    },
    {
      formula: tex`K_i=0\ \Rightarrow\ \frac{e_\infty}{v_r}=\frac{0.5}{K_p+0.5}`,
      note: '受控體的直流增益為 2。關閉積分後，穩態下只有比例項提供驅動力，速差比例等於 1/(1 + 2Kp)。',
    },
  ],
  dronepid: [
    {
      formula: tex`T(s)=\frac{K_p s+K_i}{s^3+(1+K_d)s^2+K_p s+K_i}`,
      note: '把量測高度微分後送回控制器。速度阻力與微分回授共同形成分母的二次項，分子只含比例和積分增益。',
    },
    {
      formula: tex`K_i=0\ \Rightarrow\ T(s)=\frac{K_p}{s^2+(1+K_d)s+K_p}`,
      note: '關閉積分時約去共同因子 s。由直流增益 1 可知，若無持續擾動，穩定後的高度差等於目標值。',
    },
  ],
}
