import { labs, simulate } from '../src/engine.ts'
import { levels } from '../src/lessons.ts'
import { LabError } from './validation.mjs'

export function findLevel(id) {
  const level = levels.find((item) => item.id === id)
  if (!level) throw new LabError(400, '找不到此關卡。')
  return level
}

export function labValues(lab, params) {
  if (typeof lab !== 'string' || !Object.hasOwn(labs, lab)) {
    throw new LabError(400, '找不到此實驗。')
  }
  const controls = labs[lab].params
  if (
    !params ||
    typeof params !== 'object' ||
    Array.isArray(params) ||
    Object.keys(params).length !== controls.length
  ) {
    throw new LabError(400, '請提交此實驗的所有參數。')
  }
  const values = {}
  for (const { key, min, max, step, label } of controls) {
    const input = params[key]
    if (!Number.isFinite(input) || input < min || input > max) {
      throw new LabError(400, label + '超出允許範圍。')
    }
    const n = (input - min) / step
    if (Math.abs(n - Math.round(n)) > 1e-7) {
      throw new LabError(400, label + '不符合調整刻度。')
    }
    // Reconstruct the slider value to avoid rounding noise at critical damping.
    values[key] = Number((min + Math.round(n) * step).toFixed(8))
  }
  return values
}

export function grade(level, params, answer) {
  if (!Number.isInteger(answer) || answer < 0 || answer >= level.choices.length) {
    throw new LabError(400, '請選擇有效的答案。')
  }
  const values = labValues(level.lab, params)
  const tuned = level.check(values, simulate(level.lab, values))
  return (tuned ? 50 : 0) + (answer === level.correct ? 50 : 0)
}
