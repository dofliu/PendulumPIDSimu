import { applications, type LabId, type Params, type Simulation } from './engine'
import { AppliedMachine } from './AppliedMachine'

type Props = { id: LabId; p: Params; sim: Simulation; index: number }

export function Machine({ id, p, sim, index }: Props) {
  if (!Object.hasOwn(applications,id)) return <AppliedMachine id={id} p={p} sim={sim} index={index} />
  const { t, input, output } = sim.points[index]
  if (id === 'blocks' || id === 'pid') return <Loop p={p} input={input} output={output} pid={id === 'pid'} />
  if (id === 'transfer') return <PoleMap p={p} t={t} />
  if (id === 'first') return <Tank t={t} output={output} maximum={p.gain * input} />
  const reference =
    id === 'dynamics'
      ? p.force / p.k
      : id === 'second'
        ? p.amplitude
        : Math.pow(10, (sim.metrics.find((m) => m.key === 'db')?.value ?? 0) / 20)
  const force = id === 'frequency' ? input : 1
  return <Oscillator displacement={output / reference} force={force} />
}

// One turn of the spring is projected as two elliptical arcs with a shaded return.
function Spring({ length }: { length: number }) {
  const pitch = length / 10
  const front = Array.from({ length: 10 }, (_, i) => {
    const start = i * pitch
    return `M${start} -17 c-8 0 ${pitch / 2 - 8} 34 ${pitch / 2} 34`
  }).join(' ')
  const back = Array.from({ length: 10 }, (_, i) => {
    const start = (i + 0.5) * pitch
    return `M${start} 17 c8 0 ${pitch / 2 + 8} -34 ${pitch / 2} -34`
  }).join(' ')
  return (
    <g fill="none" strokeLinecap="round">
      <path d={back} stroke="#39394b" strokeWidth="6.5" />
      <path d={back} stroke="url(#return)" strokeWidth="4" />
      <path d={front} stroke="#353546" strokeWidth="7" />
      <path d={front} stroke="url(#steel)" strokeWidth="5.9" />
      <path d={front} stroke="url(#glint)" strokeWidth="1.6" transform="translate(-1.5,0)" />
    </g>
  )
}

