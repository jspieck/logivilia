// Ball physics. A height map with walls: the ball rolls, takes off where the
// floor falls away, lands, bounces and drops into the hole. No screen, no
// network, no chance: the same stroke always gives the same result.
import {
  G, R, HOLE_R, TABLE, CELL, VOID, SAND, ICE, WATER, WATER_DROP,
  cellAt, planeAt, hillsAt, height, inside, local, sliderAt, bladeAt
} from './course.js'

export const DT = 1 / 240
export const MAX_SPEED = 92 // of a stroke with full power
export const MAX_TIME = 24 // seconds; longer than any sensible stroke
const FRICTION = { 1: 14, [SAND]: 115, [ICE]: 1.6, [WATER]: 14 }
const DRAG = { 1: 0.16, [SAND]: 1.2, [ICE]: 0.03, [WATER]: 0.16 }
const CUP = 2.8 // depth of the hole
const LIP = 0.75 // sunk deeper than this, the ball stays in

/** keys: gates this ball has opened. state: rest, move, in, water, out, lost. */
export const makeBall = (x, y, keys = []) => ({ x, y, z: 0, vx: 0, vy: 0, vz: 0, air: false, slope: 0, keys: [...keys], state: 'rest', rail: null, cup: false, tele: null, mark: null, quiet: 0 })

// The floor below a point: written here instead of returned, for speed.
const F = { z: 0, gx: 0, gy: 0, kind: 0, cell: -1 }
function floor (C, x, y) {
  const i = F.cell = cellAt(C, x, y)
  F.kind = i < 0 ? VOID : C.kind[i]
  F.gx = F.gy = 0
  if (F.kind === VOID) { F.z = -Infinity; return }
  let z = planeAt(C, i, x, y), gx = C.gx[i], gy = C.gy[i]
  for (const h of C.hills) {
    const dx = x - h.x, dy = y - h.y, d = Math.sqrt(dx * dx + dy * dy)
    if (d >= h.r) continue
    const a = Math.PI * d / h.r
    z += h.h * (0.5 + 0.5 * Math.cos(a))
    if (d > 1e-6) { const s = -h.h * Math.PI / (2 * h.r) * Math.sin(a) / d; gx += dx * s; gy += dy * s }
  }
  F.z = F.kind === WATER ? z - WATER_DROP : z
  F.gx = gx; F.gy = gy
}

const len = (x, y) => Math.sqrt(x * x + y * y) // Math.hypot is many times slower

