import { useMemo, useRef, useState, useLayoutEffect, type PointerEvent } from 'react'
import type { Simulation, Point, BodePoint, Lab } from './engine'

function useSize() {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 430, height: 260 })
  useLayoutEffect(() => {
    const box = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width && height) setSize({ width, height })
    })
    box.observe(ref.current!)
    return () => box.disconnect()
  }, [])
  return { ref, ...size }
}

function line<T>(points: T[], x: (p: T) => number, y: (p: T) => number) {
  return points.map((p, i) => (i ? 'L' : 'M') + x(p).toFixed(2) + ' ' + y(p).toFixed(2)).join('')
}

function tickRange(min: number, max: number) {
  const order = Math.pow(10, Math.floor(Math.log10((max - min) / 5)))
  const step =
    ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * order >= (max - min) / 5 - 1e-9) ?? 10) * order
  const bottom = Math.floor(min / step) * step
  const count = Math.ceil((max - bottom) / step - 1e-8)
  return Array.from({ length: count + 1 }, (_, i) => Number((bottom + i * step).toFixed(4)))
}

export function ResponseChart({
  sim,
  index,
  seek,
  lab,
}: {
  sim: Simulation
  index: number
  seek: (t: number) => void
  lab: Lab
}) {
  const { ref, width: w, height: h } = useSize()
  const [hover, setHover] = useState<number>()
  const [input, setInput] = useState(true)
  const [output, setOutput] = useState(true)
  const dual = lab.inputUnit !== lab.outputUnit
  const left = 43,
    right = w - (dual ? 37 : 17),
    top = 12,
    bottom = h - 34
  const { points } = sim
  const { ticks, path, reference, y, inputY, inputScale } = useMemo(() => {
    const all = points.flatMap((p) => (dual ? [p.output, 0] : [p.output, p.input]))
    const ticks = tickRange(Math.min(...all), Math.max(...all) * 1.018)
    const x = (p: Point) => left + ((right - left) * p.t) / 10
    const y = (v: number) => bottom - ((bottom - top) * (v - ticks[0])) / (ticks[ticks.length - 1] - ticks[0])
    const inputMax = Math.max(...points.map((pt) => pt.input)) * 1.25
    const inputScale = dual ? Array.from({ length: 5 }, (_, i) => (i * inputMax) / 4) : []
    const inputY = dual ? (v: number) => bottom - ((bottom - top) * v) / inputMax : y
    return {
      ticks,
      y,
      inputY,
      inputScale,
      path: line(points, x, (p) => y(p.output)),
      reference: line(points, x, (p) => inputY(p.input)),
    }
  }, [points, right, bottom, dual])
  const getIndex = (e: PointerEvent<SVGSVGElement>) => {
    const pos = e.clientX - e.currentTarget.getBoundingClientRect().left
    return Math.max(
      0,
      Math.min(points.length - 1, Math.round(((pos - left) / (right - left)) * (points.length - 1))),
    )
  }
  const x = (t: number) => left + ((right - left) * t) / 10
  const point = points[hover ?? index]
  const at = x(point.t)
  return (
    <div className="chart">
      <div className="legend">
        <button
          aria-pressed={output}
          onClick={() => {
            if (output) setInput(true)
            setOutput(!output)
          }}
        >
          <i />
          {lab.outputLabel}
          {lab.outputUnit ? ' (' + lab.outputUnit + ')' : ''}
        </button>
        <button
          aria-pressed={input}
          onClick={() => {
            if (input) setOutput(true)
            setInput(!input)
          }}
        >
          <i />
          {lab.inputLabel}
          {lab.inputUnit ? ' (' + lab.inputUnit + ')' : ''}
        </button>
      </div>
      <div className="plot" ref={ref}>
        <svg
          width={w}
          height={h}
          role="img"
          aria-label="系統輸入與輸出時間響應圖，點選時間同步模型"
          onPointerMove={(e) => {
            setHover(getIndex(e))
            if (e.buttons === 1) seek(getIndex(e))
          }}
          onPointerDown={(e) => {
            setHover(getIndex(e))
            seek(getIndex(e))
          }}
          onPointerLeave={() => setHover(undefined)}
          onPointerUp={(e) => {
            if (e.pointerType !== 'mouse') setHover(undefined)
          }}
        >
          <defs>
            <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#8567fa" stopOpacity=".22" />
              <stop offset="1" stopColor="#8567fa" stopOpacity=".015" />
            </linearGradient>
          </defs>
          {inputScale.map((n) => (
            <text key={n} x={right + 6} y={inputY(n) + 4} style={{ fill: '#007e76' }}>
              {Number(n.toFixed(2))}
            </text>
          ))}
          {ticks.map((n) => (
            <g key={n}>
              <path d={`M${left} ${y(n)} H${right}`} className="gridline" />
              <text x={left - 10} y={y(n) + 4} textAnchor="end">
                {n}
              </text>
            </g>
          ))}
          {Array.from({ length: 11 }, (_, i) => (
            <g key={i}>
              <path d={`M${x(i)} ${top} V${bottom}`} className="gridline" />
              {(w > 360 || i % 2 === 0) && (
                <text x={x(i)} y={bottom + 19} textAnchor="middle">
                  {i}
                </text>
              )}
            </g>
          ))}
          <path d={`M${left} ${top}V${bottom}H${right}`} className="axis" />
          {output && <path d={path + `L${right} ${y(0)}H${left}Z`} fill="url(#area)" />}
          {input && <path d={reference} className="input-line" />}
          {output && <path d={path} className="response-line" />}
          {(index > 0 || hover != null) && (
            <g>
              <path d={`M${at} ${top}V${bottom}`} stroke="#9285b8" strokeDasharray="4 4" />
              {output && (
                <circle cx={at} cy={y(point.output)} r="5" fill="#7051e3" stroke="white" strokeWidth="2" />
              )}
              {input && (
                <circle
                  cx={at}
                  cy={inputY(point.input)}
                  r="4"
                  fill="#0dafa4"
                  stroke="white"
                  strokeWidth="1.5"
                />
              )}
            </g>
          )}
        </svg>
        {hover != null && (
          <div className="plot-tip" style={{ left: at > w * 0.55 ? at - 155 : at + 10 }}>
            <b>{point.t.toFixed(2)} s</b>
            {output && (
              <span>
                輸出 {point.output.toFixed(3)} {lab.outputUnit}
              </span>
            )}
            {input && (
              <span>
                輸入 {point.input.toFixed(3)} {lab.inputUnit}
              </span>
            )}
          </div>
        )}
      </div>
      <div className="axis-title">時間 (s)</div>
    </div>
  )
}

