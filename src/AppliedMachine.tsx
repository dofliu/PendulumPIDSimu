import { memo, useMemo } from 'react'
import type { LabId, Params, Simulation } from './engine'
import { labs } from './engine'

type Props = { id: LabId; p: Params; sim: Simulation; index: number }
const deg = 180 / Math.PI
const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(value, high))
const repeat = (count: number) => Array.from({ length: count }, (_, n) => n)
const violet = '#6742d9'
const teal = '#009c91'
const navy = '#30324d'
const metal = 'url(#aml-metal)'
const rod = 'url(#aml-rod)'
const chrome = 'url(#aml-chrome)'
const casing = 'url(#aml-casing)'
const side = 'url(#aml-side)'
const enamel = 'url(#aml-enamel)'
const aqua = 'url(#aml-aqua)'
const glass = 'url(#aml-glass)'
const tire = 'url(#aml-tire)'
const shadow = 'url(#aml-shadow)'

const colors = {
  metal: ['#fff', '#eceffd', '#d3d7ed', '#b0b6d3'],
  rod: ['#727892', '#d6dbea', '#fff', '#b5bcd2', '#606780', '#4a4f67', '#acb3c9'],
  chrome: ['#747b96', '#e3e7f6', '#fff', '#d2d7ea', '#a1a9c0', '#68718e', '#c7cde3'],
  casing: ['#b29bff', '#967af8', '#7b5be8', '#5a38c3', '#412398'],
  side: ['#8071da', '#5842bc', '#36227d'],
  enamel: ['#e0e4f5', '#fff', '#fff', '#edf0fa', '#c8cee4', '#9da5c3'],
  aqua: ['#80f4df', '#3dd7c6', '#10b6a7', '#078f88', '#036665'],
  glass: ['#697ba5', '#435379', '#242c4f', '#171936'],
  tire: ['#555874', '#282c46', '#151626'],
  brass: ['#fff7b0', '#ffce5c', '#f69538', '#bf5528'],
  water: ['#affaf2', '#43e6da', '#02bfbf', '#09829c'],
}

const Materials = memo(function Materials() {
  return (
    <defs>
      {Object.entries(colors).map(([id, stops]) => {
        const horizontal = id === 'chrome' || id === 'enamel'
        return (
          <linearGradient key={id} id={'aml-' + id} x2={horizontal ? 1 : 0} y2={horizontal ? 0 : 1}>
            {stops.map((color, i) => <stop key={i} offset={i / (stops.length - 1)} stopColor={color} />)}
          </linearGradient>
        )
      })}
      <radialGradient id="aml-shadow">
        <stop stopColor="#29294f" stopOpacity=".45" />
        <stop offset=".68" stopColor="#3b3966" stopOpacity=".22" />
        <stop offset="1" stopColor="#3b3966" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="aml-heat" cy=".85" r=".85">
        <stop stopColor="#fff69a" />
        <stop offset=".48" stopColor="#ff9544" />
        <stop offset="1" stopColor="#ee4624" stopOpacity=".1" />
      </radialGradient>
      <g id="aml-bolt">
        <circle r="5.5" cy=".8" fill="#fff" />
        <circle r="5.4" fill="#575f7d" />
        <circle r="4.5" fill={rod} />
        <path d="M-2.2 1.8L2.2-1.8" stroke="#52556e" strokeWidth="1.6" />
      </g>
    </defs>
  )
})

function Bed({ x = 48, y = 251, width = 390 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={width / 2 + 12} cy="18" rx={width / 2 + 30} ry="27" fill={shadow} />
      <path d={`M18 14h40v11H18ZM${width - 58} 14h40v11h-40Z`} fill={navy} />
      <path d={`M0 0l31-22h${width}L${width} 0Z`} fill="#dfe4f4" stroke="#acb3cd" />
      <path d={`M${width} 0l31-22v17l-31 22Z`} fill="#8c94b1" />
      <rect width={width} height="17" fill={metal} rx="2" stroke="#a5abc2" />
      <path d={`M2 2H${width - 2}l30-22`} stroke="white" strokeWidth="2" fill="none" />
      <path d={`M2 13H${width - 2}`} stroke="#969db8" />
      <use href="#aml-bolt" x="14" y="8" />
      <use href="#aml-bolt" x={width - 14} y="8" />
    </g>
  )
}

function Meter({ x, y, text, level, width = 132 }: {
  x: number; y: number; text: string; level: number; width?: number
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={width} y="3" height="48" rx="9" fill="#a4a9c4" />
      <rect width={width} height="48" rx="9" fill={glass} stroke="#232444" strokeWidth="2" />
      <text x={width / 2} y="25" fill="#ebfffc" fontSize="19" textAnchor="middle" fontWeight="600">
        {text}
      </text>
      <rect x="11" y="34" width={width - 22} height="5" rx="2" fill="#111731" />
      <rect x="11" y="34" width={(width - 22) * clamp(level)} height="5" rx="2" fill="#4aead8" />
    </g>
  )
}

function Ring({ radius, n = 36, start = 0, range = 360 }: {
  radius: number; n?: number; start?: number; range?: number
}) {
  return (
    <g stroke="#656b89" strokeWidth="2" opacity=".9">
      {repeat(n + (range < 360 ? 1 : 0)).map(i => (
        <path key={i} d={`M0-${radius}v${i % 3 ? 5 : 11}`} transform={`rotate(${start + i * range / n})`} />
      ))}
    </g>
  )
}

function Hub({ r = 25 }: { r?: number }) {
  return (
    <g transform={`scale(${r / 25})`}>
      <circle r="25" fill={metal} stroke="#515876" strokeWidth="2" />
      <circle r="19" fill={tire} />
      <circle r="14" fill={rod} stroke="#5c6284" />
      <path d="M-8 0l4-7h8l4 7-4 7h-8Z" fill="#545875" />
      <circle r="4.5" fill={metal} />
    </g>
  )
}