/** Position in a part's own frame. */
const along = (p, x, y) => (x - p.x) * p.dx + (y - p.y) * p.dy
const across = (p, x, y) => (y - p.y) * p.dx - (x - p.x) * p.dy
const on = (p, b) => Math.abs(along(p, b.x, b.y)) < p.len / 2 && Math.abs(across(p, b.x, b.y)) < p.wid / 2
const under = (list, b) => { for (const p of list) if (on(p, b)) return p; return null }
const around = (list, b) => { for (const p of list) if (within(p, b, p.r)) return p; return null }
const within = (p, b, r) => (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < r * r

/** Puts a ball on the floor and gives it its stroke. */
export function strike (C, b, angle, power) {
  const v = MAX_SPEED * Math.min(1, Math.max(0, power))
  b.vx = Math.cos(angle) * v
  b.vy = Math.sin(angle) * v
  wake(C, b)
}
export function wake (C, b) {
  b.state = 'move'
  b.quiet = 0
  b.mark = null
  // A ball lying on a teleporter first has to leave it.
  b.tele = C.teleports.find(p => within(p, b, p.r + 0.6)) || null
}

/** One step of 1/240 second. t: time of the course's moving parts. hit(kind, strength, x, y) reports what happens. */
export function step (C, b, t, hit) {
  if (b.state !== 'move') return
  if (b.rail) return ride(C, b, hit)
  if (b.cup) return sink(C, b)
  floor(C, b.x, b.y)
  let ax = 0, ay = 0
  for (const m of C.magnets) {
    const dx = m.x - b.x, dy = m.y - b.y, d = Math.sqrt(dx * dx + dy * dy)
    if (d < m.r && d > 0.01) { const a = m.pull * 62 * (1 - d / m.r) ** 0.7; ax += dx / d * a; ay += dy / d * a }
  }
  const wasAir = b.air, x0 = b.x, y0 = b.y
  if (!b.air) {
    const g2 = 1 + F.gx * F.gx + F.gy * F.gy
    ax -= G * F.gx / g2
    ay -= G * F.gy / g2
    const carried = under(C.belts, b) || around(C.discs, b)
    const boost = under(C.boosts, b)
    if (boost) {
      const v = b.vx * boost.dx + b.vy * boost.dy
      if (v < 74) { ax += boost.dx * 330; ay += boost.dy * 330 }
      // guides the ball gently along the arrows
      const s = -b.vx * boost.dy + b.vy * boost.dx
      ax += boost.dy * s * 5; ay -= boost.dx * s * 5
      if (b.boost !== boost) hit?.('boost', 1, b.x, b.y)
    }
    b.boost = boost || null
    if (carried) {
      const [sx, sy] = carried.type === 'belt' ? [carried.dx * carried.v, carried.dy * carried.v] : [-(b.y - carried.y) * carried.turn, (b.x - carried.x) * carried.turn]
      const grip = carried.type === 'belt' ? 3 : 4.5 // a belt lets a fast ball across
      ax += (sx - b.vx) * grip
      ay += (sy - b.vy) * grip
      b.vx += ax * DT; b.vy += ay * DT
    } else {
      const f = FRICTION[F.kind] || 14, v = len(b.vx, b.vy)
      if (v < f * DT && len(ax, ay) < f) b.vx = b.vy = 0
      else {
        b.vx += ax * DT; b.vy += ay * DT
        const n = len(b.vx, b.vy), k = Math.max(0, n - (f + DRAG[F.kind] * n) * DT) / (n || 1)
        b.vx *= k; b.vy *= k
      }
    }
  } else {
    b.vx += ax * DT * 0.5; b.vy += ay * DT * 0.5
    b.vz -= G * DT
  }
  const rise = b.air ? b.vz : b.vx * F.gx + b.vy * F.gy
  b.x += b.vx * DT
  b.y += b.vy * DT
  if (b.air) b.z += b.vz * DT
  for (const l of C.loops) if (!b.air && enter(l, b, x0, y0, hit)) return
  collide(C, b, t, hit)

  floor(C, b.x, b.y)
  const hx = b.x - C.hole.x, hy = b.y - C.hole.y, over = hx * hx + hy * hy < HOLE_R * HOLE_R && b.z < C.holeZ + 0.3
  if (over) {
    if (!b.air) { b.air = true; b.vz = Math.min(0, rise) }
    if (b.z < C.holeZ - LIP) { b.cup = true; hit?.('cup', 1, C.hole.x, C.hole.y) }
    return
  }
  if (F.kind === VOID) {
    if (!b.air) { b.air = true; b.vz = rise }
    if (b.z <= TABLE) { b.z = TABLE; b.state = 'out'; hit?.('out', 1, b.x, b.y) }
    return
  }
  if (b.air) for (const s of C.solids) { // only from above can it get onto a block
    if (b.z < F.z + s.h - 0.3 && inside(s.points, b.x, b.y)) { b.state = 'out'; hit?.('out', 1, b.x, b.y); return }
  }
  if (!b.air) {
    // Does the ball keep to the floor, or does the floor fall away too fast?
    const free = b.z + rise * DT - 0.5 * G * DT * DT
    if (F.z < free - 0.002) {
      b.air = true
      b.vz = rise - G * DT
      b.z = Math.max(F.z, free)
    } else {
      // Bends change the direction of the speed, not its size.
      const v = len(b.vx, b.vy)
      if (v > 0.01) {
        const s = (b.vx * F.gx + b.vy * F.gy) / v, k = Math.sqrt((1 + b.slope * b.slope) / (1 + s * s))
        if (Math.abs(s - b.slope) > 0.004) { b.vx *= k; b.vy *= k }
        b.slope = s
      }
      b.z = F.z
    }
  } else if (b.z <= F.z) {
    if (F.kind === WATER) { b.z = F.z; b.state = 'water'; hit?.('splash', 1, b.x, b.y); return }
    const sunk = F.z - b.z, n = Math.sqrt(1 + F.gx * F.gx + F.gy * F.gy)
    b.z = F.z
    const vn = (-b.vx * F.gx - b.vy * F.gy + b.vz) / n
    if (vn < 0) {
      const strong = -vn > 13 && F.kind !== SAND, k = (strong ? 1.38 : 1) * vn / n
      b.vx += k * F.gx; b.vy += k * F.gy; b.vz -= k
      if (F.kind === SAND) { b.vx *= 0.55; b.vy *= 0.55 }
      b.air = strong
      if (-vn > 9) hit?.('land', -vn, b.x, b.y)
    } else b.air = b.vz - (b.vx * F.gx + b.vy * F.gy) > 1
    if (wasAir && sunk > 0.06 && len(hx, hy) < HOLE_R + 1) { b.vx *= 0.82; b.vy *= 0.82; hit?.('lip', 1, b.x, b.y) } // over the rim again
    if (!b.air) { const v = len(b.vx, b.vy); b.slope = v > 0.01 ? (b.vx * F.gx + b.vy * F.gy) / v : 0 }
  }
  fields(C, b, hit)
  rest(C, b, t)
}

/** Fields that act when the ball rolls over them. */
function fields (C, b, hit) {
  if (b.tele && !within(b.tele, b, b.tele.r + 0.6)) b.tele = null
  if (b.z > F.z + 0.6) return
  for (const p of C.teleports) {
    if (b.tele || !p.mate || !within(p, b, p.r)) continue
    const a = Math.atan2(b.vy, b.vx) + (p.turn || 0) * Math.PI / 180, v = Math.max(18, len(b.vx, b.vy))
    hit?.('teleport', 1, b.x, b.y)
    b.x = p.mate.x; b.y = p.mate.y
    b.z = height(C, b.x, b.y)
    b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.vz = 0
    b.air = false
    b.tele = p.mate
    b.cut = true
    return
  }
  if (b.air) return
  for (const p of C.jumps) {
    if (!within(p, b, p.r)) continue
    const v = len(b.vx, b.vy), k = v > 0.01 ? Math.max(14, v) / v : 0
    b.vx *= k; b.vy *= k
    b.vz = p.up
    b.air = true
    hit?.('jump', 1, p.x, p.y)
    return
  }
  for (const p of C.switches) {
    if (b.keys.includes(p.id) || !within(p, b, p.r + 0.5)) continue
    b.keys.push(p.id)
    hit?.('switch', 1, p.x, p.y)
  }
}

/** At rest is what has hardly moved for a while, on ground that stays still. */
function rest (C, b, t) {
  const m = b.mark
  if (!m || b.air || Math.abs(b.x - m[0]) + Math.abs(b.y - m[1]) + Math.abs(b.z - m[2]) > 0.07) { b.mark = [b.x, b.y, b.z]; b.quiet = 0; return }
  b.quiet += DT
  if (b.quiet < 0.3 || swept(C, b)) return
  b.vx = b.vy = b.vz = 0
  b.state = 'rest'
}
const BLADE_REACH = 6.3 // so far to the side a blade comes down low enough to touch a lying ball
/** In the way of something that moves. */
export function swept (C, b) {
  for (const p of C.mills) if (Math.abs(along(p, b.x, b.y) - p.front) < R + 0.34 && Math.abs(across(p, b.x, b.y)) < BLADE_REACH) return true
  for (const p of C.sliders) {
    const way = len(p.bx - p.ax, p.by - p.ay), a = (b.x - p.ax) * p.dx + (b.y - p.ay) * p.dy, c = -(b.x - p.ax) * p.dy + (b.y - p.ay) * p.dx
    const past = Math.max(0, -p.half - a, a - way - p.half) // beyond its last positions it is round
    if (past * past + c * c < (p.rad + R - 0.02) ** 2) return true
  }
  return false
}

// ---- The hole --------------------------------------------------------------------

function sink (C, b) {
  b.vz -= G * DT
  b.vx *= 0.99; b.vy *= 0.99
  b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT
  const dx = b.x - C.hole.x, dy = b.y - C.hole.y, d = len(dx, dy), free = HOLE_R - R
  if (d > free) {
    const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny
    b.x -= nx * Math.min(0.4, d - free); b.y -= ny * Math.min(0.4, d - free)
    if (vn > 0) { b.vx -= 1.4 * vn * nx; b.vy -= 1.4 * vn * ny }
  }
  if (b.z <= C.holeZ - CUP) { b.z = C.holeZ - CUP; b.state = 'in' }
}

// ---- The loop: the ball runs on a circle and falls off when it is too slow ---------

function enter (l, b, x0, y0, hit) {
  const a0 = along(l, x0, y0), a1 = along(l, b.x, b.y), c = across(l, b.x, b.y)
  const v = b.vx * l.dx + b.vy * l.dy
  if (a0 < 0 && a1 >= 0 && Math.abs(c) < 1.9) b.rail = { l, a: 0, v, side: c }
  else if (a0 > 0 && a1 <= 0 && Math.abs(c - l.shift) < 1.9) b.rail = { l, a: Math.PI * 2, v, side: c - l.shift }
  else return false
  hit?.('loop', 1, b.x, b.y)
  return true
}
function ride (C, b, hit) {
  const r = b.rail, { l } = r
  r.v += (-G * Math.sin(r.a) - Math.sign(r.v) * 3) * DT
  r.a += r.v / l.rc * DT
  r.side *= 0.995
  const a = Math.min(Math.PI * 2, Math.max(0, r.a)), k = a / (Math.PI * 2), f = Math.cos(a) * r.v
  const [x, y] = local(l, Math.sin(a) * l.rc, r.side + l.shift * k)
  b.x = x; b.y = y
  b.z = height(C, l.x, l.y) + l.rc * (1 - Math.cos(a))
  b.vx = l.dx * f; b.vy = l.dy * f; b.vz = r.v * Math.sin(a)
  b.slope = 0
  if (r.a <= 0 || r.a >= Math.PI * 2) { // out at the bottom, in the direction it came or went
    const s = r.a <= 0 ? -0.02 : 0.02
    b.x += l.dx * s; b.y += l.dy * s
    b.vz = 0; b.air = false; b.rail = null
  } else if (r.v * r.v / l.rc + G * Math.cos(a) < 0) { b.air = true; b.rail = null; hit?.('fall', 1, b.x, b.y) }
}

// ---- Walls and whatever else stands around ------------------------------------------

function bounceOff (b, nx, ny, pen, bounce, wx, wy, hit, kick = 0) {
  b.x += nx * Math.min(pen, 0.5)
  b.y += ny * Math.min(pen, 0.5)
  const vn = (b.vx - wx) * nx + (b.vy - wy) * ny
  if (vn >= 0) return
  const slow = -vn < 3, out = kick ? Math.max(kick, -vn * 0.9) : slow ? 0 : -vn * bounce
  b.vx += (out - vn) * nx
  b.vy += (out - vn) * ny
  if (-vn > 5) hit?.(kick ? 'bumper' : 'wall', -vn, b.x - nx * R, b.y - ny * R)
}

function collide (C, b, t, hit) {
  const cell = cellAt(C, b.x, b.y)
  if (cell >= 0) {
    for (const o of C.near[cell]) {
      let px, py
      if (o.shape === 'seg') {
        const ex = o.bx - o.ax, ey = o.by - o.ay
        const k = Math.min(1, Math.max(0, ((b.x - o.ax) * ex + (b.y - o.ay) * ey) / (ex * ex + ey * ey)))
        px = o.ax + ex * k; py = o.ay + ey * k
      } else if (o.shape === 'arc') {
        let dx = b.x - o.cx, dy = b.y - o.cy
        if (dx * o.sx < 0 || dy * o.sy < 0) continue
        const d = len(dx, dy)
        if (d < 0.01) continue
        dx /= d; dy /= d
        px = o.cx + dx * o.r; py = o.cy + dy * o.r
      } else { px = o.ax; py = o.ay }
      const nx = b.x - px, ny = b.y - py, d2 = nx * nx + ny * ny, most = o.rad + R
      if (d2 >= most * most) continue
      if (o.key !== undefined && b.keys.includes(o.key)) continue
      // How deep below its top does the ball touch it? A sphere on an edge
      // stands closer to it than a sphere on a wall.
      let top
      if (o.edge) {
        top = planeAt(C, o.floor[0], px, py)
        if (o.floor.length > 1) top = Math.max(top, planeAt(C, o.floor[1], px, py))
        if (!o.h && planeAt(C, cell, px, py) > top - 0.2) continue // a step is no wall for who comes from above
        top += hillsAt(C, px, py) + o.h
      } else top = floorNear(C, px, py, b) + o.h
      const deep = top - b.z
      if (deep < 0.25) continue
      const reach = o.rad + (deep >= R ? R : Math.sqrt(2 * R * deep - deep * deep)), d = Math.sqrt(d2)
      if (d >= reach) continue
      if (o.oneway) {
        const [wx, wy] = o.oneway
        if ((b.x - px) * wx + (b.y - py) * wy < 0 || b.vx * wx + b.vy * wy >= 0) continue
      }
      if (d > 1e-6) bounceOff(b, nx / d, ny / d, reach - d, o.bounce, 0, 0, hit, o.kick)
      else { const v = len(b.vx, b.vy) || 1; bounceOff(b, -b.vx / v, -b.vy / v, reach, o.bounce, 0, 0, hit, o.kick) }
    }
  }
  for (const p of C.mills) {
    const n = along(p, b.x, b.y) - p.front
    if (Math.abs(n) > R + 0.35) continue
    const u = across(p, b.x, b.y), z = b.z + R - height(C, p.x, p.y), a0 = bladeAt(p, t)
    for (let k = 0; k < 4; k++) {
      const a = a0 + k * Math.PI / 2, sx = Math.sin(a), sz = -Math.cos(a) // 0 points down
      const s = Math.min(p.blade, Math.max(1.5, u * sx + (z - p.hub) * sz))
      const gu = u - s * sx, gz = z - p.hub - s * sz
      if (gu * gu + gz * gz > 1.7 * 1.7) continue
      const side = n >= 0 && Math.abs(u) < p.gapW / 2 ? 1 : -1, nx = p.dx * side, ny = p.dy * side
      bounceOff(b, nx, ny, R + 0.35 - Math.abs(n), 0.6, nx * 9, ny * 9, hit)
      break
    }
  }
  for (const p of C.sliders) {
    const s = sliderAt(p, t), dx = b.x - s.x, dy = b.y - s.y
    if (dx * dx + dy * dy > 30 || b.z > height(C, s.x, s.y) + 3.4) continue
    const a = Math.min(p.half, Math.max(-p.half, dx * p.dx + dy * p.dy)), nx = dx - p.dx * a, ny = dy - p.dy * a, d = len(nx, ny)
    if (d < p.rad + R) bounceOff(b, d > 1e-6 ? nx / d : -p.dy, d > 1e-6 ? ny / d : p.dx, p.rad + R - d, 0.6, p.dx * s.v, p.dy * s.v, hit)
  }
}
/** Floor at the foot of a wall; beside the course the ball's own floor counts. */
function floorNear (C, x, y, b) {
  const z = height(C, x, y)
  if (z > -Infinity) return z
  const own = height(C, b.x, b.y)
  return own > -Infinity ? own : b.z
}

// ---- Whole strokes ---------------------------------------------------------------------

/** Two balls of the same weight. */
function knock (C, a, b, hit) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d2 = dx * dx + dy * dy + dz * dz
  if (d2 >= 4 * R * R || d2 < 1e-9 || a.rail || b.rail || a.cup || b.cup) return
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d
  const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny + (a.vz - b.vz) * nz
  if (a.apart === b || b.apart === a) return
  const push = (2 * R - d) / 2
  a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push
  if (vn <= 0) return
  const k = vn * 0.95
  a.vx -= k * nx; a.vy -= k * ny; b.vx += k * nx; b.vy += k * ny
  for (const c of [a, b]) if (c.state === 'rest') wake(C, c)
  hit?.('click', vn, (a.x + b.x) / 2, (a.y + b.y) / 2)
}

