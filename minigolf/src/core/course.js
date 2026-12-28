// A course as data (see README, "Course format") turned into what the physics
// needs. All lengths in the data are in squares; compile() turns them into
// units, four to a square. The ball has a radius of one unit.
//
// x runs right, y runs down (towards the player), z runs up. Angles are in
// degrees, 0 to the right, 90 down.

export const FORMAT = 1
export const CELL = 4
export const R = 1 // ball
export const HOLE_R = 2.05
export const BORDER = 2.2 // height of the wooden edge above the floor
export const TABLE = -3 // the table top below the course
export const WATER_DROP = 0.9
export const VOID = 0, FELT = 1, SAND = 2, ICE = 3, WATER = 4
export const KINDS = { '.': VOID, '#': FELT, s: SAND, i: ICE, w: WATER }
export const G = 120 // gravity in units per second squared

const rad = a => a * Math.PI / 180
export const dirOf = angle => { const a = rad(angle || 0); return [Math.cos(a), Math.sin(a)].map(v => Math.abs(v) < 1e-12 ? 0 : v) }

/** Usual measures of the parts, in squares; the data may override them. */
export const USUAL = {
  wall: { h: BORDER / CELL },
  post: { r: 0.3 },
  bumper: { r: 0.45 },
  boost: { size: [2, 1.5], angle: 0 },
  belt: { size: [3, 2], angle: 0, speed: 5 },
  disc: { r: 2, speed: 0.35 },
  jump: { r: 0.6, h: 1.5 },
  teleport: { r: 0.5, turn: 0 },
  magnet: { r: 3, pull: 1 },
  oneway: { width: 3, angle: 0 },
  switch: { r: 0.45 },
  gate: { width: 3, angle: 0 },
  windmill: { angle: 0, width: 3, gap: 1.3, period: 4.8 },
  slider: { period: 4 },
  loop: { angle: 0, r: 1.5, shift: 1 },
  bank: { size: 2 },
  corner: { size: 2 }
}
const CORNERS = { nw: [1, 1], ne: [-1, 1], se: [-1, -1], sw: [1, -1] } // from the corner into the course

/** Point of a part's own frame (along, across) -> course. */
export const local = (p, along, across) => [p.x + p.dx * along - p.dy * across, p.y + p.dy * along + p.dx * across]