function Motor({ angle, output, p }: { angle: number; output: number; p: Params }) {
  return (
    <>
      <Bed x={38} width={410} y={258} />
      <ellipse cx="250" cy="242" rx="213" ry="21" fill={shadow} />
      <path d="M130 197l-14 35H93v12h222v-12h-25l-9-35Z" fill={metal} stroke="#737b9a" strokeWidth="2" />
      <path d="M106 236h199M130 231l12-28h121l8 28" fill="none" stroke="#8b92ad" strokeWidth="5" />
      {/* Wound leads and connector block */}
      <path d="M165 91C163 18 38 6 38 107v66q0 15 30 15" fill="none" stroke={navy} strokeWidth="8" />
      <path d="M137 91C126 40 55 53 55 108v24q0 15 19 15" fill="none" stroke="#eb6966" strokeWidth="8" />
      <rect x="114" y="58" width="80" height="44" rx="8" fill={glass} stroke="#484766" />
      <text x="154" y="80" textAnchor="middle" fill="white" fontSize="18">{p.voltage} V</text>
      <rect x="66" y="87" width="149" height="119" rx="29" fill={rod} stroke="#575b79" />
      <rect x="106" y="83" width="158" height="128" fill={casing} stroke="#5746b7" />
      <path d="M100 84h162v10H100Z" fill="#b6a2ff" />
      {repeat(7).map(i => (
        <rect key={i} x="103" y={94 + i * 16} width="132" height="7" rx="3" fill={side} stroke="#b49cff" />
      ))}
      {[83, 228].map(x => (
        <g key={x}>
          <rect x={x} y="78" width="20" height="138" rx="5" fill={rod} stroke="#777998" />
          <use href="#aml-bolt" x={x + 10} y="99" />
          <use href="#aml-bolt" x={x + 10} y="193" />
        </g>
      ))}
      <ellipse cx="259" cy="147" rx="38" ry="65" fill={metal} stroke="#797f9a" strokeWidth="2" />
      <ellipse cx="260" cy="147" rx="26" ry="48" fill={tire} />
      <path d="M260 122H323V172H260Q240 147 260 122" fill={rod} stroke="#57596f" />
      <rect x="280" y="135" width="94" height="24" fill={rod} />
      <g transform="translate(395 147) scale(.84 1)">
        <circle cx="-17" r="78" fill={tire} />
        <rect x="-19" y="-78" width="19" height="156" fill={rod} />
        <circle r="78" fill={metal} stroke="#5f6483" strokeWidth="2" />
        <circle r="68" fill={glass} stroke="#6f7597" strokeWidth="3" />
        <g transform={`rotate(${angle})`}>
          {repeat(6).map(i => <circle key={i} transform={`rotate(${i * 60})`} cy="-47" r="13" fill="#18192f" stroke="#7e83a7" strokeWidth="2" />)}
          <rect x="-6" y="-76" width="12" height="36" fill="#67f3dc" rx="3" />
        </g>
        <Hub />
      </g>
      <path d="M342 75a85 85 0 0 1 104-4" stroke={violet} strokeWidth="3" fill="none" />
      <path fill={violet} d="M449 73l-16-2 9-11Z" />
      <Meter x={100} y={121} text={output.toFixed(1) + ' rad/s'} level={output / 24} />
    </>
  )
}

function Servo({ output, target }: { output: number; target: number }) {
  return (
    <>
      <Bed x={72} y={262} width={338} />
      <path d="M98 239V127q0-14 14-14h280q16 0 16 16v110l-13 11H85Z" fill={side} />
      <rect x="83" y="120" width="310" height="130" rx="12" fill={casing} stroke="#5c41c4" strokeWidth="2" />
      {[108, 368].map(x => <g key={x}>
        <use href="#aml-bolt" x={x} y="144" />
        <use href="#aml-bolt" x={x} y="227" />
        {repeat(4).map(i => <rect key={i} x={x - 12} y={162 + i * 12} width="24" height="6" rx="3" fill="#452786" />)}
      </g>)}
      <g transform="translate(238 137)">
        <circle r="115" cx="5" cy="6" fill={rod} stroke="#9095b1" />
        <circle r="114" fill={metal} stroke="#9a9fb9" />
        <circle r="92" fill="#f7f9ff" stroke="#bbc0d7" strokeWidth="2" />
        <Ring radius={108} n={72} />
        <path d="M0-63A63 63 0 0 1 63 0" stroke="#c9beff" strokeWidth="12" fill="none" />
        <path d="M0-87V-46" stroke={teal} strokeWidth="3" strokeDasharray="5 4" transform={`rotate(${target})`} />
        <path d="M0-124l9 11H-9Z" fill={teal} transform={`rotate(${target})`} />
        <g transform={`rotate(${output})`}>
          <path d="M-21 21l10-99q11-19 22 0l10 99Q0 47-21 21" fill={shadow} transform="translate(4 7)" />
          <path d="M-20 22l10-103q10-18 20 0l10 103Q0 44-20 22" fill={casing} stroke="#5032ae" strokeWidth="2" />
          <circle cy="-77" r="5" fill="white" />
          <path d="M0-62v34" stroke="#e0d6ff" strokeWidth="5" strokeLinecap="round" />
        </g>
        <Hub r={24} />
      </g>
      <path d="M238 18v18" stroke={navy} strokeWidth="3" strokeLinecap="round" />

      <Meter x={354} y={44} width={114} text={output.toFixed(1) + '°'} level={output / 180} />
    </>
  )
}