export function BodeChart({
  sim,
  omega,
  change,
}: {
  sim: Simulation
  omega: number
  change: (v: number) => void
}) {
  const { ref, width: w, height: h } = useSize()
  const left = 43,
    right = w - 19
  const x = (v: number) => left + ((right - left) * (Math.log10(v) + 1)) / 3
  const data = sim.bode!
  const plots = ['db', 'phase'] as const
  return (
    <div className="plot bode" ref={ref}>
      <svg
        width={w}
        height={h}
        role="img"
        aria-label="波德圖，點選圖表改變輸入頻率"
        onClick={(e) => {
          const pos = e.clientX - e.currentTarget.getBoundingClientRect().left
          change(Math.max(0.1, Math.min(20, Math.round(10 ** (((pos - left) / (right - left)) * 3)) / 10)))
        }}
      >
        {plots.map((key, i) => {
          const top = 22 + (i * (h - 16)) / 2,
            bottom = ((i + 1) * (h - 16)) / 2 - 18
          const min = i ? -180 : -80,
            max = i ? 0 : 20
          const y = (n: number) => bottom - ((n - min) / (max - min)) * (bottom - top)
          return (
            <g key={key}>
              <text x={left} y={top - 9}>
                {i ? '相位 (°)' : '增益 (dB)'}
              </text>
              {(i ? [-180, -90, 0] : [-80, -40, 0, 20]).map((t) => (
                <g key={t}>
                  <text x={left - 8} y={y(t) + 4} textAnchor="end">
                    {t}
                  </text>
                  <path d={`M${left} ${y(t)}H${right}`} className="gridline" />
                </g>
              ))}
              {[0.1, 1, 10, 100].map((t) => (
                <g key={t}>
                  <path d={`M${x(t)} ${top}V${bottom}`} className="gridline" />
                  {Boolean(i) && (
                    <text x={x(t)} y={bottom + 16} textAnchor="middle">
                      {t}
                    </text>
                  )}
                </g>
              ))}
              <path
                d={line(
                  data,
                  (p: BodePoint) => x(p.omega),
                  (p) => y(p[key]),
                )}
                className={i ? 'phase-line' : 'response-line'}
              />
              <path d={`M${x(omega)} ${top}V${bottom}`} stroke="#897f9c" strokeDasharray="3 3" />
              <circle cx={x(omega)} cy={y(sim.metrics[i].value!)} r="4" fill={i ? '#0dafa4' : '#7051e3'} />
            </g>
          )
        })}
        <text x={w / 2} y={h - 1} textAnchor="middle">
          角頻率 (rad/s)
        </text>
      </svg>
    </div>
  )
}