export function compile (course) {
  const rows = course.map.length, cols = course.map[0].length
  const C = {
    course, cols, rows, w: cols * CELL, h: rows * CELL,
    kind: new Uint8Array(cols * rows),
    z0: new Float64Array(cols * rows), gx: new Float64Array(cols * rows), gy: new Float64Array(cols * rows),
    hills: [], solids: [], colliders: [], near: null, parts: [],
    boosts: [], belts: [], discs: [], jumps: [], teleports: [], magnets: [], switches: [], loops: [], mills: [], sliders: []
  }
  const at = p => [p[0] * CELL, p[1] * CELL]
  course.map.forEach((line, y) => { for (let x = 0; x < cols; x++) C.kind[y * cols + x] = KINDS[line[x]] ?? VOID })

  // ---- Heights: levels and ramps lie on whole squares, hills are added on top
  for (const l of course.land || []) {
    if (l.type === 'hill') { const [x, y] = at(l.at); C.hills.push({ x, y, r: l.r * CELL, h: l.h * CELL }); continue }
    const [c0, r0, cw, rh] = l.area
    let z = (l.z || 0) * CELL, gx = 0, gy = 0
    if (l.type === 'ramp') { // rises from z to `to` in the direction of angle
      const rise = (l.to - l.z) * CELL
      const [dx, dy] = dirOf(l.angle), len = (dx ? cw : rh) * CELL
      gx = dx * rise / len; gy = dy * rise / len
      const x0 = (dx < 0 ? c0 + cw : c0) * CELL, y0 = (dy < 0 ? r0 + rh : r0) * CELL
      z -= gx * x0 + gy * y0
    }
    for (let r = r0; r < r0 + rh; r++) for (let c = c0; c < c0 + cw; c++) {
      if (r < 0 || c < 0 || r >= rows || c >= cols) continue
      const i = r * cols + c
      C.z0[i] = z; C.gx[i] = gx; C.gy[i] = gy
    }
  }
  C.tee = { x: course.tee[0] * CELL, y: course.tee[1] * CELL }
  C.hole = { x: course.hole[0] * CELL, y: course.hole[1] * CELL }

  edges(C)

  const seg = (ax, ay, bx, by, more = {}) => C.colliders.push({ shape: 'seg', ax, ay, bx, by, rad: 0, h: BORDER, bounce: 0.72, ...more })
  const box = (p, a0, a1, c0, c1, h) => { // solid block in a part's frame
    const q = [local(p, a0, c0), local(p, a1, c0), local(p, a1, c1), local(p, a0, c1)]
    q.forEach((v, i) => { const n = q[(i + 1) % 4]; seg(v[0], v[1], n[0], n[1], { h }) })
    C.solids.push({ points: q, h })
  }

  for (const given of course.parts || []) {
    const u = { ...USUAL[given.type], ...given }
    const p = { ...u, given, r: (u.r || 0) * CELL }
    if (u.at) [p.x, p.y] = at(u.at)
    ;[p.dx, p.dy] = dirOf(u.angle)
    if (u.size && Array.isArray(u.size)) { p.len = u.size[0] * CELL; p.wid = u.size[1] * CELL }
    C.parts.push(p)
    switch (u.type) {
      case 'wall': {
        const [a, b] = [at(u.from), at(u.to)]
        Object.assign(p, { ax: a[0], ay: a[1], bx: b[0], by: b[1], rad: 0.7, h: u.h * CELL })
        seg(...a, ...b, { rad: p.rad, h: p.h })
        break
      }
      case 'bank': {
        const [sx, sy] = CORNERS[u.corner], s = u.size * CELL
        Object.assign(p, { sx, sy, s })
        seg(p.x + sx * s, p.y, p.x, p.y + sy * s)
        C.solids.push({ points: [[p.x, p.y], [p.x + sx * s, p.y], [p.x, p.y + sy * s]], h: BORDER })
        break
      }
      case 'corner': {
        const [sx, sy] = CORNERS[u.corner], s = u.size * CELL, cx = p.x + sx * s, cy = p.y + sy * s
        Object.assign(p, { sx, sy, s, cx, cy })
        C.colliders.push({ shape: 'arc', cx, cy, r: s, sx: -sx, sy: -sy, rad: 0, h: BORDER, bounce: 0.72, ax: Math.min(p.x, cx), ay: Math.min(p.y, cy), bx: Math.max(p.x, cx), by: Math.max(p.y, cy) })
        const points = [[p.x, p.y]]
        for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; points.push([cx - sx * Math.sin(a) * s, cy - sy * Math.cos(a) * s]) }
        C.solids.push({ points, h: BORDER })
        break
      }
      case 'post': case 'bumper':
        C.colliders.push({ shape: 'dot', ax: p.x, ay: p.y, bx: p.x, by: p.y, rad: p.r, h: u.type === 'post' ? 4 : 2.6, bounce: 0.72, kick: u.type === 'bumper' ? 42 : 0, part: p })
        break
      case 'boost': C.boosts.push(p); break
      case 'belt': p.v = u.speed * CELL; C.belts.push(p); break
      case 'disc': p.turn = u.speed * Math.PI * 2; C.discs.push(p); break
      case 'jump': p.up = Math.sqrt(2 * G * u.h * CELL); C.jumps.push(p); break
      case 'teleport': C.teleports.push(p); break
      case 'switch': C.switches.push(p); break
      case 'magnet':
        C.magnets.push(p)
        C.colliders.push({ shape: 'dot', ax: p.x, ay: p.y, bx: p.x, by: p.y, rad: 1.2, h: 5, bounce: 0.3 })
        break
      case 'oneway': case 'gate': { // the line lies across the direction of the angle
        const w = u.width * CELL / 2, a = local(p, 0, -w), b = local(p, 0, w)
        p.wid = w * 2
        seg(...a, ...b, u.type === 'gate' ? { key: u.id, rad: 0.4, h: 4, part: p } : { oneway: [p.dx, p.dy], rad: 0.2, h: 4, bounce: 0.45, part: p })
        break
      }
      case 'windmill': {
        const w = u.width * CELL / 2, g = u.gap * CELL / 2
        Object.assign(p, { wid: w * 2, gapW: g * 2, front: -3.9, hub: 9.6, blade: 9 })
        box(p, -3, 3, -w, -g, 20)
        box(p, -3, 3, g, w, 20)
        C.mills.push(p)
        break
      }
      case 'slider': {
        const [a, b] = [at(u.from), at(u.to)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
        Object.assign(p, { ax: a[0], ay: a[1], bx: b[0], by: b[1], dx: (b[0] - a[0]) / d, dy: (b[1] - a[1]) / d, half: 2.2, rad: 1.5 })
        C.sliders.push(p)
        break
      }
      case 'loop': {
        Object.assign(p, { rc: p.r - R, shift: u.shift * CELL })
        const s = p.shift
        // Nobody gets past the loop on its way out, and nobody back on its way in.
        for (const [along, side] of [[-1.7, s], [1.7, 0]]) seg(...local(p, along, side - 1.9), ...local(p, along, side + 1.9), { rad: 0.3 })
        C.loops.push(p)
        break
      }
    }
  }
  for (const t of C.teleports) t.mate = C.teleports.find(o => o !== t && o.id === t.id) || null
  C.moving = C.mills.length + C.sliders.length > 0

  // Which obstacles can be touched from each square
  C.near = Array.from({ length: cols * rows }, () => [])
  for (const o of C.colliders) {
    const reach = o.rad + R + 0.7
    const x0 = Math.max(0, Math.floor((Math.min(o.ax, o.bx) - reach) / CELL)), x1 = Math.min(cols - 1, Math.floor((Math.max(o.ax, o.bx) + reach) / CELL))
    const y0 = Math.max(0, Math.floor((Math.min(o.ay, o.by) - reach) / CELL)), y1 = Math.min(rows - 1, Math.floor((Math.max(o.ay, o.by) + reach) / CELL))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) C.near[y * cols + x].push(o)
  }
  C.holeZ = height(C, C.hole.x, C.hole.y)
  return C
}

