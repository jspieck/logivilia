// What a plan looks like while planning: how long the arrow is, and how far the
// figure gets. The arrow is always straight and its length means one thing, the
// strength (0..1). Strength counts in distance: half the arrow, half the way.
import { KINDS, LONGEST, copy, release, resting, step } from './sim.js'

export const ARROW = { from: 3.7, full: 14 } // where it starts, and its length at full strength

/** How far a figure runs with a power (0..1) if nothing is in its way. */
export function reach (i, power) {
  const v = power * KINDS[i].speed
  return (v - 52 * Math.log(1 + v / 52)) / 0.5 // slows down by 26 + 0.5 v
}

export const strengthOf = (i, power) => reach(i, power) / reach(i, 1)

export function powerOf (i, strength) {
  if (strength >= 1) return 1
  let lo = 0, hi = 1
  for (let n = 0; n < 24; n++) { const p = (lo + hi) / 2; if (strengthOf(i, p) < strength) lo = p; else hi = p }
  return hi
}

/** The arrow's tip for a figure at m with a plan. */
export function tip (i, m, plan) {
  const d = ARROW.from + strengthOf(i, plan.power) * ARROW.full
  return { x: m.x + plan.dx * d, y: m.y + plan.dy * d }
}

/** Direction and strength for a tip dragged to x, y; null if that is on the figure itself. */
export function aimAt (i, m, x, y) {
  const dx = x - m.x, dy = y - m.y, strength = Math.min(1, (Math.hypot(dx, dy) - ARROW.from) / ARROW.full)
  return strength < 0.03 ? null : { dx, dy, power: powerOf(i, Math.max(0.05, strength)) }
}

/**
 * What happens if only these plans run (null for whoever is not known):
 * stops: how far each figure gets before it first touches something or stops;
 * ball: which way the ball is sent, null if nobody hits it;
 * path: places of the ball from then on, the last one is where it ends up;
 * meets: where the ball is when a figure with a put-off start sets off.
 */
export function forecast (state, plans) {
  const s = copy(state), stops = [null, null, null, null], meets = [null, null, null, null], before = [0, 0, 0, 0], path = []
  let ball = null, last = state.ball
  release(s, plans)
  while (s.t < LONGEST && !resting(s) && s.goal === null) {
    step(s)
    const v = Math.hypot(s.ball.vx, s.ball.vy)
    if (!ball && v > 1) ball = { dx: s.ball.vx / v, dy: s.ball.vy / v }
    if (Math.hypot(s.ball.x - last.x, s.ball.y - last.y) > 1.6) path.push(last = { x: s.ball.x, y: s.ball.y })
    s.men.forEach((m, i) => {
      if (!plans[i] || stops[i] || !m.plan.gone) return
      if (plans[i].wait && !meets[i]) meets[i] = { x: s.ball.x, y: s.ball.y }
      const v = Math.hypot(m.vx, m.vy), was = before[i]
      const aside = Math.abs(m.vx * plans[i].dy - m.vy * plans[i].dx)
      const touched = was && (aside > 0.5 || was - v > (26 + 0.5 * was) / 120 + 0.4)
      if (touched || v < 0.4) stops[i] = { x: m.x, y: m.y, touched: Boolean(touched) }
      before[i] = v
    })
  }
  if (path.length) path.push({ x: s.ball.x, y: s.ball.y })
  s.men.forEach((m, i) => { if (plans[i] && !stops[i]) stops[i] = { x: m.x, y: m.y, touched: false } })
  return { stops, ball, path, meets }
}
