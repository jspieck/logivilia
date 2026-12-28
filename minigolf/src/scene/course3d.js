// Builds a course: felt, sand, ice and water on a wooden body with borders,
// the hole with its flag, and everything that stands on it (parts3d.js).
// The group's own coordinates are the physics' (x, y -> x, z) with the floor
// level at 0 and the table at TABLE.
import * as THREE from 'three'
import { CELL, BORDER, TABLE, HOLE_R, FELT as K_FELT, SAND, ICE, WATER, WATER_DROP, VOID, cellAt, planeAt, hillsAt, height } from '../core/course.js'
import { texture, canvas } from './util.js'
import { wood, noise, felt, sand, ice, water, FELT } from './textures.js'
import { buildPart, buildDecor } from './parts3d.js'

const BEAM = 1.5
const CREAM = '#f3ead2'

/** Collects quads and turns them into one mesh. */
class Quads {
  constructor () { this.p = []; this.n = []; this.uv = []; this.i = [] }
  /** Four corners in order around the outside; the normal follows from them. */
  quad (a, b, c, d, uv) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    if (n.every(x => Math.abs(x) < 1e-9)) { const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]] }
    const l = Math.hypot(...n) || 1, k = this.p.length / 3
    for (const q of [a, b, c, d]) { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l) }
    this.uv.push(...uv.flat())
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  geometry (smooth = false) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.i)
    if (smooth) g.computeVertexNormals()
    return g
  }
}