function Oscillator({ displacement, force }: { displacement: number; force: number }) {
  const x = 252 + displacement * 51
  const fx = x + 130
  const direction = force < 0 ? -1 : 1
  const end = fx + (direction < 0 ? 0 : 58 * force)
  const start = fx + (direction < 0 ? -force * 58 : 0)
  return (
    <svg
      viewBox="0 0 520 316"
      className="rig"
      role="img"
      aria-label="質量、彈簧與阻尼器模型，位移與響應曲線同步"
    >
      <defs>
        {Object.entries({
          steel: ['#6e7083', '#fafaff', '#babdca', '#808498', '#424459', '#9ca1b0', '#f6f6ff', '#81849a'],
          glint: ['#787b91', '#fff', '#fff', '#c9cce0', '#fff', '#636577'],
          return: ['#38394a', '#717483', '#b8bbcd', '#7a7c8f', '#434458'],
          chrome: ['#5a5e76', '#cbcde1', '#fff', '#a9abc0', '#666980', '#424760', '#9699a9'],
          piston: [
            '#494c64',
            '#686b85',
            '#afb5c9',
            '#d1d5e2',
            '#9497ad',
            '#62677e',
            '#41445b',
            '#30344b',
            '#64667b',
          ],
          plate: ['#fff', '#daddf0', '#c2c7da'],
          tire: ['#636577', '#2a2a3b', '#111122'],
          edge: ['#d5d8e9', '#f3f4fc', '#daddec', '#abb0c5'],
          purple: ['#a08afa', '#8767ed', '#6947d9'],
          side: ['#775add', '#5335bb', '#4025a6'],
        }).map(([id, colors]) => (
          <linearGradient id={id} key={id} x1="0" y1="0" x2="0" y2="1">
            {colors.map((color, i) => (
              <stop key={i} offset={i / (colors.length - 1)} stopColor={color} />
            ))}
          </linearGradient>
        ))}
        <linearGradient id="table" x1="0" y1="0" x2="1" y2=".25">
          <stop stopColor="#c8cce0" />
          <stop offset=".25" stopColor="#f2f3fc" />
          <stop offset="1" stopColor="#e0e3f0" />
        </linearGradient>
        <linearGradient id="wall">
          <stop stopColor="#d4d7e4" />
          <stop offset=".6" stopColor="#a6adc3" />
          <stop offset="1" stopColor="#7d869f" />
        </linearGradient>
        <linearGradient id="top" x1="0" y1="0" x2="1" y2=".35">
          <stop stopColor="#d2c9ff" />
          <stop offset="1" stopColor="#a692fa" />
        </linearGradient>
        <filter id="blur" x="-25%" y="-60%" width="160%" height="220%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <g id="screw">
          <circle r="4.5" fill="#f7f9ff" />
          <circle r="4.5" cy="-.6" fill="#82879a" />
          <circle r="3.5" fill="url(#chrome)" />
          <path d="M-1.8 1.5l3.6-3" stroke="#454862" strokeWidth="1.5" />
        </g>
        <g id="wheel">
          <path fill="url(#tire)" d="M0-17h9a17 17 0 0 1 0 34H0Z" />
          <circle r="17" fill="url(#tire)" stroke="#2c2b3e" />
          <circle r="12" fill="url(#chrome)" stroke="#232334" strokeWidth="2" />
          <circle r="8.5" fill="url(#edge)" stroke="#76788a" strokeWidth=".8" />
          <circle r="4.5" fill="url(#piston)" stroke="#44465a" />
          <g transform={`rotate(${((x - 252) * 180) / (17 * Math.PI)})`} fill="#5f637a">
            <circle cx="6.5" r="1.35" />
            <circle cx="-6.5" r="1.35" />
            <circle cy="6.5" r="1.35" />
            <circle cy="-6.5" r="1.35" />
          </g>
        </g>
      </defs>
      {/* Extruded aluminum base and rail */}
      <path
        d="M26 262h426l47-36"
        stroke="#3c355e"
        opacity=".24"
        fill="none"
        strokeWidth="24"
        filter="url(#blur)"
      />
      <path d="M49 258v14q0 6 7 6h37l12-11v-9M392 258v14q0 6 7 6h37l12-11v-9" fill="#53566e" />
      <path d="M20 241h436l46-39H66Z" fill="url(#table)" stroke="#c2c6d8" strokeLinejoin="round" />
      <path d="M20 241h436v23H24q-4 0-4-4Z" fill="url(#edge)" stroke="#b3bbd0" />
      <path d="M456 241l46-39v20q0 3-3 6l-43 36Z" fill="#9ca2bc" stroke="#969eb9" />
      <path d="M21 242h434" stroke="white" strokeWidth="1.8" />
      <path d="M23 259h432l45-38" fill="none" stroke="#949bb3" strokeWidth="1.5" />
      <path d="M30 249h417" stroke="#bcc1d4" />
      {[38, 434].map((n) => (
        <use key={n} href="#screw" x={n} y="251" />
      ))}
      <path d="M56 225h396l15-13H68Z" fill="#979cb3" />
      <path d="M56 225h396v6H56Z" fill="url(#piston)" />
      <path d="M452 225l15-13v6l-15 13" fill="#52596f" />
      <path d="M68 218h390M58 225h393" stroke="#f4f6ff" strokeWidth="2" />
      <path d="M81 224h357" stroke="#535a77" />
      {/* Fixed frame */}
      <path d="M37 229h60l46-30H71Z" filter="url(#blur)" fill="#37364f" opacity=".4" />
      <path d="M48 69l37-31h26L74 69Z" fill="#edf0fa" stroke="#bcc2d8" />
      <path d="M74 69l37-31v162l-37 31Z" fill="url(#wall)" stroke="#949bb3" />
      <rect x="48" y="69" width="26" height="162" rx="2" fill="url(#edge)" stroke="#b1b6cb" />
      <path d="M50 228V70h24l36-30" stroke="#fff" fill="none" strokeWidth="2" />
      {[83, 214].map((n) => (
        <use key={n} href="#screw" x={61} y={n} />
      ))}
      <path d="M44 224h36l32-27h8l-39 34H44Z" fill="#f2f4ff" />
      <path d="M44 224h36v10H44Z" fill="url(#plate)" />
      <path d="M80 224l40-33v10l-40 33" fill="#9199b2" />
      {[103, 168].map((y, i) => (
        <g key={y} transform={`translate(94 ${y})`}>
          <ellipse rx="7" ry="12" fill="#63677d" />
          <path d="M0-11h9V11H0Z" fill="url(#chrome)" />
          <ellipse cx="9" rx="6" ry="11" fill="url(#piston)" />
          <rect x="9" y="-4" width={24} height="8" rx="2" fill="url(#chrome)" />
          {i === 0 ? (
            <g transform="translate(31 0)">
              <rect x={x - 132} y="-4" width="26" height="8" fill="url(#chrome)" />
              <path d="M0 0V-17" stroke="#686b81" strokeWidth="6" strokeLinecap="round" />
              <Spring length={x - 132} />
              <path d={`M${x - 132} -17v17`} stroke="#62667b" strokeWidth="6" strokeLinecap="round" />
            </g>
          ) : (
            <>
              <rect x="19" y="-14" width="75" height="28" fill="url(#piston)" />
              <rect x="19" y="-15" width="6" height="30" rx="1" fill="url(#chrome)" />
              <rect x="88" y="-15" width="6" height="30" rx="1" fill="url(#chrome)" />
              <ellipse cx="94" rx="5" ry="14.5" fill="url(#piston)" />
              <rect x="94" y="-5" width={x - 188 + 15} height="10" rx="2" fill="url(#chrome)" />
            </>
          )}
        </g>
      ))}
      <g transform={`translate(${x},0)`}>
        <ellipse cx="65" cy="219" rx="70" ry="9" fill="#292541" opacity=".46" filter="url(#blur)" />
        <use href="#wheel" x="91" y="201" />
        <use href="#wheel" x="25" y="207" />
        <path d="M-3 186h115l29-24v13l-29 25H-3Z" fill="#33344b" />
        <path d="M-3 186h115v14H-3Z" fill="url(#piston)" />
        <use href="#wheel" x="85" y="207" />
        <path
          d="M3 87l30-25q3-3 8-3h87q11 0 11 10v89q0 5-4 8l-29 24Z"
          fill="url(#side)"
          stroke="#5437b9"
          strokeLinejoin="round"
        />
        <path d="M2 88l31-26q3-3 8-3h88q6 0 8 4l-32 28Z" fill="url(#top)" />
        <path d="M111 96l26-23v82q0 6-4 9l-22 19Z" fill="url(#side)" />
        <rect
          x="0"
          y="85"
          width="109"
          height="106"
          rx="8"
          fill="url(#purple)"
          stroke="#6349c9"
          strokeWidth="1.3"
        />
        <path d="M1 159V94q0-8 8-8h91q5 0 7 4" fill="none" stroke="#e1dcff" strokeWidth="2" />
        <path d="M108 92v89q0 8-8 8H9" fill="none" stroke="#7550ec" strokeWidth="2" />
        <text x="54" y="149" fontSize="41" fontStyle="italic" textAnchor="middle" fill="white">
          m
        </text>
        <path d="M56 63V28" stroke="#8e85ba" strokeDasharray="4 4" strokeWidth="1.5" />
        <path d="M56 35h68" stroke="#7050de" strokeWidth="2.5" />
        <path d="M124 35l-11-5v10Z" fill="#7050de" />
        <text x="129" y="41" fontStyle="italic" fontSize="23" fill="#6345cf">
          x(t)
        </text>
      </g>
      <g fill="#474963" fontSize="25" fontStyle="italic" textAnchor="middle">
        <text x={(x + 119) / 2} y="72">
          k
        </text>
        <text x="151" y="207">
          c
        </text>
      </g>
      <g strokeLinejoin="round" fill="#079e98" opacity={Math.min(Math.abs(force) * 7, 1)}>
        <path d={`M${start} 127H${end}`} stroke="#079e98" strokeWidth="4" strokeLinecap="round" />
        <path d={`M${end + direction * 2} 127l${-direction * 13} -7v14Z`} />
        <text x={fx + 30} y="109" fontStyle="italic" fontSize="23" textAnchor="middle">
          F(t)
        </text>
      </g>
    </svg>
  )
}