// Trapezoidal teeth flank each pitch circle. Both gears have the same pitch.
function Gear({ x, y, r, angle, teeth, driven }: {
  x: number; y: number; r: number; angle: number; teeth: number; driven: boolean
}) {
  const depth = r / teeth * 1.85
  const tooth = useMemo(() => repeat(teeth).map(i => [0, .18, .3, .7, .82].map((fraction, j) => {
    const phase = (i + fraction - .5) * 2 * Math.PI / teeth
    const radius = r + (j === 2 || j === 3 ? depth : -depth)
    return `${(radius * Math.cos(phase)).toFixed(2)} ${(radius * Math.sin(phase)).toFixed(2)}`
  }).join(' ')).join(' '), [r, teeth, depth])
  const hole = r * .12
  return (
    <g transform={`translate(${x} ${y})`}>
      <polygon points={tooth} transform={`translate(3 6) rotate(${angle})`} fill={driven ? '#40258a' : '#03645c'} />
      <polygon points={tooth} transform={`rotate(${angle})`} fill={driven ? casing : aqua} stroke={driven ? '#5033b1' : '#0d837f'} strokeWidth="1.5" />
      <circle r={r - depth - 2} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2" />
      <circle r={r * .74} fill={driven ? side : '#057e79'} />
      <g transform={`rotate(${angle})`}>
        {repeat(6).map(i => (
          <g key={i} transform={`rotate(${i * 60})`}>
            <circle cy={-r * .54} r={hole} fill={i || driven ? navy : '#fff'} stroke="#eee" strokeOpacity=".5" />
            <path d={`M0-${r * .32}V-${r * .73}`} transform="rotate(30)" stroke={driven ? '#8870f7' : '#39d3bf'} strokeWidth={r * .12} />
          </g>
        ))}
      </g>
      <Hub r={Math.max(10, r * .33)} />
    </g>
  )
}

function Gears({ p, output }: { p: Params; output: number }) {
  const driven = 96
  const pinion = driven / p.ratio
  const x = 235 + pinion
  const teeth = 12
  const ideal = p.angle / p.ratio
  // The meshed pair follows the input step. Only the load, on the far
  // side of the flexible coupling, exhibits the second-order response.
  return (
    <>
      <Bed x={35} y={264} width={420} />
      <path d="M52 247V135Q52 67 118 64h58l47-24q11-7 27-7h121q88 0 88 92v111l-14 11Z" fill={rod} stroke="#8c94b2" strokeWidth="2" />
      <path d="M52 247V135Q52 81 118 78h58l47-24q11-7 27-7h113q82 0 82 88v112Z" fill={metal} stroke="#aeb3cc" strokeWidth="2" />
      <path d="M63 245v-96a60 60 0 0 1 60-60h252q58 0 58 58v98Z" fill={glass} opacity=".75" />
      <path d="M57 150h96" stroke={rod} strokeWidth="25" />
      <Gear x={139} y={147} r={pinion} angle={-p.angle} teeth={teeth} driven={false} />
      <Gear x={x} y={147} r={driven} angle={ideal + 180 / (teeth * p.ratio)} teeth={Math.round(teeth * p.ratio)} driven />
      <text x="110" y="53" fontSize="20" fontWeight="600" fill={teal} textAnchor="middle">1 ∶ {p.ratio}</text>
      <g transform={`translate(${x} 147)`}>
        <circle r="56" fill="#41377f" fillOpacity=".8" stroke="#ded1ff" strokeWidth="2" />
        <path d="M0-87V-59" stroke="#6affeb" strokeWidth="6" strokeLinecap="round" transform={`rotate(${ideal})`} />
        <g transform={`rotate(${output})`}>
          <path d="M-8-24L0-56 8-24Z" fill="white" />
          <path d="M0 31v15M-46 0h15M31 0h15" stroke="#bfbafa" strokeWidth="5" strokeLinecap="round"/>
        </g>
      </g>
      <Meter x={340} y={20} text={output.toFixed(1) + '°'} level={output / 180} width={105} />
    </>
  )
}

function Fan({ angle, output, p }: { angle: number; output: number; p: Params }) {
  return (
    <>
      <Bed x={65} width={352} y={265} />
      <path d="M154 247l34-83h56l30 83Z" fill={chrome} stroke="#757a99" strokeWidth="2" />
      <path d="M244 247h170l-11-52H270Z" fill={side} stroke="#5542c4" strokeWidth="2" />
      <g transform="translate(206 137)">
        <circle cx="17" cy="-7" r="117" fill={rod} stroke="#787f9a" />
        <circle r="117" fill={metal} stroke="#707893" strokeWidth="2" />
        <circle r="106" fill="#343853" stroke="#fafbff" strokeWidth="3" />
        <circle r="100" fill="none" stroke="#747c97" />
        <g transform={`rotate(${angle})`}>
          {repeat(5).map(i => (
            <g key={i} transform={`rotate(${i * 72})`}>
              <path d="M-17-7C-12-27-57-71-26-87Q6-104 41-78Q46-72 30-53Q17-39 12-9Z" fill={casing} stroke="#c5b9ff" strokeWidth="1.5" />
              <path d="M-31-81C-31-88 1-99 26-85Q-3-88-31-61Z" fill="#e9deff" opacity=".45" />
            </g>
          ))}
        </g>
        <g strokeWidth="1.7" fill="none" stroke="#e4e5fa" opacity=".65">
          {[45, 70, 95].map(r => <circle key={r} r={r} />)}
          {repeat(10).map(i => <path key={i} transform={`rotate(${i * 36})`} d="M0-106V-29" />)}
        </g>
        <circle r="29" fill={metal} stroke="#5b6086" />
        <circle r="21" fill={glass} />
        <path d="M-14 0h5l5-9 7 18 5-9h6" fill="none" stroke="#a0ffed" strokeWidth="3.5" strokeLinejoin="round" />
      </g>
      <Meter x={337} y={196} width={128} text={Math.round(output) + ' rpm'} level={output / p.rated} />
      <g fill="none" stroke={teal} strokeWidth="4" strokeLinecap="round" opacity={clamp(output / 1250)}>
        {[0, 1, 2].map(i => (
          <path key={i} d={`M345 ${94 + i * 25}h${i === 1 ? 106 : 80}`} strokeDasharray="24 12" strokeDashoffset={-angle / 4} />
        ))}
      </g>
    </>
  )
}

