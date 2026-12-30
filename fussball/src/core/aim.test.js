import test from 'node:test'
import assert from 'node:assert/strict'
import { ARROW, aimAt, forecast, powerOf, reach, strengthOf, tip } from './aim.js'
import { FIELD, KINDS, cleanPlan, kickoff, run } from './sim.js'

const lonely = i => { const s = kickoff(); s.men.forEach((m, j) => { m.x = j === i ? -24 : 26; m.y = j === i ? 0 : -12 + j * 6 }); s.ball.x = 10; s.ball.y = 13; return s }
const only = (i, p) => [0, 1, 2, 3].map(j => (j === i ? cleanPlan(p) : null))

test('half the arrow is half the way, for every animal', () => {
  KINDS.forEach((_, i) => {
    for (const strength of [0.05, 0.25, 0.5, 0.8]) assert.ok(Math.abs(strengthOf(i, powerOf(i, strength)) - strength) < 1e-4)
    assert.ok(Math.abs(reach(i, powerOf(i, 0.5)) * 2 - reach(i, 1)) < 0.01)
  })
})

test('the tip stays under the finger, up to full strength', () => {
  const m = { x: 3, y: -2 }
  KINDS.forEach((_, i) => {
    const t = tip(i, m, cleanPlan(aimAt(i, m, 9, 6)))
    assert.ok(Math.hypot(t.x - 9, t.y - 6) < 0.02)
    const far = tip(i, m, cleanPlan(aimAt(i, m, 3, 90)))
    assert.ok(Math.abs(far.y - m.y - ARROW.from - ARROW.full) < 0.01)
    assert.equal(aimAt(i, m, 4, -1), null)
  })
})

test('the ring is where the animal really stops', () => {
  KINDS.forEach((_, i) => {
    const power = powerOf(i, 0.6), { stops } = forecast(lonely(i), only(i, { dx: 1, dy: 0, power }))
    assert.equal(stops[i].touched, false)
    assert.ok(Math.abs(stops[i].x + 24 - reach(i, power)) < 0.6, `${i}: ${stops[i].x + 24} / ${reach(i, power)}`)
    assert.ok(Math.abs(stops[i].y) < 0.01)
  })
})

test('the ring stops at the first thing it touches: ball, edge or animal', () => {
  const s = lonely(0)
  Object.assign(s.ball, { x: -10, y: 0 })
  const a = forecast(s, only(0, { dx: 1, dy: 0, power: 1 }))
  assert.ok(a.stops[0].touched && Math.abs(a.stops[0].x + 13.85) < 0.8, String(a.stops[0].x))
  assert.ok(a.ball.dx > 0.999)
  const b = forecast(lonely(0), only(0, { dx: 0, dy: 1, power: 1 }))
  assert.ok(b.stops[0].touched && b.stops[0].y > FIELD.h / 2 - 4)
  assert.equal(b.ball, null)
  const t = lonely(0)
  Object.assign(t.men[1], { x: -14, y: 0 })
  const c = forecast(t, only(0, { dx: 1, dy: 0, power: 1 }))
  assert.ok(c.stops[0].touched && Math.abs(c.stops[0].x + 19) < 1)
})

test('the ball is shown where it really ends up, and where it is at a later start', () => {
  const s = lonely(0)
  Object.assign(s.ball, { x: -12, y: 0 })
  Object.assign(s.men[1], { x: -20, y: 10 })
  const plans = [cleanPlan({ dx: 1, dy: 0.1, power: 0.7 }), cleanPlan({ dx: 1, dy: 0, power: 0.4, wait: 0.8 }), null, null]
  const { path, meets } = forecast(s, plans), end = run(s, plans).ball, then = run(s, plans, 0.8).ball
  assert.ok(Math.hypot(path.at(-1).x - end.x, path.at(-1).y - end.y) < 1e-9)
  assert.ok(Math.hypot(meets[1].x - then.x, meets[1].y - then.y) < 0.6)
  assert.equal(meets[0], null)
  assert.deepEqual(forecast(lonely(0), only(0, { dx: 1, dy: 0, power: 0.1 })).path, [])
})