function Loop({ p, pid, output, input }: { p: Params; pid: boolean; output: number; input: number }) {
  const feedback = pid ? 1 : p.h
  return (
    <svg className="rig diagram" viewBox="0 0 520 300" role="img" aria-label="負回授方塊圖">
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 0L10 5L0 10Z" fill="#6d6d8b" />
        </marker>
      </defs>
      <g fill="none" stroke="#6d6d8b" strokeWidth="2.4" markerEnd="url(#arrow)">
        <path d="M20 110H74" />
        <path d="M111 110H164" />
        <path d="M377 110H498" />
        <path d="M430 110V230H333" />
        <path d="M206 230H93V129" />
        {pid && <path d="M247 110H280" />}
      </g>
      <circle cx="430" cy="110" r="4" fill="#696884" />
      <circle cx="93" cy="110" r="18" fill="#fff" stroke="#74748d" strokeWidth="2" />
      <text x="93" y="117">
        Σ
      </text>
      <text x="68" y="95">
        +
      </text>
      <text x="76" y="151">
        −
      </text>
      {pid ? (
        <>
          <rect x="164" y="78" width="83" height="64" rx="8" fill="#7761e4" />
          <text x="205" y="117" fill="white">
            PID
          </text>
          <rect x="280" y="78" width="97" height="64" rx="8" fill="#7761e4" />
          <text x="328" y="117" fill="white" fontSize="18">
            1/(s+1)²
          </text>
          <text x="270" y="174" fontSize="17">
            Kp = {p.kp}　Ki = {p.ki}　Kd = {p.kd}
          </text>
        </>
      ) : (
        <>
          <rect x="164" y="70" width="213" height="80" rx="8" fill="#7761e4" />
          <text x="270" y="117" fill="white" fontSize="18">
            G(s) = {p.gain} / ({p.tau}s + 1)
          </text>
        </>
      )}
      <rect x="206" y="201" width="127" height="58" rx="8" fill="#e1f8f5" stroke="#24ab9c" />
      <text x="269" y="237" fill="#13736b">
        H = {feedback}
      </text>
      <text x="42" y="72">
        r(t)
      </text>
      <text x="136" y="72">
        e(t)
      </text>
      <text x="461" y="72">
        y(t)
      </text>
      <text x="135" y="50" fill="#078e83">
        {(input - feedback * output).toFixed(2)}
      </text>
      <text x="461" y="50" fill="#7453da">
        {output.toFixed(2)}
      </text>
      <text x="270" y="284" fontSize="18">
        回授量　{(output * feedback).toFixed(3)}
      </text>
    </svg>
  )
}