function Oven({ output, power }: { output: number; power: number }) {
  const heat = clamp(output / 90)
  return (
    <>
      <ellipse cx="268" cy="266" rx="232" ry="28" fill={shadow} />
      {[84, 344].map(x => <rect key={x} x={x} y="245" width="50" height="25" rx="8" fill={tire} />)}
      <path d="M60 59l40-32h348q12 0 12 11v182l-40 33Z" fill={side} stroke="#403390" strokeWidth="2" />
      <path d="M60 59l40-32h348q12 0 12 11l-39 29Z" fill="#b9abff" />
      <rect x="58" y="55" width="363" height="201" rx="14" fill={casing} stroke="#6749cb" strokeWidth="2" />
      <path d="M60 122V69q0-11 14-11h334l36-28" stroke="#eee8ff" strokeWidth="3" fill="none" />
      {repeat(8).map(i => <path key={i} d={`M433 ${85 + i * 12}l17-14`} stroke="#2b255f" strokeWidth="5" strokeLinecap="round" />)}
      <rect x="70" y="70" width="228" height="173" rx="12" fill={metal} />
      <rect x="82" y="82" width="204" height="150" rx="9" fill={tire} />
      <rect x="94" y="95" width="180" height="126" rx="8" fill="#47384b" />
      <rect x="94" y="95" width="180" height="126" rx="8" fill="url(#aml-heat)" opacity={.08 + .92 * heat} />
      {[109, 203].map(y => (
        <g key={y} transform={`translate(105 ${y})`}>
          <path d="M0 0h158" stroke="#ed6540" strokeWidth="9" strokeLinecap="round" />
          <path d="M0-1h158" stroke="#ffffb0" strokeWidth={clamp(power / 85, 1, 6)} strokeLinecap="round" />
        </g>
      ))}
      <path d="M98 182h173M98 136h173M98 188h173" stroke="#d5c9cd" strokeWidth="3" />
      <path d="M131 166h106l-7 14h-92Z" fill={rod} />
      <path d="M139 166q10-22 24-13 16-16 29-2 22-11 35 15Z" fill="url(#aml-brass)" />
      <path d="M97 96h72l-62 124H96ZM174 96h17l-62 124h-17Z" fill="#e8f6ff" opacity=".13" />
      <rect x="100" y="64" width="166" height="18" rx="7" fill={rod} stroke="#979db6" />
      <Meter x={309} y={76} width={101} text={(25 + output).toFixed(1) + '°C'} level={output / 200} />
      <g transform="translate(358 179)">
        <circle r="36" fill={navy} />
        <Ring radius={48} start={-120} range={240} n={24} />
        <circle r="31" fill={rod} />
        <circle r="24" fill={metal} />
        <path d="M0-10V-29" stroke={violet} strokeWidth="5" transform={`rotate(${-120 + clamp(power / 400) * 240})`} />
      </g>
      <text x="358" y="237" fill="white" fontSize="17" textAnchor="middle">{power} W</text>
    </>
  )
}

function Pump({ flow, volume, pumped }: { flow: number; volume: number; pumped: number }) {
  const pipe = 'M239 127V67Q239 48 258 48H447'
  const speed = clamp(flow / 6)
  return (
    <>
      <Bed x={67} y={260} width={353} />
      <path d="M143 202l-20 46h247l-20-46" fill={rod} />
      <rect x="221" y="118" width="200" height="111" rx="30" fill={rod} stroke="#797f9b" />
      <rect x="251" y="114" width="141" height="118" rx="2" fill={casing} />
      {repeat(6).map(i => <path key={i} d={`M280 ${128 + i * 17}h100`} stroke="#40308d" strokeWidth="7" strokeLinecap="round" />)}
      <g strokeLinejoin="round" fill="none">
        <path d={pipe} stroke="#818ba8" strokeWidth="41" />
        <path d={pipe} stroke="#d9e3f6" strokeWidth="36" />
        <path d={pipe} stroke="#49d7d2" strokeWidth="24" />
        <path d={pipe} stroke="#d2ffff" strokeWidth="9" strokeDasharray="18 12" strokeDashoffset={-volume * 30} />
        <path d="M239 88V61" stroke={rod} strokeWidth="57" />
        {[292, 423].map(x => <rect key={x} x={x} y="22" width="15" height="52" rx="3" fill={rod} stroke="#9096af" />)}
      </g>
      <g transform="translate(199 168)">
        <circle r="86" cx="10" cy="-6" fill={side} />
        <circle r="86" fill={casing} stroke="#593dc1" strokeWidth="2" />
        <circle r="72" fill={metal} stroke="#574ba3" strokeWidth="2" />
        <circle r="65" fill="url(#aml-water)" stroke="#495670" strokeWidth="3" />
        {repeat(8).map(i => <use key={i} href="#aml-bolt" y="-79" transform={`rotate(${i * 45})`} />)}
        <g transform={`rotate(${pumped * 42})`}>
          {repeat(7).map(i => (
            <path key={i} transform={`rotate(${i * 360 / 7})`} d="M-5-12Q-25-43 12-59Q-7-29 12-9Z" fill={metal} stroke="#4c6589" strokeWidth="2" />
          ))}
        </g>
        <circle r="22" fill={glass} />
        <circle r="14" fill={aqua} />
      </g>
      <rect x="27" y="151" width="170" height="34" rx="6" fill={rod} stroke="#7889a8" />
      <path d="M27 168h165" stroke="#38cac3" strokeWidth="20" />
      <path d="M27 168h165" stroke="#e3ffff" strokeWidth="6" strokeDasharray="15 15" strokeDashoffset={-volume * 30} />
      <rect x="62" y="145" width="18" height="46" rx="3" fill={rod} stroke="#8491af" />
      <path d="M447 48h35m-10-9 10 9-10 9" fill="none" stroke={teal} strokeWidth="5" opacity={.3 + speed * .7} />
      <Meter x={322} y={146} text={flow.toFixed(2) + ' L/s'} level={flow / 30} />
    </>
  )
}

