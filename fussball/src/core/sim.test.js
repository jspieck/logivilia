import test from 'node:test'
import assert from 'node:assert/strict'
import { kickoff, copy, release, step, resting, run, cleanPlan, FIELD, R, BALL_R, LONGEST, KINDS } from './sim.js'
import { record, player, fold, unfold } from './track.js'
import { choose } from './bots.js'
import { random } from './random.js'

const NONE = [null, null, null, null]
const plan = (dx, dy, power = 1, wait = 0) => cleanPlan({ dx, dy, power, wait })
/** Only one figure near the ball, the others out of the way. */
function scene (i, man, ball) {
  const s = kickoff()
  s.men.forEach((m, k) => { m.x = -20 + k * 3; m.y = -12.9 })
  Object.assign(s.men[i], man)
  Object.assign(s.ball, ball)
  return s
}
const alone = (i, p) => NONE.map((_, k) => (k === i ? p : null))

test('same start and plans, same result', () => {
  const s = kickoff(), plans = [plan(1, -0.4), plan(1, 0.3, 0.8, 1.4), plan(-1, -0.4), plan(-1, 0.4)]
  assert.deepEqual(run(s, plans), run(s, plans))
  assert.deepEqual(record(s, plans), record(s, plans))
})

test('kick-off is fair: both teams stand like mirror images', () => {
  const d = kickoff().men.map(m => Math.hypot(m.x, m.y))
  assert.equal(d[0].toFixed(2) === d[3].toFixed(2), true)
  assert.ok(Math.abs(d[1] - d[2]) < 0.1)
})

test('nothing leaves the pitch, numbers stay finite, every move ends', () => {
  const rnd = random(7)
  let s = kickoff()
  for (let n = 0; n < 250; n++) {
    s = copy(s)
    release(s, NONE.map(() => (rnd() < 0.1 ? null : plan(rnd() - 0.5, rnd() - 0.5, rnd(), rnd() < 0.3))))
    let steps = 0
    while (!resting(s) && s.goal === null) {
      step(s)
      assert.ok(++steps <= LONGEST * 120 + 2)
      for (const b of [s.ball, ...s.men]) assert.ok(Number.isFinite(b.x + b.y + b.vx + b.vy))
      for (const m of s.men) assert.ok(Math.abs(m.x) <= FIELD.w / 2 - R + 0.01 && Math.abs(m.y) <= FIELD.h / 2 - R + 0.01)
      assert.ok(Math.abs(s.ball.x) <= FIELD.w / 2 + FIELD.depth && Math.abs(s.ball.y) <= FIELD.h / 2 - BALL_R + 0.01)
    }
    if (s.goal !== null) s = kickoff()
  }
})

test('the ball bounces off the edge', () => {
  const s = scene(0, { x: 0, y: 0 }, { x: 0, y: 6 })
  let turned = false
  const end = run(s, alone(0, plan(0, 1)), 7, t => { if (t.ball.vy < -5) turned = true })
  assert.ok(turned)
  assert.ok(end.goal === null)
})

test('goals count on both sides, also a ball that just crosses the line', () => {
  assert.equal(run(scene(0, { x: 12, y: 0 }, { x: 18, y: 0 }), alone(0, plan(1, 0))).goal, 0)
  assert.equal(run(scene(2, { x: -12, y: 0 }, { x: -18, y: 0 }), alone(2, plan(-1, 0))).goal, 1)
  const slow = scene(0, { x: 24, y: 0 }, { x: 27.95, y: 0 })
  assert.equal(run(slow, alone(0, plan(1, 0, 0.3))).goal, 0)
  // Beside the goal is not in the goal
  assert.equal(run(scene(0, { x: 12, y: 11 }, { x: 18, y: 11 }), alone(0, plan(1, 0))).goal, null)
})

test('the ball can be reached wherever it can come to rest', () => {
  for (let x = 0; x <= FIELD.w / 2; x += 0.5) {
    for (let y = 0; y <= FIELD.h / 2 - BALL_R; y += 0.5) {
      const s = scene(0, { x: 0, y: 0 }, { x, y })
      if (Math.hypot(x, y) < R + BALL_R + 0.1) continue
      const settled = run(s, NONE, 0.1)
      if (settled.goal !== null) continue
      const { ball } = settled
      let touched = false
      run(settled, alone(0, plan(ball.x, ball.y)), 3, t => { if (Math.hypot(t.ball.vx, t.ball.vy) > 1) touched = true })
      assert.ok(touched, `ball at ${x}, ${y}`)
    }
  }
})

test('the fox runs furthest', () => {
  const far = [0, 1, 2, 3].map(i => run(scene(i, { x: -20, y: 6 }, { x: 0, y: -8 }), alone(i, plan(1, 0))).men[i].x)
  assert.ok(far[0] === Math.max(...far) && far[0] - far.toSorted((a, b) => b - a)[1] > 3, String(far))
})

