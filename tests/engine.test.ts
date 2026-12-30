import assert from 'node:assert/strict'
import test from 'node:test'
import { defaults, labs, normalizeParams, simulate } from '../src/engine.ts'
import type { LabId, Simulation } from '../src/engine.ts'

const near = (actual: number | null, expected: number, tolerance = 1e-9) =>
  assert.ok(
    actual != null && Math.abs(actual - expected) <= tolerance,
    `${actual} ≠ ${expected} ± ${tolerance}`,
  )

function read(sim: Simulation, key: string) {
  const metric = sim.metrics.find((item) => item.key === key)
  assert.ok(metric, key)
  return metric.value
}

test('Restored parameters stay within each experiment’s slider limits and precision', () => {
  assert.deepEqual(normalizeParams('pid', { kp: Infinity, ki: 1e-20, kd: -2 }), { kp: 4, ki: 0, kd: 0 })
  assert.deepEqual(normalizeParams('second', { zeta: 0.275, wn: 11 }), { zeta: 0.28, wn: 10, amplitude: 1 })
  for (const id of Object.keys(labs) as LabId[]) assert.deepEqual(normalizeParams(id, {}), defaults(id))
})

test('Each experiment has finite samples and metrics throughout the slider range', () => {
  for (const id of Object.keys(labs) as LabId[]) {
    const fields = labs[id].params
    const corners = Array.from({ length: 1 << fields.length }, (_, n) =>
      Object.fromEntries(fields.map((p, i) => [p.key, (n >> i) & 1 ? p.min : p.max])),
    )
    for (const p of [defaults(id), ...corners]) {
      const sim = simulate(id, p)
      assert.equal(sim.points.length, 1001)
      assert.equal(sim.points[0].t, 0)
      assert.equal(sim.points.at(-1)?.t, 10)
      assert.ok(
        sim.points.every((pt) => Number.isFinite(pt.input) && Number.isFinite(pt.output)),
        id,
      )
      assert.equal(sim.metrics.length, 4)
      assert.ok(
        sim.metrics.every((m) => m.value === null || Number.isFinite(m.value)),
        id,
      )
      assert.doesNotMatch(sim.formula + sim.analysis, /Infinity|NaN|undefined/)
      if (!sim.bode) {
        near(sim.points[0].output, 0)
        assert.ok(
          sim.metrics.every((m) => m.value === null || m.value >= 0),
          id,
        )
        assert.equal(read(sim, 'settling') === null, sim.finalValue === null)
      }
    }
  }
})

test('First-order and feedback steps use the effective gain and time constant', () => {
  const first = simulate('first', { gain: 2, amplitude: 0.5, tau: 5 })
  near(first.points[500].output, 1 - Math.exp(-1))
  near(read(first, 'rise'), 5 * Math.log(9))
  near(read(first, 'settling'), 5 * Math.log(50))
  assert.equal(read(first, 'peak'), null)
  const loop = simulate('blocks', { gain: 4, tau: 1, h: 1 })
  near(loop.finalValue, 0.8)
  near(loop.points[20].output, 0.8 * (1 - Math.exp(-1)))
  const open = simulate('blocks', { gain: 4, tau: 1, h: 0 })
  near(open.finalValue, 4)
  near(read(open, 'rise'), Math.log(9))
})

test('An exact pole-zero cancellation leaves the other pole, including repeated poles', () => {
  for (const p1 of [1, 4, 5]) {
    const sim = simulate('transfer', { gain: 2, p1, p2: 4, z: p1 })
    near(sim.points[25].output, 2 * (1 - Math.exp(-1)))
    near(read(sim, 'rise'), Math.log(9) / 4)
    near(read(sim, 'settling'), Math.log(50) / 4)
    assert.equal(read(sim, 'peak'), null)
  }
  // y(t) = 1 + (t-1) exp(-t) for the repeated pole -1 and zero -1/2
  const repeated = simulate('transfer', { p1: 1, p2: 1, z: 0.5 })
  near(read(repeated, 'peak'), 2)
  near(read(repeated, 'overshoot'), 100 / Math.exp(2))
  near(repeated.points[100].output, 1)
})