function Wheel({ angle, radius = 37 }: { angle: number; radius?: number }) {
  return (
    <g transform={`scale(${radius / 37})`}>
      <circle r="37" fill={tire} stroke="#171629" strokeWidth="2" />
      <circle r="32" stroke="#67677b" fill="none" />
      <circle r="25" fill={tire} stroke={rod} strokeWidth="4" />
      <g transform={`rotate(${angle})`}>
        {repeat(5).map(i => <path key={i} d="M-4-6L-9-25H2L4-7Z" fill={metal} transform={`rotate(${72 * i})`} />)}
      </g>
      <Hub r={11} />
    </g>
  )
}

function Car({ speed, travelled, target, pid }: {
  speed: number; travelled: number; target: number; pid: boolean
}) {
  // Slow both tire rotation and lane markings by the same factor for visibility.
  const distance = travelled * 9
  const paint = pid ? aqua : casing
  return (
    <>
      <path d="M17 183Q87 84 194 141T348 123Q434 49 503 166V212H17Z" fill="#eceafa" />
      <path d="M17 203Q109 133 212 169T378 155Q448 116 503 181V213H17Z" fill="#d7d8ee" />
      <svg x="17" y="76" width="486" height="197" overflow="hidden">
        {repeat(6).map(i => (
          <g key={i} transform={`translate(${i * 104 - ((distance * .65) % 104)} 78)`}>
            <path d="M0 57V13" stroke="#838ea9" strokeWidth="6" />
            <path d="M0 22V0" stroke="#fff" strokeWidth="9" />
            <path d="M0 5V14" stroke="#ee9c4b" strokeWidth="9" />
          </g>
        ))}
        <path d="M0 126h486v66H0Z" fill="#979db7" />
        <path d="M0 132h486v55H0Z" fill="#79819f" />
        <path d="M0 145h486M0 178h486" stroke="#f9fbff" strokeWidth="5" strokeDasharray="57 35" strokeDashoffset={distance} />
        <ellipse cx="242" cy="157" rx="210" ry="21" fill={shadow} />
      </svg>
      <ellipse cx="259" cy="230" rx="216" ry="19" fill={shadow} />
      <path d="M69 166H446V211H69Z" fill="#191932" />
      {[145, 377].map(x => <g key={x} transform={`translate(${x} 195)`}><Wheel angle={distance * deg / 37} /></g>)}
      <path d="M59 165l6-41 55-6 62-36q12-8 52-8 42-1 63 12l62 42q59 6 88 29l9 23-4 21-30 7q2-57-45-58-47-1-46 59H191q0-58-46-59-46 0-46 56l-41-8-4-21Z" fill={paint} stroke={pid ? '#08716c' : '#5036b5'} strokeWidth="2" />
      <path d="M103 206v-11a42 42 0 0 1 84 0v11M335 206v-11a42 42 0 0 1 84 0v11" fill="none" stroke="#373751" strokeWidth="9" />
      <path d="M69 125l42 4 248 1q62 7 86 29l-15 1-57-19H103Z" fill="#fff" opacity=".25" />
      <path d="M84 116h48l-11 11H67Z" fill={paint} />
      <path d="M131 123l56-37q10-6 48-6 40 0 59 12l46 34Z" fill={glass} stroke="#252942" strokeWidth="3" />
      <path d="M158 120l36-32 29-5-21 38ZM267 84l19 7 38 32h-20Z" fill="#b6daff" opacity=".33" />
      <path d="M222 81l-3 42" stroke="#28294d" strokeWidth="10" />
      <path d="M214 130l-3 61h103l7-58" stroke={navy} opacity=".5" strokeWidth="1.6" fill="none" />
      <rect x="226" y="137" width="24" height="5" rx="2.5" fill={rod} />
      <path d="M304 126l9-12q21-3 20 13l-7 4Z" fill={paint} stroke={navy} />
      <path d="M60 137h38l-12 16H59Z" fill="#fa5566" stroke="#683c67" strokeWidth="2" />
      <path d="M398 144l38 6 13 17-30-4Z" fill="#ecfcff" stroke="#7881a7" />
      <path d="M425 183h30l-2 13h-24ZM58 184h33l-4 12-30-4ZM191 199h140v10H191Z" fill={tire} />
      <path d="M192 195h139" stroke="white" opacity=".53" strokeWidth="3" />
      <path d="M62 172l13 3h16M194 173h134" stroke="white" opacity=".25" strokeWidth="4" />
      {pid && <text x="262" y="177" fill="white" fontSize="22" fontStyle="italic" fontWeight="800" textAnchor="middle">PID</text>}
      <Meter x={354} y={30} width={132} text={speed.toFixed(1) + ' m/s'} level={speed / target} />
      <path d="M65 55h91m-11-8 11 8-11 8" fill="none" stroke={teal} strokeWidth="3" strokeLinecap="round" />
      <text x="111" y="42" fontSize="18" textAnchor="middle" fill={teal}>{target} m/s</text>
    </>
  )
}

function Cloud({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-38 3a18 18 0 0 1 8-35 28 28 0 0 1 53-3 20 20 0 0 1 14 38Z" fill={metal} opacity=".65" stroke="#d8def0" />
    </g>
  )
}