test('the hare shoots hardest', () => {
  const speed = [0, 1, 2, 3].map(i => { let v = 0; run(scene(i, { x: -6, y: 0 }, { x: 0, y: 0 }), alone(i, plan(1, 0)), 1, s => { v = Math.max(v, Math.hypot(s.ball.vx, s.ball.vy)) }); return v })
  assert.ok(speed[1] === Math.max(...speed) && speed[1] > speed.toSorted((a, b) => b - a)[1] * 1.05, String(speed))
})

test('the badger is hard to push away', () => {
  const moved = [0, 1, 2].map(i => {
    const s = scene(i, { x: 5, y: 0 }, { x: 0, y: -10 })
    Object.assign(s.men[3], { x: -6, y: 0 })
    KINDS[3].hops = false // here the frog has to bump into someone
    try { return run(s, alone(3, plan(1, 0))).men[i].x - 5 } finally { KINDS[3].hops = true }
  })
  assert.ok(moved[2] < 0.75 * Math.min(moved[0], moved[1]), String(moved))
})

test('the frog hops over whoever stands in its way, the others do not', () => {
  const through = i => {
    const j = i === 0 ? 1 : 0, s = scene(i, { x: -12, y: 0 }, { x: 0, y: 12 })
    Object.assign(s.men[j], { x: 0, y: 0 })
    let high = 0
    const end = run(s, alone(i, plan(1, 0)), 7, t => { high = Math.max(high, t.men[i].z) })
    return { passed: end.men[i].x > 4, high, pushed: Math.hypot(end.men[j].x, end.men[j].y) }
  }
  const frog = through(3)
  assert.ok(frog.passed && frog.high > 5 && frog.pushed < 0.5, JSON.stringify(frog))
  assert.equal(through(0).high, 0)
  assert.ok(through(0).pushed > 1)
})

test('a start can be put off by up to two seconds', () => {
  const s = scene(0, { x: -20, y: 6 }, { x: 0, y: -8 })
  for (const wait of [0.3, 1, 2]) {
    assert.equal(run(s, alone(0, plan(1, 0, 1, wait)), wait - 0.05).men[0].x, -20)
    assert.ok(run(s, alone(0, plan(1, 0, 1, wait)), wait + 0.3).men[0].x > -10)
  }
})

test('plans from outside are checked', () => {
  for (const bad of [null, 5, 'x', {}, { dx: 0, dy: 0, power: 1 }, { dx: NaN, dy: 1, power: 1 }, { dx: 1, dy: 1, power: '1' }, { dx: Infinity, dy: 1, power: 1 }, { dx: 1, dy: 0, power: 0.01 }]) assert.equal(cleanPlan(bad), null)
  assert.deepEqual(cleanPlan({ dx: 30, dy: 0, power: 99, wait: 'yes', extra: 1 }), { dx: 1, dy: 0, power: 1, wait: 0 })
  for (const [wait, clean] of [[-1, 0], [9, 2], [1.234, 1.2], [NaN, 0], [Infinity, 0]]) assert.equal(cleanPlan({ dx: 1, dy: 0, power: 1, wait }).wait, clean)
})

test('the recording shows what was calculated', () => {
  const s = kickoff(), plans = [plan(1, -0.55), plan(1, 0.3, 0.8, 1.4), plan(-1, -0.4), plan(-1, 0.4)]
  const rec = record(s, plans), show = player(JSON.parse(JSON.stringify(rec.track)))
  const seen = [], n = rec.track.n
  let k = 0
  run(s, plans, 7, t => { if (++k % 2 === 0) seen.push([t.ball.x, t.men[3].x]) })
  seen.slice(0, n - 1).forEach(([x, f], i) => {
    const at = show((i + 1) / 60)
    assert.ok(Math.abs(at.ball.x - x) < 0.02 && Math.abs(at.men[3].x - f) < 0.02)
  })
  const end = show(show.seconds)
  assert.ok(Math.abs(end.ball.x - rec.state.ball.x) < 0.02)
  assert.deepEqual(fold(unfold(fold(rec.state))), fold(rec.state))
  assert.ok(JSON.stringify(rec.track).length < 20000)
})

test('computer players score against a team that stands still, on every level', () => {
  for (const level of ['leicht', 'normal', 'stark']) {
    const rnd = random(3)
    let s = kickoff(), goals = 0
    for (let n = 0; n < 40; n++) { s = run(s, choose(s, [2, 3], { level, rnd })); if (s.goal !== null) { goals += s.goal === 1 ? 1 : -1; s = kickoff() } }
    assert.ok(goals >= 3, `${level}: ${goals}`)
  }
})

test('a computer partner does not plan for the person beside it', () => {
  const p = choose(kickoff(), [1], { partner: plan(1, -0.5), rnd: random(1) })
  assert.deepEqual([p[0], p[2], p[3]], [null, null, null])
})
