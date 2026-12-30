import { memo, useEffect, useId, useRef, type ReactNode } from 'react'
import {
  X,
  Waves,
  Blocks,
  ChartSpline,
  Activity,
  SquareFunction,
  SlidersHorizontal,
  AudioWaveform,
} from 'lucide-react'
import katex from 'katex'
import { applications, labs, type LabId, type ChapterId } from './engine'

export const chapterIds = Object.keys(applications) as ChapterId[]
export const labIds = Object.keys(labs) as LabId[]
export const chapterOf = (id: LabId) => chapterIds.find((c) => id === c || applications[c].includes(id))!
export const chapterNo = (id: LabId) => String(chapterIds.indexOf(chapterOf(id)) + 1).padStart(2, '0')
export const systems = (id: ChapterId) => [id, ...applications[id]]
export const systemLabels: Record<LabId, string> = {
  dynamics: '彈簧小車',
  blocks: '負回授方塊圖',
  transfer: '極零點圖',
  first: '液位水槽',
  second: '彈簧小車',
  frequency: '彈簧振動',
  pid: '單位負回授',
  motor: '直流馬達',
  rocket: '火箭升速',
  cruise: '汽車定速',
  servo: '伺服定位',
  gears: '齒輪傳動',
  pump: '幫浦管路',
  fan: '風扇轉速',
  oven: '電熱爐',
  pendulum: '倒單擺',
  drone: '無人機',
  suspension: '汽車懸吊',
  antenna: '天線追蹤',
  carpid: '汽車定速',
  dronepid: '無人機定高',
}
export const titles: Record<LabId, string> = {
  ...(Object.fromEntries(labIds.map((id) => [id, labs[id].title])) as Record<LabId, string>),
  dynamics: '系統動態',
  blocks: '方塊圖與回授',
  transfer: '轉移函數與極零點',
  first: '一階系統時域分析',
  second: '二階系統時域分析',
  frequency: '頻域分析',
  pid: 'PID 控制器設計',
}
export const icons = {
  dynamics: Activity,
  blocks: Blocks,
  transfer: SquareFunction,
  first: ChartSpline,
  second: Waves,
  frequency: AudioWaveform,
  pid: SlidersHorizontal,
}

export const MathText = memo(function MathText({ tex, display = false }: { tex: string; display?: boolean }) {
  const html = katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore' })
  return <span dangerouslySetInnerHTML={{ __html: html }} />
})

export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      aria-labelledby={id}
      ref={dialog}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="dialog-inner">
        <div className="dialog-head">
          <h2 id={id}>{title}</h2>
          <button className="icon" aria-label="關閉" onClick={close}>
            <X />
          </button>
        </div>
        <div className="dialog-body">{children}</div>
      </div>
    </dialog>
  )
}

export type { SavedExperiment as Snapshot } from '../server/client'
export function readLocal<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function writeLocal(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value))
}
export function download(name: string, data: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + data], { type: 'text/csv;charset=utf-8;' }))
  a.download = name
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