function PoleMap({ p, t }: { p: Params; t: number }) {
  const scale = 338 / Math.max(5, p.p1, p.p2, p.z)
  return (
    <svg className="rig diagram" viewBox="0 0 520 300" role="img" aria-label="極零點分布與極點對應的指數衰減">
      <path d="M34 120H475l-9-5m9 5-9 5M417 206V28l-5 9m5-9 5 9" fill="none" stroke="#7a7b91" strokeWidth="2" />
      <text x="474" y="104">
        Re
      </text>
      <text x="445" y="41">
        Im
      </text>
      <text x="425" y="146">
        0
      </text>
      {[p.p1, p.p2].map((n, i) => (
        <g key={i}>
          <path
            transform={`translate(${417 - n * scale},120)`}
            d="M-7-7L7 7M-7 7L7-7"
            stroke="#7650dd"
            strokeWidth="3.5"
          />
          <text x={417 - n * scale} y={i ? 156 : 88}>
            −{n}
          </text>
          <text x="94" y={235 + 36 * i} fontSize="19">
            e
            <tspan baselineShift="super" fontSize="16">
              −{n} t
            </tspan>
          </text>
          <rect x="157" y={224 + 36 * i} width="280" height="11" rx="5" fill="#e6e3f9" />
          <rect x="157" y={224 + 36 * i} width={280 * Math.exp(-n * t)} height="11" rx="5" fill="#795de8" />
        </g>
      ))}
      <circle cx={417 - p.z * scale} cy="120" r="13" fill="none" strokeWidth="3" stroke="#079e91" />
      <text x="128" y="39" fill="#6748ce">
        × 極點
      </text>
      <text x="267" y="39" fill="#079e91">
        ○ 零點 −{p.z}
      </text>
    </svg>
  )
}

