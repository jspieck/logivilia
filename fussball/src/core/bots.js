// Computer players. They try out plans in their head and keep the best one.
// They know no more than a person in their seat: where everyone stands and
// what their own partner plans, never what the other team plans.
import { FIELD, LATEST, KINDS, R, BALL_R, run, teamOf, cleanPlan } from './sim.js'

// tries: plans looked at; miss: how far off the chosen direction can be (rad);
// wary: how many things it imagines the others doing; polish: tries spent on
// small changes to the best plan
export const LEVELS = {
  leicht: { tries: 9, miss: 0.2, wary: 0, polish: 0 },
  normal: { tries: 30, miss: 0.06, wary: 2, polish: 6 },
  stark: { tries: 70, miss: 0.012, wary: 3, polish: 25 }
}

/** Power that carries a figure about this far. */
function powerFor (kind, distance) {
  let lo = 0, hi = 1
  for (let i = 0; i < 12; i++) {
    const p = (lo + hi) / 2, v = p * KINDS[kind].speed
    if ((v - 52 * Math.log(1 + v / 52)) / 0.5 < distance) lo = p; else hi = p
  }
  return Math.max(0.12, hi)
}

const toward = (m, x, y, power, wait = 0) => cleanPlan({ dx: x - m.x, dy: y - m.y, power, wait })

function idea (s, i, rnd) {
  const m = s.men[i], { ball } = s, dir = teamOf(i) ? -1 : 1
  const goalX = dir * FIELD.w / 2, kind = rnd()
  const wait = rnd() < 0.3 ? rnd() * LATEST : 0
  const strong = 0.45 + rnd() * 0.55
  if (kind < 0.5) { // hit the ball so that it flies to a place in the goal, straight or off the edge
    const aim = rnd()
    let ty = (rnd() - 0.5) * (FIELD.goal - 2 * BALL_R)
    if (aim < 0.3) ty = (aim < 0.15 ? 1 : -1) * (FIELD.h - 2 * BALL_R) - ty
    const dx = goalX - ball.x, dy = ty - ball.y, d = Math.hypot(dx, dy) || 1
    return toward(m, ball.x - dx / d * (R + BALL_R), ball.y - dy / d * (R + BALL_R), strong, wait)
  }
  if (kind < 0.72) { // somewhere at the ball
    const a = rnd() * 6.283, r = rnd() * (R + BALL_R) * 0.9
    return toward(m, ball.x + Math.cos(a) * r, ball.y + Math.sin(a) * r, strong, wait)
  }
  if (kind < 0.9) { // between the ball and the own goal
    const k = 0.25 + rnd() * 0.6, x = ball.x + (-goalX - ball.x) * k, y = ball.y * (1 - k) + (rnd() - 0.5) * 5
    return toward(m, x, y, powerFor(i, Math.hypot(x - m.x, y - m.y)))
  }
  if (kind < 0.96) { // wait for a pass in front
    const x = Math.min(24, Math.max(-24, ball.x + dir * (6 + rnd() * 14))), y = (rnd() - 0.5) * 20
    return toward(m, x, y, powerFor(i, Math.hypot(x - m.x, y - m.y)))
  }
  return null
}

/** How good a position is for a team, from about -60 to 60; goals count more. */
export function judge (s, team) {
  if (s.goal !== null) return s.goal === team ? 200 - s.t * 6 : -220
  const dir = team ? -1 : 1, bx = s.ball.x * dir, { y } = s.ball
  let value = bx * 0.9
  if (bx > 0) value -= Math.abs(y) * 0.35 * bx / 28 // in front of the goal, not in the corner
  // Who can shoot next? Someone close to the ball and behind it.
  const reach = t => {
    const d = t ? -1 : 1
    let best = 99
    s.men.forEach((m, i) => {
      if (teamOf(i) !== t) return
      const behind = (s.ball.x - m.x) * d
      best = Math.min(best, Math.hypot(m.x - s.ball.x, m.y - y) + (behind < 0 ? 9 - behind * 0.3 : 0))
    })
    return best
  }
  value += (Math.min(30, reach(1 - team)) - Math.min(30, reach(team))) * 0.45
  // Someone should stand in the way when the ball is in the own half.
  const gx = -28, open = s.men.every((m, i) => {
    if (teamOf(i) !== team) return true
    const mx = m.x * dir, k = (bx - mx) / (bx - gx || 1)
    return k < 0.05 || k > 1.02 || Math.abs(m.y - y * (1 - k)) > 4.5
  })
  if (open) value -= bx < 4 ? 14 : 5
  return value
}