/**
 * Plays one stroke to its end.
 * balls: all balls on the course; who: index of the one that is struck.
 * at: time of the moving parts at the start. each(n): called after every step.
 */
export function play (C, balls, who, { angle, power, at = 0 }, { bump = false, hit = null, each = null } = {}) {
  const heard = balls.map((_, i) => (hit ? (kind, strength, x, y) => hit(kind, i, strength, x, y) : null))
  for (const b of balls) b.apart = null
  strike(C, balls[who], angle, power)
  // Balls that lie on top of each other at the start (on the tee) have to part first.
  if (bump) balls.forEach((b, i) => { if (i !== who && len(b.x - balls[who].x, b.y - balls[who].y) < 2.05 * R) balls[who].apart = b })
  const most = Math.round(MAX_TIME / DT)
  let n = 0
  for (; n < most; n++) {
    const busy = pass(C, balls, at + n * DT, bump, heard)
    each?.(n)
    if (!busy) break
  }
  giveUp(C, balls)
  return n * DT
}

/** One step of all balls, with knocking if wanted. True while one of them moved in its own right. */
export function pass (C, balls, t, bump, heard = []) {
  let busy = false
  for (let i = 0; i < balls.length; i++) if (balls[i].state === 'move') { step(C, balls[i], t, heard[i]); busy ||= balls[i].state === 'move' }
  if (bump) {
    for (const b of balls) if (b.apart && len(b.apart.x - b.x, b.apart.y - b.y) > 2.05 * R) b.apart = null
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j]
      if ((a.state === 'move' || b.state === 'move') && ['move', 'rest'].includes(a.state) && ['move', 'rest'].includes(b.state)) knock(C, a, b, heard[i])
    }
  }
  return busy
}

/** After too long a ride: balls that still move have to lie down or count as lost. */
export function giveUp (C, balls) {
  for (const b of balls) if (b.state === 'move') { b.state = b.air || swept(C, b) || b.cup || !still(C, b) ? 'lost' : 'rest'; b.vx = b.vy = b.vz = 0 }
}
const still = (C, b) => !C.belts.some(p => on(p, b)) && !C.discs.some(p => within(p, b, p.r)) && !C.boosts.some(p => on(p, b)) && cellAt(C, b.x, b.y) >= 0
export { CELL }
