import assert from 'node:assert/strict'
import test from 'node:test'
import katex from 'katex'
import { applications, defaults, labs, simulate, type Simulation } from '../src/engine.ts'

function near(actual: number | null, expected: number, tolerance = 1e-9) {
  assert.ok(
    actual !== null && Math.abs(actual - expected) <= tolerance,
    `${actual} ≠ ${expected} ± ${tolerance}`,
  )
}

function read(sim: Simulation, key: string) {
  const metric = sim.metrics.find((item) => item.key === key)
  assert.ok(metric && metric.value !== null, key)
  return metric.value
}

test('Seven chapters have two distinct applications each, with renderable equations and working controls', () => {
  const ids = Object.values(applications).flat()
  assert.equal(ids.length, 14)
  assert.equal(new Set([...Object.keys(applications), ...ids]).size, 21)
  assert.equal(Object.keys(labs).length, 21)
  for (const id of ids) {
    const lab = labs[id]
    assert.ok(lab.inputUnit && lab.outputUnit && lab.inputLabel && lab.outputLabel)
    const initial = simulate(id)
    assert.ok(lab.params.length >= 3 && lab.params.length <= 4)
    for (const formula of [lab.formula, initial.formula, ...lab.params.map((p) => p.symbol)]) {
      katex.renderToString(formula, { throwOnError: true, strict: 'error' })
    }
    for (const param of lab.params) {
      const value = param.default === param.min ? param.max : param.min
      const changed = simulate(id, { [param.key]: value })
      assert.ok(
        changed.points.some((pt, i) => Math.abs(pt.output - initial.points[i].output) > 1e-6),
        `${id} / ${param.key} did not change the output`,
      )
    }
  }
})

test('DC motor inertia delays the response without changing the back-EMF equilibrium', () => {
  const reference = simulate('motor')
  const heavy = simulate('motor', { inertia: 0.3 })
  near(reference.finalValue, (6 * 0.5) / (2 * 0.1 + 0.25))
  near(heavy.finalValue, 20 / 3)
  assert.ok(read(heavy, 'rise') > read(reference, 'rise'))
  near(simulate('motor', { resistance: 5 }).finalValue, 4)
})

test('Vertical velocity and cruise speed balance applied and opposing forces', () => {
  const rocket = simulate('rocket', { mass: 3, drag: 1.5, excess: 2 })
  near(rocket.finalValue, 4)
  near(rocket.points[200].output, 4 * (1 - Math.exp(-1)))
  const cruise = simulate('cruise', { mass: 2, speed: 20, gain: 4, drag: 1 })
  near(cruise.finalValue, 16)
  near(cruise.points[40].output, 16 * (1 - Math.exp(-1)))
})

test('Servo feedback scaling changes the measured and actual shaft positions', () => {
  const servo = simulate('servo', { h: 2, gain: 8, damping: 8, angle: 40 })
  near(servo.finalValue, 20)
  near(servo.points[25].output, 20 * (1 - 2 / Math.E))
  near(read(servo, 'overshoot'), 0)
})

test('Gear reduction scales every angle and cascaded pump lags yield two real poles', () => {
  const gears = simulate('gears')
  const low = simulate('gears', { ratio: 6 })
  near(gears.finalValue, 30)
  for (const [index, pt] of gears.points.entries()) near(low.points[index].output, pt.output / 2)
  near(read(gears, 'peak'), Math.PI / Math.sqrt(15))
  const pump = simulate('pump', { lag: 0.5, gain: 1.5, tau: 1, voltage: 6 })
  near(pump.points[100].output, 9 * (1 - 2 * Math.exp(-1) + Math.exp(-2)))
  near(simulate('pump', { lag: 1, tau: 1 }).points[100].output, 4 * (1 - 2 / Math.E))
})

test('Fan speed is in rpm and oven output is temperature rise above ambient', () => {
  const fan = simulate('fan')
  near(fan.finalValue, 1440)
  near(fan.points[80].output, 1440 * (1 - 1 / Math.E))
  const oven = simulate('oven')
  near(oven.finalValue, 40)
  near(oven.points[200].output, 40 * (1 - 1 / Math.E))
  near(read(simulate('oven', { capacity: 20 }), 'settling'), 4 * Math.log(50))
})

test('Inverted pendulum restores the commanded lean, vertical PD response depends on payload', () => {
  const pendulum = simulate('pendulum')
  near(pendulum.finalValue, 3)
  near(read(pendulum, 'peak'), Math.PI / Math.sqrt(30 - 9.81 - 4))
  assert.ok(read(simulate('pendulum', { length: 0.5 }), 'peak') > read(pendulum, 'peak'))
  const drone = simulate('drone')
  near(drone.finalValue, 2)
  near(read(drone, 'peak'), Math.PI / Math.sqrt(8))
  assert.ok(read(simulate('drone', { mass: 2 }), 'overshoot') > read(drone, 'overshoot'))
})

test('Suspension includes damper feedthrough, angular tracking has no finite zero', () => {
  const suspension = simulate('suspension')
  // At the natural frequency, (16 + j8)/(j8) = 1 - 2j.
  near(read(suspension, 'db'), 10 * Math.log10(5))
  near(read(suspension, 'phase'), (-Math.atan(2) * 180) / Math.PI)
  near(suspension.points[0].output, -2)
  const amplitude = (w: number) => Math.hypot(16, w) / Math.hypot(16 - 0.25 * w ** 2, w)
  near(amplitude(read(suspension, 'bandwidth')), Math.SQRT1_2)
  const peak = read(suspension, 'resonance')
  assert.ok(amplitude(peak) > amplitude(peak + 0.01) && amplitude(peak) > amplitude(peak - 0.01))
  const antenna = simulate('antenna', { gain: 8, tau: 0.5, omega: 4 })
  near(read(antenna, 'phase'), -90)
  near(read(antenna, 'db'), 20 * Math.log10(2))
  const boundary = simulate('antenna', { gain: 5, tau: 0.1 })
  assert.equal(boundary.metrics.find((m) => m.key === 'resonance')?.value, null)
  for (const sim of [suspension, antenna]) {
    assert.equal(sim.bode?.length, 301)
    assert.ok(sim.bode?.every((pt) => Number.isFinite(pt.phase) && Number.isFinite(pt.db)))
  }
})

test('Derivative on measurement avoids a step kick and integral action removes speed offset', () => {
  const car = simulate('carpid', { speed: 12, kp: 1.5, kd: 0.5, ki: 0 })
  // 1.5/(0.5s²+1.75s+2) gives a damped sinusoid with gain 0.75.
  const wd = Math.sqrt(4 - 1.75 ** 2)
  near(car.finalValue, 9)
  near(
    car.points[50].output,
    9 * (1 - Math.exp(-0.875) * (Math.cos(wd / 2) + (1.75 / wd) * Math.sin(wd / 2))),
    1e-7,
  )
  near(simulate('carpid', { speed: 12, ki: 1 }).finalValue, 12)
  const altitude = simulate('dronepid', { height: 3, kp: 4, ki: 0, kd: 3 })
  near(altitude.finalValue, 3)
  near(altitude.points[50].output, 3 * (1 - 2 / Math.E), 1e-7)
  for (const id of ['carpid', 'dronepid'] as const) {
    const ref = simulate(id)
    const key = id === 'carpid' ? 'speed' : 'height'
    const doubled = simulate(id, { [key]: 2 * defaults(id)[key] })
    near(doubled.points[50].output, 2 * ref.points[50].output)
    near(read(doubled, 'settling'), read(ref, 'settling'))
  }
})