test('Underdamped second order metrics use the first peak and last 2% crossing', () => {
  const sim = simulate('second')
  const peak = Math.PI / Math.sqrt(15)
  near(read(sim, 'peak'), peak)
  near(read(sim, 'overshoot'), 100 * Math.exp(-peak))
  near(read(sim, 'rise'), 0.3149360976264911)
  near(read(sim, 'settling'), 3.529226030428672)
  const slow = simulate('second', { wn: 2, amplitude: 2 })
  near(read(slow, 'peak'), peak * 2)
  near(read(slow, 'settling'), 2 * 3.529226030428672)
  near(read(slow, 'overshoot'), 100 * Math.exp(-peak))
  near(slow.points[200].output, sim.points[100].output * 2)
})

test('No simulated settling for undamped motion, no oscillation at or above critical damping', () => {
  const undamped = simulate('second', { zeta: 0 })
  assert.equal(undamped.finalValue, null)
  assert.equal(read(undamped, 'settling'), null)
  near(read(undamped, 'overshoot'), 100)
  near(undamped.points[100].output, 1 - Math.cos(4))
  const critical = simulate('second', { zeta: 1 })
  near(critical.points[25].output, 1 - 2 * Math.exp(-1))
  near(read(critical, 'overshoot'), 0)
  assert.equal(read(critical, 'peak'), null)
  const over = simulate('second', { zeta: 2 })
  assert.ok(over.points[25].output < critical.points[25].output)
  assert.ok(over.points.every((pt, i) => !i || pt.output >= over.points[i - 1].output))
})

test('Mass-spring-damper model matches the normalized equivalent with applied force', () => {
  const mech = simulate('dynamics', { m: 2, c: 4, k: 8, force: 4 })
  const model = simulate('second', { zeta: 0.5, wn: 2, amplitude: 0.5 })
  near(mech.finalValue, 0.5)
  assert.equal(mech.points[0].input, 4)
  for (let i = 0; i < mech.points.length; i++) near(mech.points[i].output, model.points[i].output)
})

test('Bode values agree with the sinusoidal response and resonance threshold', () => {
  const sim = simulate('frequency', { zeta: 0.25, wn: 4, omega: 4 })
  near(read(sim, 'phase'), -90)
  near(read(sim, 'db'), 20 * Math.log10(2))
  near(read(sim, 'resonance'), Math.sqrt(14))
  near(sim.points[0].output, -2)
  near(sim.points[100].output, -2 * Math.cos(4))
  assert.ok(sim.bode)
  near(sim.bode[0].omega, 0.1)
  near(sim.bode[300].omega, 100)
  assert.ok(sim.bode.every((pt, i) => !i || pt.phase < sim.bode![i - 1].phase))
  const filtered = simulate('frequency', { zeta: 1, wn: 4 })
  assert.equal(read(filtered, 'resonance'), null)
  near(read(filtered, 'bandwidth'), 4 * Math.sqrt(Math.SQRT2 - 1))
})

test('Proportional-only PID agrees with a second-order model, including offset and peak', () => {
  const sim = simulate('pid', { kp: 9, ki: 0, kd: 0 })
  near(sim.finalValue, 0.9)
  near(sim.points[100].output, 0.9 * (1 - Math.exp(-1) * (Math.cos(3) + Math.sin(3) / 3)), 1e-7)
  near(read(sim, 'peak'), Math.PI / 3, 5e-5)
  near(read(sim, 'overshoot'), 100 * Math.exp(-Math.PI / 3), 0.0001)
})

test('Ideal PID pole cancellation reduces to a first-order loop with the correct initial slope', () => {
  const sim = simulate('pid', { kp: 4, ki: 2, kd: 2 })
  near(sim.finalValue, 1)
  for (const { t, output } of sim.points) near(output, 1 - Math.exp(-2 * t), 1e-8)
  near(read(sim, 'rise'), Math.log(9) / 2, 5e-5)
  near(read(sim, 'settling'), Math.log(50) / 2, 5e-5)
  assert.equal(read(sim, 'peak'), null)
  near(read(sim, 'overshoot'), 0)
})

test('A slow stable PID pole can cause settling long after the displayed 10 s interval', () => {
  const sim = simulate('pid', { kp: 12, ki: 0.1, kd: 0 })
  near(sim.finalValue, 1)
  assert.ok(sim.points[1000].output < 0.98)
  near(read(sim, 'settling'), 173.21142, 0.0001)
})
