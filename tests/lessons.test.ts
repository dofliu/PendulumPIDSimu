import assert from 'node:assert/strict'
import test from 'node:test'
import katex from 'katex'
import { derivations } from '../src/derivations.ts'
import { applications, defaults, labs, simulate, type LabId, type Params } from '../src/engine.ts'
import { levels } from '../src/lessons.ts'

// Each reference tuning is a set of changes from the lab's starting values.
// These examples belong to the test suite, never to the browser bundle.
const tunings: Record<string, Params> = {
  'dynamics-1': { k: 4 },
  'dynamics-2': { k: 4, c: 4 },
  'motor-1': { voltage: 9 },
  'motor-2': { resistance: 1, inertia: 0.05 },
  'rocket-1': { excess: 1.5 },
  'rocket-2': { drag: 2, excess: 2 },
  'blocks-1': { gain: 4 },
  'blocks-2': { h: 0.5, tau: 1 },
  'cruise-1': { speed: 20, gain: 4 },
  'cruise-2': { mass: 3, speed: 20, gain: 9 },
  'servo-1': { h: 1.5 },
  'servo-2': { gain: 25, damping: 10 },
  'transfer-1': { z: 1 },
  'transfer-2': { z: 0.5 },
  'gears-1': { angle: 120, ratio: 4 },
  'gears-2': { stiffness: 25, damping: 5 },
  'pump-1': { gain: 2, voltage: 3, tau: 0.4, lag: 0.2 },
  'pump-2': { tau: 0.5, lag: 0.5 },
  'first-1': { tau: 2 },
  'first-2': { tau: 0.8, gain: 2 },
  'fan-1': { duty: 75 },
  'fan-2': { duty: 80, rated: 3000, tau: 0.5 },
  'oven-1': { power: 300 },
  'oven-2': { capacity: 5 },
  'second-1': { zeta: 0.6 },
  'second-2': { zeta: 0.7, wn: 6 },
  'pendulum-1': { kd: 7.2 },
  'pendulum-2': { length: 0.5, kp: 45, kd: 10.1 },
  'drone-1': { mass: 2, kp: 18, kd: 8.4 },
  'drone-2': { mass: 1.5, kp: 24, kd: 12 },
  'frequency-1': { omega: 4 },
  'frequency-2': { omega: 3.8, zeta: 0.2 },
  'suspension-1': { omega: 11.3 },
  'suspension-2': { omega: 20, stiffness: 8, damping: 0.5 },
  'antenna-1': { tau: 0.1, omega: 2 },
  'antenna-2': { gain: 5, tau: 0.1, omega: 7.1 },
  'pid-1': { kp: 9, ki: 0, kd: 0 },
  'pid-2': { kp: 4, ki: 2, kd: 2 },
  'carpid-1': { speed: 20, kp: 4.5, ki: 0, kd: 1.5 },
  'carpid-2': { kp: 2, ki: 1, kd: 0 },
  'dronepid-1': { kp: 9, kd: 5, ki: 0 },
  'dronepid-2': { height: 1, kp: 12, kd: 6, ki: 0.5 },
}

test('every lab has two distinct levels and each question has three unique answers', () => {
  const order = Object.entries(applications).flatMap(([chapter, applied]) => [chapter, ...applied])
  const expected = order.flatMap((id) => [id + '-1', id + '-2'])
  assert.deepEqual([...order].sort(), Object.keys(labs).sort())
  assert.deepEqual(
    levels.map((level) => level.id),
    expected,
  )
  assert.deepEqual(Object.keys(tunings).sort(), expected.sort())
  assert.equal(new Set(levels.map((level) => level.title)).size, levels.length)
  assert.equal(new Set(levels.map((level) => level.question)).size, levels.length)
  for (const level of levels) {
    assert.ok(level.id.startsWith(level.lab + '-'))
    assert.equal(level.choices.length, 3)
    assert.equal(new Set(level.choices).size, 3)
    assert.ok(level.choices[level.correct])
    assert.ok(level.title && level.question && level.explanation && level.goal && level.hint)
  }
})

test('each experiment explains at least two valid formulae', () => {
  for (const id of Object.keys(labs) as LabId[]) {
    assert.ok(derivations[id].length >= 2, id)
    for (const { formula, note } of derivations[id]) {
      assert.ok(note && formula)
      katex.renderToString(formula, { throwOnError: true, strict: 'error' })
    }
  }
})

for (const level of levels) {
  test(level.id + ' requires tuning and can be solved with the available controls', () => {
    const initial = defaults(level.lab)
    assert.equal(level.check(initial, simulate(level.lab, initial)), false, 'default already passes')

    const params = { ...initial, ...tunings[level.id] }
    for (const [key, value] of Object.entries(params)) {
      const param = labs[level.lab].params.find((item) => item.key === key)
      assert.ok(param, 'missing control: ' + key)
      assert.ok(value >= param.min && value <= param.max, 'out of range: ' + key)
      const steps = (value - param.min) / param.step
      assert.ok(Math.abs(steps - Math.round(steps)) < 1e-7, 'off slider step: ' + key)
    }
    const result = simulate(level.lab, params)
    assert.ok(level.check(params, result), JSON.stringify(result.metrics))
  })
}

test('a missing performance measurement cannot be graded as zero', () => {
  for (const [id, key] of [
    ['frequency-2', 'resonance'],
    ['second-2', 'settling'],
    ['pid-2', 'settling'],
  ]) {
    const level = levels.find((item) => item.id === id)!
    const params = { ...defaults(level.lab), ...tunings[id] }
    const result = simulate(level.lab, params)
    result.metrics.find((item) => item.key === key)!.value = null
    assert.equal(level.check(params, result), false)
  }
})