/** What the other team might do, for a careful look, the likeliest first. */
function guesses (s, team) {
  const others = [0, 1, 2, 3].filter(i => teamOf(i) !== team)
  const far = i => Math.hypot(s.men[i].x - s.ball.x, s.men[i].y - s.ball.y)
  const [near, second] = others.sort((a, b) => far(a) - far(b))
  const gx = (team ? 1 : -1) * FIELD.w / 2, dx = gx - s.ball.x, dy = -s.ball.y, d = Math.hypot(dx, dy) || 1
  const make = (...list) => { const plans = [null, null, null, null]; for (const [i, p] of list) plans[i] = p; return plans }
  const charge = i => [i, toward(s.men[i], s.ball.x, s.ball.y, 1)]
  const shot = i => [i, toward(s.men[i], s.ball.x - dx / d * 2, s.ball.y - dy / d * 2, 0.85)]
  return [make(charge(near), charge(second)), make(shot(near)), make(charge(second))]
}

/**
 * Plans for the figures in `mine` (all of one team). `partner` is the known
 * plan of the other one, if a person leads it. `keep`: the plans so far; they
 * only change if the new ones are clearly better.
 */
export function choose (s, mine, { level = 'normal', partner = null, keep = null, rnd = Math.random } = {}) {
  const { tries, miss, wary, polish } = LEVELS[level] || LEVELS.normal
  const team = teamOf(mine[0]), other = mine.length === 1 ? mine[0] ^ 1 : -1
  const fears = guesses(s, team).slice(0, wary)
  const value = own => {
    const plans = [...own]
    if (other >= 0) plans[other] = partner
    const looks = fears.map(f => judge(run(s, plans.map((p, i) => p || (teamOf(i) === team ? null : f[i]))), team))
    const calm = judge(run(s, plans), team)
    if (!looks.length) return calm
    // Mostly the average, but a plan that can go badly wrong counts for less.
    return calm * 0.15 + looks.reduce((a, b) => a + b) / looks.length * 0.6 + Math.min(...looks) * 0.25
  }
  let best = keep ? { plans: keep, value: value(keep) + 9, old: true } : null
  for (let n = 0; n < tries; n++) {
    const plans = [null, null, null, null]
    for (const i of mine) plans[i] = idea(s, i, rnd)
    const v = value(plans)
    if (!best || v > best.value) best = { plans, value: v }
  }
  for (let n = 0; n < polish; n++) {
    const plans = [...best.plans]
    for (const i of mine) {
      const p = plans[i]
      if (!p) continue
      const a = Math.atan2(p.dy, p.dx) + (rnd() - 0.5) * 0.3
      plans[i] = cleanPlan({ dx: Math.cos(a), dy: Math.sin(a), power: Math.min(1, Math.max(0.1, p.power + (rnd() - 0.5) * 0.3)), wait: rnd() < 0.2 ? Math.max(0, p.wait + (rnd() - 0.5) * 0.8) : p.wait })
    }
    const v = value(plans)
    if (v > best.value) best = { plans, value: v }
  }
  if (best.old) return best.plans
  for (const i of mine) {
    const p = best.plans[i]
    if (!p || !miss) continue
    const a = Math.atan2(p.dy, p.dx) + (rnd() + rnd() - 1) * miss
    best.plans[i] = cleanPlan({ ...p, dx: Math.cos(a), dy: Math.sin(a) })
  }
  return best.plans
}
