// The course of a move. No drawing, no chance and no clock in here: the same
// start and the same plans always give the same result on the same machine.
// In a room only the server calculates; browsers show what it recorded.
export const FIELD = { w: 56, h: 31, goal: 11.5, depth: 5, corner: 6 }
export const DT = 1 / 120
export const LONGEST = 7 // seconds a move can take at most
export const LATEST = 2 // seconds a start can be put off
export const R = 2.5
export const BALL_R = 1.35
const HOP_H = 7.5 // height of the frog's hop
const HOP_OVER = 2.4 // it clears whoever is below from this height on
const TOP_SPEED = 100
const GUIDE = 0.5 // how much a kicked ball follows the run (0: only where it was touched counts)
const SPLIT = 0.8 // most that overlapping bodies are moved apart in one step

// speed: how far it runs; m: weight; kick: extra speed for the ball
export const KINDS = [
  { key: 'fuchs', name: 'Fuchs', team: 0, speed: 62, m: 4.8, kick: 1.03 },
  { key: 'hase', name: 'Hase', team: 0, speed: 53, m: 4.8, kick: 1.34 },
  { key: 'dachs', name: 'Dachs', team: 1, speed: 56, m: 9, kick: 0.94 },
  { key: 'frosch', name: 'Frosch', team: 1, speed: 58, m: 4, kick: 1.07, hops: true }
]
export const teamOf = i => (i < 2 ? 0 : 1)
export const mate = i => i ^ 1

/** Both teams stand like mirror images, so nobody starts closer to the ball. */
export function kickoff () {
  const at = [[-10, 5.5], [-17, -6.5], [17, 6.5], [10, -5.5]]
  return {
    t: 0,
    goal: null,
    ball: { x: 0, y: 0, vx: 0, vy: 0, r: BALL_R, m: 1 },
    men: KINDS.map((k, i) => ({ x: at[i][0], y: at[i][1], vx: 0, vy: 0, r: R, m: k.m, z: 0, hop: 0, air: 0, a: k.team ? -Math.PI / 2 : Math.PI / 2, plan: null }))
  }
}
export const copy = s => ({ ...s, ball: { ...s.ball }, men: s.men.map(m => ({ ...m })) })

/** A plan from outside: { dx, dy, power 0..1, wait: seconds until the start }, or null to stand still. */
export function cleanPlan (p) {
  if (!p || typeof p !== 'object') return null
  const { dx, dy, power } = p
  if (![dx, dy, power].every(v => typeof v === 'number' && Number.isFinite(v))) return null
  const d = Math.hypot(dx, dy)
  if (!(d > 1e-6) || !Number.isFinite(d) || power < 0.05) return null
  const round = v => Math.round(v * 1e4) / 1e4
  return { dx: round(dx / d), dy: round(dy / d), power: round(Math.min(1, power)), wait: Number.isFinite(p.wait) ? Math.round(Math.min(LATEST, Math.max(0, p.wait)) * 10) / 10 : 0 }
}

/** Winds everyone up. plans[i] is a clean plan or null. */
export function release (s, plans) {
  s.t = 0
  s.goal = null
  for (const b of [s.ball, ...s.men]) b.vx = b.vy = 0
  s.men.forEach((m, i) => { m.z = m.hop = m.air = 0; m.plan = plans[i] ? { ...plans[i], gone: false } : null })
}

function slow (b, linear, drag) {
  const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy)
  if (!v) return
  const k = Math.max(0, v - (linear + drag * v) * DT) / v
  b.vx *= k
  b.vy *= k
}

function hit (a, b, bounce, fixed = false) {
  const dx = b.x - a.x, dy = b.y - a.y, reach = a.r + b.r
  const dd = dx * dx + dy * dy
  if (dd >= reach * reach) return 0
  const d = Math.sqrt(dd) || 1e-6
  const over = Math.min(reach - d, SPLIT)
  const nx = dd ? dx / d : 1, ny = dy / d, ia = fixed ? 0 : 1 / a.m, ib = 1 / b.m
  a.x -= nx * over * ia / (ia + ib); a.y -= ny * over * ia / (ia + ib)
  b.x += nx * over * ib / (ia + ib); b.y += ny * over * ib / (ia + ib)
  const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
  if (v >= 0) return 0
  const j = -(1 + bounce) * v / (ia + ib)
  a.vx -= j * nx * ia; a.vy -= j * ny * ia
  b.vx += j * nx * ib; b.vy += j * ny * ib
  return -v
}

const POSTS = [-1, 1].flatMap(x => [-1, 1].map(y => ({ x: x * FIELD.w / 2, y: y * FIELD.goal / 2, vx: 0, vy: 0, r: 0.35, m: 1 })))

/** Pushes a body along n, back into the pitch; returns how hard it hit. */
function push (b, nx, ny, over, bounce) {
  b.x += nx * over; b.y += ny * over
  const v = b.vx * nx + b.vy * ny
  if (v >= 0) return 0
  b.vx -= (1 + bounce) * v * nx; b.vy -= (1 + bounce) * v * ny
  return -v
}

