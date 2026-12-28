// A recorded move. Whoever runs the game (the server, or the page when you
// play alone) calculates it once; every screen only plays the recording. So
// all browsers show the same, whatever machine they run on.
import { BALL_R, KINDS, R, copy, release, step, resting } from './sim.js'

const EVERY = 2 // steps per recorded picture
export const RATE = 60 // recorded pictures per second
const AFTER_GOAL = 0.6 // seconds the ball keeps rolling in the net
const q = v => Math.round(v * 100)

/** Changes from picture to picture in hundredths, without the zeros at the end. */
function pack (values) {
  const d = values.map((v, i) => (i ? v - values[i - 1] : v))
  while (d.length > 1 && !d[d.length - 1]) d.pop()
  return d
}
function unpack (d, n) {
  const out = new Float64Array(n)
  let v = 0
  for (let i = 0; i < n; i++) { v += d[i] || 0; out[i] = v / 100 }
  return out
}

/** Plays the plans from `start`; returns the recording and the end of it. */
export function record (start, plans) {
  const s = copy(start), hits = []
  release(s, plans)
  const lines = Array.from({ length: 18 }, () => [])
  let n = 0
  const shoot = () => {
    const row = [s.ball.x, s.ball.y, ...s.men.flatMap(m => [m.x, m.y, m.z, m.a])]
    row.forEach((v, i) => lines[i].push(q(v)))
    n++
  }
  const heard = (kind, i, strength) => hits.push([n, kind, i, Math.round(strength * 10) / 10])
  shoot()
  let end = Infinity
  while (s.t < end && (s.goal !== null || !resting(s))) {
    for (let k = 0; k < EVERY; k++) step(s, heard)
    shoot()
    if (s.goal !== null && end === Infinity) end = s.t + AFTER_GOAL
  }
  for (const m of s.men) m.z = m.hop = m.air = 0
  return { track: { n, lines: lines.map(pack) }, hits, goal: s.goal, state: roundState(s) }
}

/** Recording -> function(seconds) that returns { ball, men } for that moment. */
export function player ({ n, lines }) {
  const l = lines.map(d => unpack(d, n))
  const men = KINDS.map(() => ({ x: 0, y: 0, z: 0, a: 0 })), ball = { x: 0, y: 0 }
  const seconds = (n - 1) / RATE
  return Object.assign(t => {
    const f = Math.min(n - 1, Math.max(0, t * RATE)), i = Math.min(n - 1, Math.floor(f)), j = Math.min(n - 1, i + 1), k = f - i
    const at = c => l[c][i] + (l[c][j] - l[c][i]) * k
    ball.x = at(0); ball.y = at(1)
    men.forEach((m, w) => { const c = 2 + w * 4; m.x = at(c); m.y = at(c + 1); m.z = at(c + 2); m.a = l[c + 3][j] })
    return { ball, men }
  }, { seconds })
}

const r = v => Math.round(v * 100) / 100
/** Everyone at rest, rounded as it is sent, so all sides count from the same numbers. */
function roundState (s) {
  return unfold(fold(s))
}
export const fold = s => ({ ball: [r(s.ball.x), r(s.ball.y)], men: s.men.map(m => [r(m.x), r(m.y), r(m.a)]) })
export const unfold = f => ({
  t: 0,
  goal: null,
  ball: { x: f.ball[0], y: f.ball[1], vx: 0, vy: 0, r: BALL_R, m: 1 },
  men: f.men.map(([x, y, a], i) => ({ x, y, vx: 0, vy: 0, r: R, m: KINDS[i].m, z: 0, hop: 0, air: 0, a, plan: null }))
})