function Rocket({ speed, distance, t, p }: { speed: number; distance: number; t: number; p: Params }) {
  const y = 157 - 28 * Math.tanh(distance / 8)
  const plume = .7 + clamp(p.excess / 4) * .3 + .07 * Math.cos(t * 42)
  return (
    <>
      <svg width="520" height="282" overflow="hidden">
        {[0, 1, 2, 3].map((i) =>
          <Cloud key={i} x={i < 2 ? 80 + i * 22 : 430 - (i - 2) * 25}
            y={(i * 157 + 85 + distance * (i % 2 ? 14 : 7)) % 350 - 15} size={i % 2 ? 1 : .65} />)}
        <path d="M161 0V304M317 0V304" stroke="#dedaf3" strokeDasharray="24 20" strokeWidth="2.5" strokeDashoffset={distance * 14} />
      </svg>
      <g transform={`translate(237 ${y})`}>
        <g transform={`translate(0 72) scale(1 ${plume})`}>
          <path d="M-16 0C-27 21-8 44 0 58 5 42 26 22 16 0Z" fill="url(#aml-brass)" />
          <path d="M-10 0Q-12 19 0 34 10 15 9 0Z" fill="#fff9d6" />
        </g>
        <path d="M-15 41h30l10 37h-50Z" fill={chrome} stroke="#636984" />
        <rect x="-25" y="68" width="50" height="10" fill={rod} rx="3" />
        {[-1, 1].map(sign => (
          <g key={sign} transform={`scale(${sign} 1)`}>
            <path d="M27-7Q69 16 68 72L28 57Z" fill={casing} stroke="#5235b6" strokeWidth="2" />
            <path d="M30 0Q60 16 62 56L53 40Z" fill="#c3b5ff" />
          </g>
        ))}
        <path d="M0-113C-47-72-44 11-30 52Q0 67 30 52C44 11 47-72 0-113Z" fill={enamel} stroke="#8e94ac" strokeWidth="2" />
        <path d="M0-113Q-24-92-32-59Q0-47 32-59Q23-93 0-113Z" fill={casing} stroke="#5b46b2" />
        <path d="M-35 25Q0 38 35 25L31 50Q0 64-31 50Z" fill={side} />
        <path d="M-5 13Q0-1 5 13L4 70H-4Z" fill={casing} />
        <circle cy="-19" r="26" fill={rod} stroke="#7c83a0" />
        <circle cy="-19" r="21" fill={glass} />
        <path d="M-14-18q3-14 15-15" stroke="#9aebfc" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M-89 40V-31m-9 11 9-11 9 11" stroke={teal} strokeWidth="4" fill="none" />
        <text x="-101" y="12" textAnchor="end" fill={teal} fontSize="19">ΔF</text>
        {speed > 0 && <path d={`M103 28v-${12 + 98 * Math.tanh(speed / 3)}l-8 11m8-11 8 11`} fill="none" stroke={violet} strokeWidth="4" />}
      </g>
      <Meter x={354} y={49} text={speed.toFixed(2) + ' m/s'} level={speed / 24} />
    </>
  )
}