/** Edges between squares: the wooden border, and steps between two heights. */
function edges (C) {
  const { cols, rows, kind } = C
  const cell = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows || kind[y * cols + x] === VOID ? -1 : y * cols + x)
  const plane = (i, x, y) => C.z0[i] + C.gx[i] * x + C.gy[i] * y
  const run = (along, count, pair, ends) => {
    let open = null
    for (let k = 0; k <= count; k++) {
      const [a, b] = k < count ? pair(k) : [-1, -1]
      let edge = null
      if ((a < 0) !== (b < 0)) edge = { floor: [a < 0 ? b : a], h: BORDER, out: a < 0 ? 1 : 0 }
      else if (a >= 0 && b >= 0) {
        const [[x0, y0], [x1, y1]] = ends(k)
        if (Math.abs(plane(a, x0, y0) - plane(b, x0, y0)) > 0.2 || Math.abs(plane(a, x1, y1) - plane(b, x1, y1)) > 0.2) edge = { floor: [a, b], h: 0 }
      }
      const same = open && edge && open.h === edge.h && open.out === edge.out && open.floor.every((f, i) => C.z0[f] === C.z0[edge.floor[i]] && C.gx[f] === C.gx[edge.floor[i]] && C.gy[f] === C.gy[edge.floor[i]])
      if (same) { [, [open.bx, open.by]] = ends(k); continue }
      if (open) C.colliders.push(open)
      open = null
      if (edge) {
        const [[ax, ay], [bx, by]] = ends(k)
        open = { shape: 'seg', edge: true, ax, ay, bx, by, rad: 0, bounce: 0.72, ...edge }
      }
    }
  }
  for (let y = 0; y <= rows; y++) run('x', cols, x => [cell(x, y - 1), cell(x, y)], x => [[x * CELL, y * CELL], [(x + 1) * CELL, y * CELL]])
  for (let x = 0; x <= cols; x++) run('y', rows, y => [cell(x - 1, y), cell(x, y)], y => [[x * CELL, y * CELL], [x * CELL, (y + 1) * CELL]])
}

export function hillsAt (C, x, y) {
  let z = 0
  for (const h of C.hills) {
    const d = Math.sqrt((x - h.x) ** 2 + (y - h.y) ** 2)
    if (d < h.r) z += h.h * (0.5 + 0.5 * Math.cos(Math.PI * d / h.r))
  }
  return z
}

export function cellAt (C, x, y) {
  const c = Math.floor(x / CELL), r = Math.floor(y / CELL)
  return c < 0 || r < 0 || c >= C.cols || r >= C.rows ? -1 : r * C.cols + c
}

export const planeAt = (C, i, x, y) => C.z0[i] + C.gx[i] * x + C.gy[i] * y

/** Height of the floor, or -Infinity beside the course. */
export function height (C, x, y) {
  const i = cellAt(C, x, y)
  if (i < 0 || C.kind[i] === VOID) return -Infinity
  return planeAt(C, i, x, y) + hillsAt(C, x, y) - (C.kind[i] === WATER ? WATER_DROP : 0)
}

export function inside (points, x, y) {
  let on = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i], [xj, yj] = points[j]
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) on = !on
  }
  return on
}

/** Where a slider is at a time, and how fast it moves along its way. */
export function sliderAt (p, t) {
  const w = Math.PI * 2 / p.period, k = 0.5 - 0.5 * Math.cos(w * t), len = Math.hypot(p.bx - p.ax, p.by - p.ay)
  return { x: p.ax + (p.bx - p.ax) * k, y: p.ay + (p.by - p.ay) * k, v: 0.5 * w * Math.sin(w * t) * len }
}
/** Angle of a windmill's first blade; 0 points straight down. */
export const bladeAt = (p, t) => t / p.period * Math.PI * 2