export function buildCourse (C, level, paint, number) {
  const group = new THREE.Group(), shadows = level.shadowLights > 0, ticks = []
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = shadows
    parent.add(m)
    return m
  }
  const { cols, rows } = C, kind = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? VOID : C.kind[y * cols + x])
  const beech = paint('#ffffff', { map: texture(wood(1024, 256, { seed: 21, base: '#d3a165', dark: '#8f5f30', light: '#f0cb92' }), { repeat: [1, 1], anisotropy: 8 }), rough: 0.45, coat: 0.55 })
  const surface = (map, { rough = 1, bump = 0, color = '#ffffff', repeat = null, coat = 0 } = {}) => {
    const t = texture(map, { anisotropy: 8, repeat })
    const m = !level.lit
      ? new THREE.MeshLambertMaterial({ map: t, color })
      : coat && level.ao
        ? new THREE.MeshPhysicalMaterial({ map: t, color, roughness: rough, clearcoat: coat, clearcoatRoughness: 0.08, envMap: paint.env, envMapIntensity: 0.8 })
        : new THREE.MeshStandardMaterial({ map: t, color, roughness: rough, envMap: rough < 0.6 ? paint.env : null, envMapIntensity: 0.7 })
    if (bump && level.lit) { m.bumpMap = texture(noise(256), { srgb: false, repeat: [C.w / 6, C.h / 6] }); m.bumpScale = bump }
    return cutHole(m, C)
  }

  // ---- The floor, one mesh per kind ------------------------------------------------
  const FINE = C.hills.length ? 8 : 2
  const floors = { [K_FELT]: new Quads(), [SAND]: new Quads(), [ICE]: new Quads(), [WATER]: new Quads() }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const k = kind(c, r)
    if (k === VOID) continue
    const i = r * cols + c, q = floors[k], s = CELL / FINE
    const at = (x, y) => [x, planeAt(C, i, x, y) + hillsAt(C, x, y) - (k === WATER ? WATER_DROP : 0), y]
    const uv = (x, y) => (k === K_FELT ? [x / C.w, 1 - y / C.h] : [x / 20, y / 20])
    for (let a = 0; a < FINE; a++) for (let b = 0; b < FINE; b++) {
      const x = c * CELL + a * s, y = r * CELL + b * s
      q.quad(at(x, y), at(x, y + s), at(x + s, y + s), at(x + s, y), [uv(x, y), uv(x, y + s), uv(x + s, y + s), uv(x + s, y)])
    }
  }
  const mats = {
    [K_FELT]: () => surface(felt(C.w, C.h, level.textures, FELT[C.course.felt] || FELT.moos, (g, k) => sew(C, g, k)), { bump: 0.7 }),
    [SAND]: () => surface(sand(), { repeat: [1, 1], bump: 1.6 }),
    [ICE]: () => surface(ice(), { repeat: [1, 1], rough: 0.16, coat: 1 }),
    [WATER]: () => surface(water(), { repeat: [1, 1], rough: 0.12, coat: 1 })
  }
  for (const [k, q] of Object.entries(floors)) {
    if (!q.p.length) continue
    const g = q.geometry()
    if (C.hills.length) hillNormals(C, g)
    const m = add(g, mats[k]())
    m.castShadow = false
    if (Number(k) === WATER) ticks.push((t, dt) => { m.material.map.offset.set(t * 0.012, Math.sin(t * 0.5) * 0.02) })
  }

  // ---- Wooden borders: a bevelled beam along every edge, down to the table ---------
  const wall = new Quads(), long = (d, y) => [d / 40, y / 10]
  const top = (o, x, y) => Math.max(...o.floor.map(f => planeAt(C, f, x, y))) + hillsAt(C, x, y)
  for (const o of C.colliders) {
    if (!o.edge) continue
    const len = Math.hypot(o.bx - o.ax, o.by - o.ay), ux = (o.bx - o.ax) / len, uy = (o.by - o.ay) / len
    const parts = C.hills.length ? Math.ceil(len) : 1
    if (o.h) {
      // The profile runs from the floor over the top and down outside.
      const horizontal = Math.abs(uy) < 0.5
      const side = (o.out ? 1 : -1) * (horizontal ? -1 : 1), nx = -uy * side, ny = ux * side // points away from the floor
      const prof = h => [[0, h - 0.4], [0, h + BORDER - 0.22], [0.22, h + BORDER], [BEAM - 0.22, h + BORDER], [BEAM, h + BORDER - 0.22], [BEAM, TABLE]]
      // Outside corners get closed by making the horizontal beams longer.
      const grow = end => { // is this end an outside corner of the floor?
        if (!horizontal) return 0
        const x = (end ? o.bx : o.ax) / CELL, y = o.ay / CELL, past = end ? x : x - 1, floorRow = o.out ? y - 1 : y, outRow = o.out ? y : y - 1
        return kind(past, floorRow) === VOID && kind(past, outRow) === VOID ? BEAM : 0
      }
      const d0 = -grow(0), d1 = len + grow(1)
      for (let i = 0; i < parts; i++) {
        const a = i ? i / parts * len : d0, b = i < parts - 1 ? (i + 1) / parts * len : d1
        const P = d => { const x = o.ax + ux * d, y = o.ay + uy * d, cx = Math.min(len, Math.max(0, d)), h = top(o, o.ax + ux * cx, o.ay + uy * cx) - (horizontal ? 0 : 0.012); return prof(h).map(([s, z]) => [x + nx * s, z, y + ny * s]) }
        const p = P(a), q = P(b)
        let run = 0
        for (let k = 0; k < p.length - 1; k++) {
          const w = Math.hypot(p[k + 1][0] - p[k][0], p[k + 1][1] - p[k][1], p[k + 1][2] - p[k][2]), uv = [long(a, run), long(b, run), long(b, run + w), long(a, run + w)]
          if (side < 0) wall.quad(p[k], q[k], q[k + 1], p[k + 1], uv)
          else wall.quad(q[k], p[k], p[k + 1], q[k + 1], [uv[1], uv[0], uv[3], uv[2]])
          run += w
        }
        for (const [on, e, flip] of [[i === 0, p, side > 0], [i === parts - 1, q, side < 0]]) { // the cut ends
          if (!on) continue
          const f = [e[0][0], TABLE, e[0][2]]
          const list = [[f, e[1], e[4], e[5]], [e[1], e[2], e[3], e[4]]]
          for (const l of list) { const s = flip ? [...l].reverse() : l; wall.quad(...s, s.map(v => [v[0] / 10 + v[2] / 10, v[1] / 10])) }
        }
      }
    } else { // a step between two heights
      const P = d => { const x = o.ax + ux * d, y = o.ay + uy * d, z = o.floor.map(f => planeAt(C, f, x, y) - (C.kind[f] === WATER ? WATER_DROP : 0)), h = hillsAt(C, x, y); return [[x, Math.min(...z) + h - 0.1, y], [x, Math.max(...z) + h, y]] }
      const p = P(0), q = P(len), uv = [long(0, 0), long(len, 0), long(len, 4), long(0, 4)]
      wall.quad(p[0], q[0], q[1], p[1], uv)
      wall.quad(q[0], p[0], p[1], q[1], uv)
    }
  }
  // Rims of ponds
  const rim = new Quads()
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (kind(c, r) !== WATER) continue
    const i = r * cols + c, x = c * CELL, y = r * CELL
    for (const [dx, dy, a, b] of [[1, 0, [x + 4, y], [x + 4, y + 4]], [-1, 0, [x, y + 4], [x, y]], [0, 1, [x + 4, y + 4], [x, y + 4]], [0, -1, [x, y], [x + 4, y]]]) {
      const k = kind(c + dx, r + dy)
      if (k === WATER || k === VOID) continue
      const z = p => planeAt(C, i, ...p) + hillsAt(C, ...p)
      rim.quad([a[0], z(a) - WATER_DROP, a[1]], [a[0], z(a) + 0.02, a[1]], [b[0], z(b) + 0.02, b[1]], [b[0], z(b) - WATER_DROP, b[1]], [[0, 0], [0, 1], [1, 1], [1, 0]])
    }
  }
  if (rim.p.length) { const m = add(rim.geometry(), paint(CREAM, { rough: 0.35 })); m.material.side = THREE.DoubleSide; m.castShadow = false }
  add(wall.geometry(), beech)

  // ---- Hole and flag -----------------------------------------------------------------
  const hz = C.holeZ, { x: hx, y: hy } = C.hole
  const cup = add(new THREE.CylinderGeometry(HOLE_R, HOLE_R, 3, 40, 1, true), new THREE.MeshLambertMaterial({ color: '#5b4632', side: THREE.BackSide }), hx, hz - 1.5, hy)
  cup.castShadow = false
  const floor = add(new THREE.CircleGeometry(HOLE_R, 32).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#2a1f15' }), hx, hz - 2.9, hy)
  floor.castShadow = false
  const ring = add(new THREE.TorusGeometry(HOLE_R + 0.06, 0.13, 8, 48).rotateX(Math.PI / 2), paint('#f7f1e0', { rough: 0.3 }), hx, hz + 0.03, hy)
  ring.castShadow = false
  const flag = new THREE.Group()
  flag.position.set(hx, hz, hy)
  group.add(flag)
  add(new THREE.CylinderGeometry(0.13, 0.13, 10.5, 10), paint('#f7f1e0', { rough: 0.3 }), 0, 2.6, 0, flag)
  add(new THREE.SphereGeometry(0.32, 14, 10), paint('#d0a04a', { rough: 0.24, metal: 1 }), 0, 7.95, 0, flag)
  const cloth = add(new THREE.PlaneGeometry(4.4, 2.9, 10, 1).translate(2.2, 0, 0), new THREE.MeshLambertMaterial({ map: texture(pennant(number)), side: THREE.DoubleSide, transparent: true, alphaTest: 0.5 }), 0, 6.3, 0, flag)
  ticks.push(t => {
    const p = cloth.geometry.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 1.5 - t * 3.2) * 0.09 * x) }
    p.needsUpdate = true
  })

  // ---- Everything on it --------------------------------------------------------------
  const parts = C.parts.map(p => {
    const built = buildPart(p, { C, paint, level, shadows, beech, floorAt: (x, y) => height(C, x, y) })
    if (built.group) group.add(built.group)
    return built
  })
  for (const d of C.course.decor || []) group.add(buildDecor(d, { paint, shadows }))
  return {
    group,
    flag,
    flaps: C.parts.flatMap((p, i) => (p.type === 'oneway' ? [{ x: p.x, y: p.y, dx: p.dx, dy: p.dy, was: 0, pass: parts[i].pass }] : [])),
    /** t: time of the moving parts, now: any clock, keys: gates that are open for whoever plays. */
    tick (t, now, dt, keys) { for (const f of ticks) f(now, dt); for (const p of parts) p.tick?.(t, now, dt, keys) },
    hit (kind, x, y) { let best = null; for (const p of parts) if (p.hit?.[kind]) { const d = Math.hypot(p.x - x, p.y - y); if (!best || d < best.d) best = { d, p } } best?.p.hit[kind]() }
  }
}