function Rotor({ x, y, phase, back = false }: { x: number; y: number; phase: number; back?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${back ? .78 : 1})`}>
      <rect x="-13" y="3" width="26" height="29" rx="4" fill={chrome} stroke="#4c5271" />
      <rect x="-15" y="7" width="30" height="14" rx="3" fill={tire} />
      <path d="M-11 24h22" stroke="#40e6d2" strokeWidth="3" />
      <g transform="scale(1 .21)">
        <circle r="67" fill="#b6b5eb" opacity=".36" stroke="#aba7da" strokeWidth="2" />
        <g transform={`rotate(${phase})`}>
          <path d="M0-5Q57-15 66-3V9L8 5H0Q-56 16-66 3V-9Z" fill={navy} />
          <path d="M55-8v15M-55-8v15" stroke="#52ead9" strokeWidth="6" />
        </g>
      </g>
      <ellipse rx="9" ry="5" fill={metal} stroke="#727998" />
    </g>
  )
}

function Drone({ height, target, maximum, t, velocity, pid }: {
  height: number; target: number; maximum: number; t: number; velocity: number; pid: boolean
}) {
  const scale = 142 / Math.max(1.32 * target, maximum)
  const y = 210 - height * scale
  const goalY = 210 - target * scale
  const phase = t * 665 + velocity * 8
  return (
    <>
      <ellipse cx="235" cy="270" rx={135 + height * 9} ry="16" fill={shadow} opacity={clamp(y / 210, .3, .95)} />
      <path d={`M22 ${goalY}H454`} stroke={teal} strokeWidth="2" strokeDasharray="7 5" />
      <path d="M453 49v161h-19" fill="none" stroke="#a4a9c6" strokeWidth="2" />
      {repeat(9).map(i => <path key={i} d={`M453 ${210 - i * 20}h${i % 2 ? 7 : 13}`} stroke="#959db8" strokeWidth="2" />)}
      <path d={`M448 ${y}l-12-7v14Z`} fill={violet} />
      <text x="501" y={goalY - 10} fontSize="17" fill={teal} textAnchor="end">{target} m</text>
      <text x="483" y="216" textAnchor="middle" fontSize="17" fill="#707792">0</text>
      <g transform={`translate(232 ${y})`}>
        {[1, -1].map(s => (
          <g key={s}>
            <path d={`M${s * 18} 12L${s * 89} -20M${s * 30} 12L${s * 130} 5`} stroke={navy} strokeWidth="14" strokeLinecap="round" />
            <path d={`M${s * 18} 8L${s * 89} -24M${s * 30} 8L${s * 130} 1`} stroke="#989eba" strokeWidth="4" strokeLinecap="round" />
            <Rotor x={s * 89} y={-40} phase={phase * s} back />
            <Rotor x={s * 130} y={-22} phase={-phase * s} />
            <path d={`M${s * 42} 15l${s * 14} 32h${s * 22}`} stroke={navy} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d={`M${s * 120} 16l${s * 8} 43M${s * 139} 16l${s * 8} 43`} stroke="#88c9cd" strokeDasharray="9 10" strokeDashoffset={-t * 120} strokeWidth="2" opacity=".66" />
          </g>
        ))}
        <path d="M-66 0Q-62-18-24-19H24Q62-18 66 0L53 21Q0 44-53 21Z" fill={pid ? aqua : casing} stroke={pid ? '#08786c' : '#5534b7'} strokeWidth="2" />
        <path d="M-59-3Q-34-25 34-14L59-3Q0-10-59-3" fill="white" opacity=".52" />
        <rect x="-34" y="1" width="68" height="25" rx="10" fill={tire} />
        <circle cy="14" r="12" fill={rod} />
        <circle cy="14" r="8" fill={glass} />
        <circle cx="-3" cy="11" r="3" fill="#bbffff" />
        {[-47, 47].map(x => <rect key={x} x={x - 6} y="7" width="12" height="5" rx="2" fill="white" />)}
      </g>
    </>
  )
}

function Pendulum({ p, output }: { p: Params; output: number }) {
  const length = 148 + (p.length - .5) * 18
  const zoom = 5
  return (
    <>
      <Bed x={63} y={261} width={367} />
      <path d="M125 239h235l13 12H113Z" fill={tire} />
      <path d="M139 232V165q0-9 9-9h140l17 18v56Z" fill={metal} stroke="#858ead" />
      <rect x="128" y="171" width="169" height="70" fill={casing} rx="10" stroke="#49379f" />
      <path d="M133 181h156" stroke="#c4b4ff" strokeWidth="2" />
      {repeat(6).map(i => <rect key={i} x={140 + i * 9} y="191" width="5" height="32" rx="2" fill="#39276f" />)}
      <path d="M297 191h30q11 0 11 12v38" stroke={navy} strokeWidth="8" fill="none" />
      <g transform="translate(237 211)">
        <path d="M0 0V-192" stroke="#8589a5" strokeDasharray="5 5" strokeWidth="2" />
        <path d="M0-127A127 127 0 0 1 96-83" stroke="#d5d8e9" strokeWidth="10" fill="none" />
        <Ring radius={132} start={0} range={50} n={10} />
        <path transform={`rotate(${p.angle * zoom})`} d="M0-9V-193" stroke={teal} strokeWidth="3.5" strokeDasharray="6 5" />
        <g transform={`rotate(${output * zoom})`}>
          <rect x="-9" y={-length} width="18" height={length} rx="3" fill={chrome} stroke="#666d89" strokeWidth="1.5" />
          <path d={`M2-${length - 23}V-44`} stroke={violet} strokeWidth="4" />
          <g transform={`translate(0 ${-length})`}>
            <circle r="23" cx="4" cy="-3" fill={side} />
            <circle r="23" fill={casing} stroke="#5033b8" />
            <path d="M-17-8Q-12-19 1-18" stroke="#e5dfff" strokeWidth="4" fill="none" strokeLinecap="round" />
            <use href="#aml-bolt" />
          </g>
        </g>
        <Hub r={35} />
      </g>
      <Meter x={59} y={58} width={107} text={output.toFixed(2) + '°'} level={output / 10} />
      <text x="112" y="136" fontSize="17" fill="#64688a" textAnchor="middle">角度 × {zoom}</text>
    </>
  )
}

function Antenna({ input, output }: { input: number; output: number }) {
  const zoom = 7
  return (
    <>
      <Bed x={97} y={260} width={282} />
      <path d="M161 248l47-86h80l55 86Z" fill={chrome} stroke="#727e9f" strokeWidth="2" />
      <path d="M185 234l28-48h39l-15 48Z" fill="#8086a7" />
      <rect x="141" y="233" width="211" height="17" rx="5" fill={rod} />
      <g transform="translate(249 187)">
        <g transform={`rotate(${input * zoom})`}>
          <path d="M0 0V-172" stroke={teal} strokeWidth="3" strokeDasharray="6 5" />
          <path d="M0-175l-8 14H8Z" fill={teal} />
        </g>
        <g transform={`rotate(${output * zoom})`}>
          <path d="M-13-108L-26-173H26L13-108Z" fill="#7451dc" opacity=".13" />
          <path d="M0-102V-169" stroke={violet} strokeWidth="3" />
          <path d="M-14-125Q0-140 14-125M-23-137Q0-158 23-137" stroke={violet} strokeWidth="4" fill="none" strokeLinecap="round" />
          <rect x="-24" y="-46" width="48" height="57" fill={rod} />
          <path d="M-115-84Q-99-19 0-16Q99-19 115-84Z" fill={casing} stroke="#5438ad" strokeWidth="2" />
          {[-1, 1].map(s => <path key={s} d={`M${s * 71}-81Q${s * 58}-30 0-18`} stroke="#492e97" strokeWidth="2" fill="none" opacity=".62" />)}
          <ellipse cy="-84" rx="115" ry="22" fill={metal} stroke="#796ba7" strokeWidth="2" />
          <ellipse cy="-84" rx="99" ry="15" fill="#bbc2dd" stroke="#fff" strokeWidth="2" />
          <path d="M-75-82L0-111 75-82M0-111V-67" stroke="#626a87" strokeWidth="5" fill="none" strokeLinejoin="round" />
          <rect x="-13" y="-118" width="26" height="18" rx="5" fill={glass} stroke="#33375b" />
          <ellipse cy="-118" rx="13" ry="4" fill={aqua} />
        </g>
        <Hub r={34} />
      </g>
      <Meter x={365} y={192} width={110} text={output.toFixed(2) + '°'} level={(output + 6) / 12} />
      <text x="97" y="223" fill={navy} fontSize="17" textAnchor="middle">角度 × {zoom}</text>
    </>
  )
}

function Suspension({ input, output, amplitude, phase }: {
  input: number; output: number; amplitude: number; phase: number
}) {
  // Road and chassis use the same spatial scale, even at resonance.
  const unit = Math.min(15, 38 / Math.max(1, amplitude))
  const upper = 92 - output * unit
  const axle = 207 - input * unit
  const gap = axle - upper - 37
  const pitch = gap / 5
  const path = repeat(93).map(i => {
    const x = i * 5 + 25
    return `${x} ${253 - unit * Math.sin(phase + (x - 255) / 52)}`
  }).join(' ')
  return (
    <>
      <path d={`M${path}V285H25Z`} fill={metal} />
      <path d={`M${path}`} fill="none" stroke="#747b94" strokeWidth="5" />
      <path d={`M${path}`} fill="none" stroke="#a5abc1" strokeWidth="3" strokeDasharray="17 9" transform="translate(0 8)" strokeDashoffset={phase * 52} />
      <g transform={`translate(0 ${upper})`}>
        <path d="M111 9V-31l190-6q46-3 86 18l10 19v14H111Z" fill={casing} stroke="#593eb7" strokeWidth="2" />
        <path d="M111-28l19-13 183-5q48 0 74 27l-59-11Z" fill="#c0b3ff" />
        <path d="M353-27l29 6 12 14h-24Z" fill="#f8ffff" />
        <path d="M114 2h238l4 9H114Z" fill={side} />
        <rect x="139" y="10" width="218" height="12" rx="4" fill={rod} stroke="#8b93af" />
        <text x="250" y="-5" fill="white" fontSize="20" textAnchor="middle" fontStyle="italic">m</text>
        <g transform="translate(185 23)">
          {repeat(5).map(i => (
            <path key={i} d={`M-21 ${i * pitch}c-4-4 48 ${pitch / 2 - 6} 42 ${pitch / 2}`}
              stroke="#5a5a78" strokeWidth="6" strokeLinecap="round" fill="none" />
          ))}
          {repeat(5).map(i => (
            <path key={i} d={`M21 ${(i + .5) * pitch}c6 4-46 ${pitch / 2 + 5}-42 ${pitch / 2}`}
              stroke={chrome} strokeWidth="6" strokeLinecap="round" fill="none" />
          ))}
          <path d="M-27 0h54" stroke={navy} strokeWidth="7" strokeLinecap="round" />
        </g>
        <rect x="316" y="22" width="12" height={gap} fill={chrome} stroke="#68718e" />
        <path d="M397 10h44" stroke={violet} strokeWidth="2" strokeDasharray="4 3" />
        <text x="449" y="16" fontSize="22" fill={violet} fontStyle="italic">x</text>
      </g>
      <g transform={`translate(255 ${axle})`}>
        <rect x="51" y="-50" width="32" height="48" rx="4" fill={chrome} stroke="#787e96" />
        <rect x="48" y="-50" width="38" height="9" rx="3" fill={tire} />
        <rect x="-94" y="-14" width="193" height="17" rx="5" fill={rod} stroke="#575a78" />
        <Wheel angle={phase * 52 * deg / 46} radius={45} />
        <path d="M-155 46h105" stroke={teal} strokeWidth="2" strokeDasharray="4 3" />
        <text x="-170" y="44" fontSize="22" fontStyle="italic" fill={teal}>y</text>
      </g>
    </>
  )
}

// Integrating the sampled signal (rather than the animation frame clock) keeps
// shaft angle, wheel rotation and scenery identical on replay and manual seek.
function motion(points: Simulation['points']) {
  let amplitude = 0
  const integral = new Float64Array(points.length)
  for (let i = 0; i < points.length; i++) {
    const next = points[i]
    amplitude = Math.max(amplitude, Math.abs(next.output))
    if (!i) continue
    const prev = points[i - 1]
    integral[i] = integral[i - 1] + (next.output + prev.output) * (next.t - prev.t) / 2
  }
  return { integral, amplitude }
}

export function AppliedMachine({ id, p, sim, index }: Props) {
  const { amplitude, integral } = useMemo(() => motion(sim.points), [sim.points])
  const { t, input, output } = sim.points[index]
  const distance = integral[index]
  const prev = sim.points[Math.max(0, index - 1)]
  const velocity = index ? (output - prev.output) / (t - prev.t) : 0

  function scene() {
    switch (id) {
      case 'motor': return <Motor p={p} angle={distance * deg} output={output} />
      case 'rocket': return <Rocket p={p} t={t} speed={output} distance={distance} />
      case 'cruise':
      case 'carpid': return <Car speed={output} travelled={distance} target={p.speed} pid={id === 'carpid'} />
      case 'servo': return <Servo output={output} target={input} />
      case 'gears': return <Gears p={p} output={output} />
      case 'pump': {
        const pumped = p.gain * p.voltage * (t - p.tau * (1 - Math.exp(-t / p.tau)))
        return <Pump flow={output} volume={distance} pumped={pumped} />
      }
      // A 24:1 visual slowdown keeps blade motion readable at high motor speeds.
      case 'fan': return <Fan p={p} angle={distance * 6 / 24} output={output} />
      case 'oven': return <Oven output={output} power={p.power} />
      case 'pendulum': return <Pendulum p={p} output={output} />
      case 'drone':
      case 'dronepid': return <Drone height={output} maximum={amplitude} target={input} t={t} velocity={velocity} pid={id === 'dronepid'} />
      case 'suspension': return <Suspension input={input} output={output} amplitude={amplitude} phase={p.omega * t} />
      case 'antenna': return <Antenna input={input} output={output} />
      default: return null
    }
  }

  return (
    <svg className="rig" role="img" viewBox="0 0 520 316" aria-label={labs[id].title + "，與響應曲線同步的實驗模型"}>
      <g fontFamily="Inter Variable, Noto Sans CJK TC, sans-serif">
        <Materials />
        {scene()}
      </g>
    </svg>
  )
}