/** Keeps a body on the pitch; returns how hard it hit the edge. */
function walls (b, isBall) {
  const { w, h, goal, depth, corner } = FIELD
  const ax = Math.abs(b.x), ay = Math.abs(b.y)
  if (ax < w / 2 - corner && ay < h / 2 - b.r) return 0 // nowhere near an edge
  if (isBall && ax > w / 2) { // inside the net, which swallows the speed
    const side = Math.sign(b.x), y = goal / 2 - b.r
    if (ay > y) { b.y = Math.sign(b.y) * y; b.vy *= -0.2 }
    if (ax > w / 2 + depth - b.r) { b.x = side * (w / 2 + depth - b.r); b.vx *= -0.15; b.vy *= 0.4 }
    return 0
  }
  const X = w / 2 - b.r, Y = h / 2 - b.r, e = isBall ? 0.66 : 0.35
  let hard = 0
  // Rounded corners, so nothing can get stuck in them
  const cx = ax - (w / 2 - corner), cy = ay - (h / 2 - corner)
  if (cx > 0 && cy > 0) {
    const d = Math.sqrt(cx * cx + cy * cy), over = d - (corner - b.r)
    if (over > 0) hard = push(b, -Math.sign(b.x) * cx / d, -Math.sign(b.y) * cy / d, over, e)
  }
  if (Math.abs(b.y) > Y) hard = Math.max(hard, push(b, 0, -Math.sign(b.y), Math.abs(b.y) - Y, e))
  const inMouth = isBall && Math.abs(b.y) < goal / 2
  if (!inMouth && Math.abs(b.x) > X) hard = Math.max(hard, push(b, -Math.sign(b.x), 0, Math.abs(b.x) - X, e))
  if (isBall && ax > w / 2 - 3 && ay < goal / 2 + 3) for (const p of POSTS) hard = Math.max(hard, hit(p, b, 0.7, true))
  return hard
}

/** The frog hops as soon as someone is right in its way. True on take-off. */
function hops (s, i) {
  const m = s.men[i]
  if (m.air) {
    m.hop += DT
    if (m.hop >= m.air) m.hop = m.air = 0
    else m.z = Math.sin(m.hop / m.air * Math.PI) * HOP_H
    return false
  }
  const v = Math.sqrt(m.vx * m.vx + m.vy * m.vy)
  if (v < 16) return false
  const nx = m.vx / v, ny = m.vy / v
  for (let j = 0; j < 4; j++) {
    if (j === i) continue
    const dx = s.men[j].x - m.x, dy = s.men[j].y - m.y, ahead = dx * nx + dy * ny
    if (ahead <= 0 || Math.abs(dx * ny - dy * nx) > 2 * R - 0.4) continue
    if (Math.sqrt(dx * dx + dy * dy) - 2 * R < v * 0.09) {
      m.air = Math.min(0.7, Math.max(0.3, 17 / v))
      m.hop = DT
      return true
    }
  }
  return false
}

/** Turns a kicked ball towards the run, so that it goes where the arrow points and a hair's breadth matters less. */
function guide (ball, vx, vy) {
  const v = Math.sqrt(vx * vx + vy * vy), b = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy)
  if (v < 6 || !b || ball.vx * vx + ball.vy * vy <= 0) return // hardly running, or the ball came back past it
  const x = ball.vx / b * (1 - GUIDE) + vx / v * GUIDE, y = ball.vy / b * (1 - GUIDE) + vy / v * GUIDE
  const d = Math.sqrt(x * x + y * y)
  ball.vx = x / d * b
  ball.vy = y / d * b
}

/** One step. onHit(kind, i, strength) hears about kicks, bumps and the edge. */
export function step (s, onHit) {
  s.t += DT
  const { ball, men } = s
  for (let i = 0; i < 4; i++) {
    const m = men[i], k = KINDS[i], p = m.plan
    m.z = 0
    if (p) {
      const since = s.t - p.wait
      if (since >= 0 && !p.gone) {
        p.gone = true
        m.vx = p.dx * p.power * k.speed
        m.vy = p.dy * p.power * k.speed
        m.a = Math.atan2(p.dx, p.dy)
        onHit?.('go', i, p.power)
      }
      if (k.hops && p.gone && hops(s, i)) onHit?.('hop', i, 1)
    }
    slow(m, m.z ? 8 : 26, 0.5)
    m.x += m.vx * DT; m.y += m.vy * DT
    walls(m, false)
  }
  slow(ball, 9, 0.7)
  ball.x += ball.vx * DT; ball.y += ball.vy * DT
  const edge = walls(ball, true)
  if (edge > 6) onHit?.('edge', -1, edge)
  for (let i = 0; i < 4; i++) {
    if (men[i].z > HOP_OVER) continue
    for (let j = i + 1; j < 4; j++) {
      if (men[j].z > HOP_OVER) continue
      const v = hit(men[i], men[j], 0.35)
      if (v > 4) onHit?.('bump', i, v)
    }
    if (Math.abs(ball.x) <= FIELD.w / 2) {
      const { vx, vy } = men[i], v = hit(men[i], ball, 0.75)
      if (v) {
        guide(ball, vx, vy)
        ball.vx *= KINDS[i].kick; ball.vy *= KINDS[i].kick
        const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy)
        if (speed > TOP_SPEED) { ball.vx *= TOP_SPEED / speed; ball.vy *= TOP_SPEED / speed }
        if (v > 2) onHit?.('kick', i, v)
      }
    }
  }
  // Nobody is pushed through the edge
  for (const m of men) walls(m, false)
  walls(ball, true)
  // Half over the line counts, so the ball can never rest where nobody reaches it.
  if (s.goal === null && Math.abs(ball.x) > FIELD.w / 2) {
    s.goal = ball.x > 0 ? 0 : 1
    if (Math.abs(ball.vx) < 14) ball.vx = 14 * Math.sign(ball.x)
    onHit?.('goal', s.goal, 1)
  }
}

export function resting (s) {
  if (s.t > LONGEST) return true
  const still = b => b.vx * b.vx + b.vy * b.vy < 0.16
  return still(s.ball) && s.men.every(m => still(m) && !m.z && (!m.plan || m.plan.gone))
}

/** Plays a move to its end (or a goal) on a copy. */
export function run (start, plans, seconds = LONGEST, each) {
  const s = copy(start)
  release(s, plans)
  while (s.t < seconds && !resting(s) && s.goal === null) { step(s); each?.(s) }
  return s
}