/** Leaves the hole open in a floor's material. */
function cutHole (m, C) {
  m.onBeforeCompile = s => {
    s.uniforms.uHole = { value: new THREE.Vector3(C.hole.x, C.hole.y, HOLE_R) }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPlace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = position.xz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPlace;\nuniform vec3 uHole;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (distance(vPlace, uHole.xy) < uHole.z) discard;')
  }
  return m
}

/** Smooth normals across the little squares of a hill. */
function hillNormals (C, g) {
  const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i += 4) {
    const cx = (p.getX(i) + p.getX(i + 2)) / 2, cy = (p.getZ(i) + p.getZ(i + 2)) / 2, cell = cellAt(C, cx, cy)
    for (let k = i; k < i + 4; k++) {
      const x = p.getX(k), y = p.getZ(k), e = 0.2
      v.set(-(hillsAt(C, x + e, y) - hillsAt(C, x - e, y)) / (2 * e) - C.gx[cell], 1, -(hillsAt(C, x, y + e) - hillsAt(C, x, y - e)) / (2 * e) - C.gy[cell]).normalize()
      n.setXYZ(k, v.x, v.y, v.z)
    }
  }
}

/** Stitches along the edge of the felt, the tee, and marks on hills and slopes. */
function sew (C, g, k) {
  const { cols, rows } = C, kind = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? VOID : C.kind[y * cols + x])
  const line = (style, width, dash, draw) => { g.strokeStyle = style; g.lineWidth = width * k; g.setLineDash(dash.map(d => d * k)); g.beginPath(); draw(); g.stroke() }
  const IN = 0.62
  const seams = () => {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (kind(c, r) !== K_FELT) continue
      const x = c * CELL, y = r * CELL
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (kind(c + dx, r + dy) === K_FELT) continue
        // Ends are shortened at outer corners and run on along straight edges
        const ends = [-1, 1].map(s => { const sx = dy ? s : 0, sy = dx ? s : 0; return kind(c + sx, r + sy) !== K_FELT ? 2 - IN : kind(c + sx + dx, r + sy + dy) === K_FELT ? 2 + IN : 2 })
        const px = x + 2 + dx * (2 - IN), py = y + 2 + dy * (2 - IN), sx = dy ? 1 : 0, sy = dx ? 1 : 0
        g.moveTo((px - sx * ends[0]) * k, (py - sy * ends[0]) * k)
        g.lineTo((px + sx * ends[1]) * k, (py + sy * ends[1]) * k)
      }
    }
  }
  line('rgba(20,30,14,.28)', 0.3, [], seams)
  line(CREAM, 0.17, [0.9, 0.55], seams)
  // Arrows on ramps point uphill
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c, gx = C.gx[i], gy = C.gy[i], s = Math.hypot(gx, gy)
    if (!s || kind(c, r) !== K_FELT) continue
    g.save(); g.translate((c + 0.5) * CELL * k, (r + 0.5) * CELL * k); g.rotate(Math.atan2(gy, gx))
    line('rgba(243,234,210,.75)', 0.34, [], () => { g.moveTo(-0.5 * k, -1 * k); g.lineTo(0.5 * k, 0); g.lineTo(-0.5 * k, 1 * k) })
    g.restore()
  }
  // Rings around hills, like on a map
  for (const h of C.hills) for (const q of [0.35, 0.68]) line('rgba(243,234,210,.5)', 0.2, [0.8, 0.6], () => g.arc(h.x * k, h.y * k, h.r * q * k, 0, 7))
  // The tee
  g.setLineDash([])
  g.fillStyle = 'rgba(20,30,14,.25)'
  g.beginPath(); g.roundRect((C.tee.x - 2.35) * k, (C.tee.y - 2.2) * k, 4.9 * k, 4.7 * k, 0.7 * k); g.fill()
  g.fillStyle = CREAM
  g.beginPath(); g.roundRect((C.tee.x - 2.4) * k, (C.tee.y - 2.4) * k, 4.8 * k, 4.8 * k, 0.7 * k); g.fill()
  line('#b8482f', 0.22, [], () => g.arc(C.tee.x * k, C.tee.y * k, 1.35 * k, 0, 7))
}

function pennant (number) {
  const [c, g] = canvas(256, 168)
  g.fillStyle = '#c8372a'
  g.beginPath(); g.moveTo(0, 4); g.lineTo(252, 70); g.lineTo(252, 98); g.lineTo(0, 164); g.fill()
  g.fillStyle = '#f8efdb'
  g.font = '400 92px "Alfa Slab One"'
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(number, 78, 92)
  return c
}