function Tank({ t, output, maximum }: { t: number; output: number; maximum: number }) {
  const level = 254 - (160 * output) / maximum
  return (
    <svg className="rig diagram" viewBox="0 0 520 316" role="img" aria-label="一階水槽的相對液位變化">
      <defs>
        <linearGradient id="water">
          <stop stopColor="#8371ed" />
          <stop offset=".45" stopColor="#b0a2ff" />
          <stop offset="1" stopColor="#6a50e2" />
        </linearGradient>
        <linearGradient id="pipe" x2="0" y2="1">
          <stop stopColor="#777e98" />
          <stop offset=".4" stopColor="#ebeefc" />
          <stop offset="1" stopColor="#747d97" />
        </linearGradient>
      </defs>
      <ellipse cx="254" cy="274" rx="143" ry="22" fill="#e1e0ef" />
      <path d="M345 231H460v29" stroke="#8189a2" strokeWidth="22" fill="none" strokeLinejoin="round" />
      <path d="M345 231H460v29" stroke="#ced7ec" strokeWidth="14" fill="none" strokeLinejoin="round" />
      <path
        d="M460 260v41"
        stroke="#806ae7"
        strokeWidth={(12 * output) / maximum}
        strokeDasharray="10 6"
        strokeDashoffset={-t * 100}
      />
      <path d="M133 76v178a121 24 0 0 0 242 0V76" fill="#eef4fc" stroke="#a0aaca" strokeWidth="3" />
      <ellipse cx="254" cy="76" rx="121" ry="24" fill="#d8def1" stroke="#a0aaca" strokeWidth="3" />
      <path d={`M136 ${level}V254a118 21 0 0 0 236 0V${level}`} fill="url(#water)" />
      <ellipse cx="254" cy={level} rx="118" ry="21" fill="#b6a6fe" />
      <path
        d={`M206 52V${level}`}
        stroke="#907fe9"
        strokeWidth="12"
        strokeDasharray="11 5"
        strokeDashoffset={-t * 100}
      />
      <path d="M47 25H206v29" stroke="url(#pipe)" strokeWidth="24" strokeLinejoin="round" fill="none" />
      <path d="M166 94V251" stroke="white" opacity=".6" strokeWidth="11" strokeLinecap="round" />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M349 ${91 + i * 19}h${i % 2 ? 10 : 18}`} stroke="#555378" strokeWidth="2" />
      ))}
      <path d={`M313 ${level}h78`} stroke="#565083" strokeDasharray="4 4" strokeWidth="2" />
      <text x="428" y={level - 12} fill="#604bcb">
        y(t)
      </text>
      <text x="428" y={level + 14}>
        {output.toFixed(2)}
      </text>
    </svg>
  )
}
