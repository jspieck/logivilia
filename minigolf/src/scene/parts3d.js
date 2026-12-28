// The special fields and obstacles as tin and wooden toys. Every builder gets a
// compiled part (core/course.js) and returns { group, tick(t, now, dt, keys), hit }.
// Inside a part's group x runs along its angle, z across it.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { BORDER, CELL, TABLE, sliderAt, bladeAt } from '../core/course.js'
import { texture, canvas } from './util.js'
import { spiral, chevrons, ribs } from './textures.js'

const RED = '#c8372a', CREAM = '#f6ecd6', BLUE = '#2f6fb0', YELLOW = '#eab02e', GREEN = '#4f9a57', INK = '#26303f'
const BRASS = ['#d0a04a', { rough: 0.24, metal: 1 }], STEEL = ['#c9d0d4', { rough: 0.24, metal: 1 }]
const SPIRALS = ['#7a3f8f', '#1f7f86', '#c2541f', '#355fae']
const near = (a, b, k) => a + (b - a) * k

function kit (parent, paint, shadows) {
  const add = (geo, mat, x = 0, y = 0, z = 0, to = parent) => {
    const m = new THREE.Mesh(geo, typeof mat === 'string' ? paint(mat) : Array.isArray(mat) ? paint(...mat) : mat)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = shadows
    to.add(m)
    return m
  }
  return {
    add,
    box: (w, h, d, mat, x, y, z, to, r = 0.18) => add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), mat, x, y, z, to),
    cyl: (r0, r1, h, mat, x, y, z, to, n = 36) => add(new THREE.CylinderGeometry(r0, r1, h, n), mat, x, y, z, to),
    ball: (r, mat, x, y, z, to) => add(new THREE.SphereGeometry(r, 24, 16), mat, x, y, z, to),
    ring: (r, w, mat, x, y, z, to) => { const m = add(new THREE.TorusGeometry(r, w, 10, 48), mat, x, y, z, to); m.rotation.x = Math.PI / 2; return m },
    lathe: (pts, mat, x, y, z, to) => add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 40), mat, x, y, z, to),
    tube: (pts, r, mat, to, n = 60, closed = false) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), n, r, 10, closed), mat, 0, 0, 0, to),
    group: (x = 0, y = 0, z = 0, to = parent) => { const g = new THREE.Group(); g.position.set(x, y, z); to.add(g); return g }
  }
}
const flat = (r, n = 48) => new THREE.CircleGeometry(r, n).rotateX(-Math.PI / 2)

export function buildPart (p, { C, paint, level, shadows, beech, floorAt }) {
  const group = new THREE.Group(), k = kit(group, paint, shadows), { add, box, cyl, ball, ring, lathe, tube } = k
  const out = { group, x: p.x, y: p.y }
  if (p.x !== undefined) {
    const z = floorAt(p.x, p.y)
    group.position.set(p.x, z > -1e6 ? z : 0, p.y)
    if (p.given.angle !== undefined || p.angle) group.rotation.y = -(p.angle || 0) * Math.PI / 180
  }
  const decal = (geo, map, y, opts) => { const m = add(geo, paint('#ffffff', { map, rough: 0.35, ...opts }), 0, y, 0); m.castShadow = false; return m }

  switch (p.type) {
    case 'wall': {
      const len = Math.hypot(p.bx - p.ax, p.by - p.ay), mx = (p.ax + p.bx) / 2, my = (p.ay + p.by) / 2, z = Math.max(0, floorAt(mx, my))
      group.position.set(mx, z, my)
      group.rotation.y = -Math.atan2(p.by - p.ay, p.bx - p.ax)
      box(len, p.h, 1.4, beech, 0, p.h / 2, 0, group, 0.25)
      for (const s of [-1, 1]) { cyl(0.72, 0.72, p.h, beech, s * len / 2, p.h / 2, 0); cyl(0.3, 0.3, 0.12, BRASS, s * len / 2, p.h + 0.03, 0) }
      break
    }
    case 'bank': case 'corner': {
      const s = new THREE.Shape(), z = floorAt(p.x + p.sx * p.s * 0.2, p.y + p.sy * p.s * 0.2), q = v => v * p.s
      group.position.y = z
      s.moveTo(0, 0); s.lineTo(q(p.sx), 0)
      if (p.type === 'bank') s.lineTo(0, q(p.sy))
      else for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI / 2; s.lineTo(q(p.sx) - p.sx * Math.sin(a) * p.s, q(p.sy) - p.sy * Math.cos(a) * p.s) }
      s.closePath()
      const m = add(new THREE.ExtrudeGeometry(s, { depth: BORDER - 0.02, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, BORDER - 0.02, 0), paint('#ffffff', { map: beech.map, rough: 0.45, coat: 0.55 }))
      const uv = m.geometry.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 40, uv.getY(i) / 10)
      // A brass pin, and a red felt lip where the ball bounces
      const c = p.type === 'bank' ? 0.3 : 0.14
      cyl(0.34, 0.34, 0.14, BRASS, q(p.sx * c), BORDER + 0.03, q(p.sy * c))
      const edge = p.type === 'bank' ? [[q(p.sx), 0], [0, q(p.sy)]] : Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI / 2; return [q(p.sx) - p.sx * Math.sin(a) * p.s, q(p.sy) - p.sy * Math.cos(a) * p.s] })
      if (p.type === 'bank') edge.splice(1, 0, [q(p.sx) / 2, q(p.sy) / 2])
      tube(edge.map(([x, y]) => [x, BORDER * 0.5, y]), 0.16, [RED, { rough: 0.9, coat: 0 }], group, 30)
      break
    }
    case 'post':
      lathe([[0, 4], [p.r * 0.55, 3.9], [p.r * 0.8, 3.5], [p.r * 0.55, 3.05], [p.r * 0.7, 2.9], [p.r, 2.6], [p.r, 0.3], [p.r + 0.15, 0]].reverse(), CREAM, 0, 0, 0)
      for (const y of [0.9, 1.9]) cyl(p.r + 0.03, p.r + 0.03, 0.5, y < 1 ? RED : BLUE, 0, y, 0)
      break
    case 'bumper': {
      cyl(p.r * 0.62, p.r * 0.72, 2.4, CREAM, 0, 1.2, 0)
      const band = ring(p.r - 0.35, 0.42, ['#2b2622', { rough: 0.7, coat: 0.2 }], 0, 1.1, 0)
      const cap = k.group(0, 2.2, 0)
      lathe([[0, 1.75], [p.r * 0.45, 1.62], [p.r * 0.85, 1.15], [p.r * 1.12, 0.45], [p.r * 1.14, 0.12], [p.r * 0.95, 0], [0, 0.1]].reverse(), RED, 0, 0, 0, cap)
      for (const [a, d, y, s] of [[0, 0, 1.72, 0.5], [0.4, 0.62, 1.32, 0.42], [1.7, 0.66, 1.28, 0.36], [2.9, 0.6, 1.34, 0.44], [4.1, 0.68, 1.24, 0.36], [5.2, 0.62, 1.32, 0.42]]) {
        const dot = ball(s, CREAM, Math.cos(a) * p.r * d, y, Math.sin(a) * p.r * d, cap)
        dot.scale.y = 0.35
        dot.rotation.set(Math.sin(a) * d * 0.9, 0, -Math.cos(a) * d * 0.9)
      }
      let pop = 0
      out.hit = { bumper: () => { pop = 1 } }
      out.tick = (t, now, dt) => { pop = Math.max(0, pop - dt * 4); const s = 1 + Math.sin(pop * Math.PI) * 0.22; cap.scale.set(s, 2 - s, s); band.scale.set(s, s, 1) }
      break
    }
    case 'boost': {
      box(p.len, 0.24, p.wid, BRASS, 0, 0.02, 0, group, 0.1)
      const map = texture(chevrons(RED, '#ffd95e'), { repeat: [p.len / p.wid * 1.6, 1], anisotropy: 8 })
      const m = decal(new THREE.PlaneGeometry(p.len - 0.4, p.wid - 0.4).rotateX(-Math.PI / 2), map, 0.16)
      out.tick = (t, now) => { m.material.map.offset.x = -now * 1.3 % 1 }
      break
    }
    case 'belt': {
      const map = texture(ribs(), { repeat: [p.len / 4, Math.max(1, Math.round(p.wid / 4))], anisotropy: 8 })
      const m = decal(new THREE.PlaneGeometry(p.len, p.wid).rotateX(-Math.PI / 2), map, 0.07, { rough: 0.8, coat: 0 })
      for (const s of [-1, 1]) cyl(0.26, 0.26, p.wid, STEEL, s * p.len / 2, 0, 0).rotation.x = Math.PI / 2
      for (const s of [-1, 1]) { const b = box(p.len, 0.1, 0.35, YELLOW, 0, 0.07, s * (p.wid / 2 - 0.17)); b.castShadow = false }
      out.tick = t => { m.material.map.offset.x = -(t * p.v / 4) % 1 }
      break
    }
    case 'disc': {
      ring(p.r, 0.16, BRASS, 0, 0.03, 0)
      const m = add(flat(p.r), paint('#ffffff', { map: texture(record(p.turn < 0), { anisotropy: 8 }), rough: 0.35 }), 0, 0.06, 0)
      m.castShadow = false
      cyl(0.5, 0.6, 0.18, BRASS, 0, 0.12, 0)
      out.tick = t => { m.rotation.y = -(t * p.turn) % (Math.PI * 2) }
      break
    }
    case 'jump': {
      ring(p.r + 0.15, 0.22, BRASS, 0, 0.05, 0)
      const dark = add(flat(p.r + 0.1), new THREE.MeshLambertMaterial({ color: '#2a2320' }), 0, 0.03, 0)
      dark.castShadow = false
      const plate = k.group(0, 0.1, 0)
      const spring = []
      for (let i = 0; i <= 80; i++) { const a = i / 80 * Math.PI * 2 * 4.5; spring.push([Math.cos(a) * p.r * 0.7, -i / 80 * 3, Math.sin(a) * p.r * 0.7]) }
      tube(spring, 0.17, STEEL, plate, 160)
      cyl(p.r, p.r, 0.22, '#ffffff', 0, 0.08, 0, plate)
      const face = add(flat(p.r - 0.12), paint('#ffffff', { map: texture(springFace(), { anisotropy: 8 }) }), 0, 0.2, 0, plate)
      face.castShadow = false
      let pop = 0
      out.hit = { jump: () => { pop = 1 } }
      out.tick = (t, now, dt) => { pop = Math.max(0, pop - dt * 1.6); plate.position.y = 0.1 + (pop > 0 ? Math.exp(-(1 - pop) * 5) * Math.abs(Math.cos((1 - pop) * 14)) * 2.6 : 0) }
      break
    }
    case 'teleport': {
      const i = [...new Set(C.teleports.map(o => o.id))].indexOf(p.id), colour = SPIRALS[Math.max(0, i) % SPIRALS.length]
      ring(p.r + 0.1, 0.26, BRASS, 0, 0.06, 0)
      const m = add(flat(p.r), paint('#ffffff', { map: texture(spiral(colour), { anisotropy: 8 }) }), 0, 0.07, 0)
      m.castShadow = false
      // Four little lights in the pair's colour
      for (let j = 0; j < 4; j++) { const a = j * Math.PI / 2 + Math.PI / 4; ball(0.3, colour, Math.cos(a) * (p.r + 0.75), 0.18, Math.sin(a) * (p.r + 0.75)) }
      let rush = 0
      out.hit = { teleport: () => { rush = 1 } }
      out.tick = (t, now, dt) => { rush = Math.max(0, rush - dt); m.rotation.y -= dt * (1.6 + rush * 16) }
      break
    }
    case 'magnet': {
      const rings = add(flat(p.r, 64), new THREE.MeshBasicMaterial({ map: texture(fieldLines()), transparent: true, depthWrite: false, opacity: 0.6 }), 0, 0.09, 0)
      rings.castShadow = false
      cyl(1.35, 1.5, 0.5, INK, 0, 0.25, 0)
      const bow = add(new THREE.TorusGeometry(1.55, 0.62, 14, 36, Math.PI), RED, 0, 3.3, 0)
      bow.scale.y = 1.05
      for (const s of [-1, 1]) { cyl(0.62, 0.62, 1.7, RED, s * 1.55, 2.5, 0); cyl(0.64, 0.64, 1.1, STEEL, s * 1.55, 1.15, 0) }
      out.tick = (t, now) => { const s = 1 - (now * 0.45 % 1) * 0.12; rings.scale.set(s, 1, s) }
      break
    }
    case 'oneway': {
      const w = p.wid / 2
      for (const s of [-1, 1]) { cyl(0.34, 0.4, 5.2, BRASS, 0, 2.6, s * w); ball(0.5, RED, 0, 5.4, s * w) }
      const bar = cyl(0.2, 0.2, p.wid, BRASS, 0, 4.6, 0)
      bar.rotation.x = Math.PI / 2
      const n = Math.max(2, Math.round(p.wid / 2.4)), step = p.wid / n, flaps = []
      for (let i = 0; i < n; i++) {
        const f = k.group(0, 4.6, -w + step * (i + 0.5))
        box(0.16, 4, step - 0.25, i % 2 ? CREAM : GREEN, 0, -2.2, 0, f, 0.07)
        flaps.push(f)
      }
      const arrow = add(new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texture(bigArrow()), transparent: true, depthWrite: false, opacity: 0.8 }), -3.4, 0.08, 0)
      arrow.castShadow = false
      let swing = 0
      out.pass = () => { swing = 1 }
      out.tick = (t, now, dt) => { swing = Math.max(0, swing - dt * 0.9); flaps.forEach(f => { f.rotation.z = swing > 0 ? Math.sin((1 - swing) * 13) * swing ** 2 * 1.1 + swing ** 6 * 0.9 : 0 }) }
      break
    }
    case 'switch': {
      cyl(p.r + 0.55, p.r + 0.7, 0.3, BRASS, 0, 0.12, 0)
      const knob = cyl(p.r + 0.15, p.r + 0.2, 0.7, RED, 0, 0.45, 0)
      const face = add(flat(p.r * 0.5), paint(CREAM), 0, 0.36, 0, knob)
      face.castShadow = false
      const on = paint(GREEN), off = paint(RED)
      out.tick = (t, now, dt, keys) => { const down = keys.includes(p.id); knob.position.y = near(knob.position.y, down ? 0.05 : 0.45, Math.min(1, dt * 14)); knob.material = down ? on : off }
      break
    }
    case 'gate': {
      const w = p.wid / 2, bars = k.group()
      for (const s of [-1, 1]) { box(1, 5.4, 1, beech, 0, 2.7, s * w); ball(0.6, YELLOW, 0, 5.8, s * w) }
      const n = Math.round(p.wid / 1.5)
      for (let i = 1; i < n; i++) cyl(0.24, 0.24, 4.2, i % 2 ? RED : CREAM, 0, 2.2, -w + i * p.wid / n, bars)
      for (const y of [0.8, 3.7]) box(0.5, 0.5, p.wid - 0.8, BRASS, 0, y, 0, bars)
      out.tick = (t, now, dt, keys) => { bars.position.y = near(bars.position.y, keys.includes(p.id) ? -4.5 : 0, Math.min(1, dt * 5)); bars.visible = bars.position.y > -4.3 }
      break
    }
    case 'windmill': {
      const w = p.wid / 2, g = p.gapW / 2, tower = k.group()
      const wall = paint('#ffffff', { map: texture(tinHouse(), { repeat: [1, 1] }), rough: 0.35 })
      for (const s of [-1, 1]) box(6, 5.4, w - g, wall, 0, 2.7, s * (w + g) / 2, tower, 0.2)
      box(6, 1.6, g * 2 + 0.6, CREAM, 0, 5, 0, tower)
      const arch = add(new THREE.TorusGeometry(g + 0.15, 0.24, 10, 28, Math.PI), BRASS, -3.05, 4.1, 0, tower)
      arch.rotation.y = Math.PI / 2
      for (const s of [-1, 1]) cyl(0.24, 0.24, 4.1, BRASS, -3.05, 2.05, s * (g + 0.15), tower)
      const inside = box(5.6, 0.05, g * 2 - 0.1, INK, 0, 0.1, 0, tower)
      inside.castShadow = false
      lathe([[3.6, 0], [3.3, 0.5], [2.9, 4.4], [3, 5]], CREAM, 0, 5.4, 0, tower)
      for (const y of [6.6, 9.3]) lathe([[3.45 - (y - 5.4) * 0.12, 0], [3.38 - (y - 5.4) * 0.12, 0.45]], RED, 0, y, 0, tower)
      lathe([[3.5, 0], [3.55, 0.2], [2, 2.2], [0.35, 4], [0, 4.1]], BLUE, 0, 10.4, 0, tower)
      ball(0.45, BRASS, 0, 14.7, 0, tower)
      const hub = k.group(p.front, p.hub, 0)
      const axle = cyl(0.42, 0.42, 1.9, BRASS, 0.7, 0, 0, hub)
      axle.rotation.z = Math.PI / 2
      ball(0.75, BRASS, -0.15, 0, 0, hub)
      const L = p.blade
      for (let i = 0; i < 4; i++) {
        const b = k.group(0, 0, 0, hub)
        b.rotation.x = -i * Math.PI / 2
        box(0.28, L, 0.32, beech, 0, -L / 2, 0, b, 0.08)
        box(0.12, L - 2.6, 1.7, i % 2 ? CREAM : RED, 0.05, -L / 2 - 1.1, 0.75, b, 0.05)
        for (let j = 0; j < 4; j++) box(0.2, 0.14, 1.8, beech, -0.02, -2.9 - j * (L - 3.4) / 3.2, 0.75, b, 0.05)
      }
      // Angle 0 points down and grows towards +across; see collide() in core/sim.js
      out.tick = t => { hub.rotation.x = -bladeAt(p, t) }
      break
    }
    case 'slider': {
      const z = Math.max(0, floorAt((p.ax + p.bx) / 2, (p.ay + p.by) / 2)), a = Math.atan2(p.dy, p.dx), len = Math.hypot(p.bx - p.ax, p.by - p.ay)
      group.position.set(0, z, 0)
      const track = k.group((p.ax + p.bx) / 2, 0, (p.ay + p.by) / 2)
      track.rotation.y = -a
      for (const s of [-1, 1]) box(len + 6.4, 0.16, 0.22, STEEL, 0, 0.14, s * 0.95, track, 0.05).castShadow = false
      for (let x = -len / 2 - 2.6; x <= len / 2 + 2.6; x += 1.3) box(0.5, 0.1, 2.9, beech, x, 0.06, 0, track, 0.04).castShadow = false
      const loco = k.group()
      loco.rotation.y = -a
      locomotive(kit(loco, paint, shadows))
      const wheels = loco.children.filter(o => o.userData.wheel)
      out.tick = t => { const s = sliderAt(p, t); loco.position.set(s.x, 0.2, s.y); wheels.forEach(w => { w.rotation.y = -((s.x - p.ax) * p.dx + (s.y - p.ay) * p.dy) / w.userData.wheel }) }
      break
    }
    case 'loop': {
      const R = p.rc + 1, at = (a, side) => [Math.sin(a) * R, R * (1 - Math.cos(a)), p.shift * a / (Math.PI * 2) + side]
      const N = 72, strip = [], idx = [], uv = []
      for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; for (const s of [-1.45, 1.45]) { strip.push(...at(a, s).map((v, j) => (j === 1 ? v + 0.02 : v))); uv.push(i / N * 14, s > 0 ? 1 : 0) } if (i) { const q = i * 2; idx.push(q - 2, q - 1, q, q, q - 1, q + 1) } }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3))
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      geo.setIndex(idx)
      geo.computeVertexNormals()
      const lane = paint('#ffffff', { map: texture(loopLane(), { repeat: [1, 1], anisotropy: 8 }) }).clone()
      lane.side = THREE.DoubleSide
      add(geo, lane)
      for (const s of [-1.55, 1.55]) tube(Array.from({ length: 49 }, (_, i) => { const a = i / 48 * Math.PI * 2, [x, y, z] = at(a, s); return [x - Math.sin(a) * 0.25, y + Math.cos(a) * 0.25, z] }), 0.2, BRASS, group, 120)
      for (const s of [-1, 1]) { // supports
        const [, , z0] = at(Math.PI, 0), foot = z0 + s * 2.6
        tube([[s * 0.2, 2 * R, z0 + s * 1.6], [s * 0.6, R * 1.2, foot], [s * 1.2, 0, foot]], 0.2, [INK], group, 30)
        cyl(0.55, 0.65, 0.25, BRASS, s * 1.2, 0.1, foot)
      }
      for (const [along, side] of [[-1.7, p.shift], [1.7, 0]]) box(0.6, BORDER, 3.8, beech, along, BORDER / 2, side)
      break
    }
  }
  return out
}

function locomotive ({ add, box, cyl, ball }) {
  box(7, 0.5, 2.6, INK, 0, 0.95, 0)
  const boiler = cyl(1.05, 1.05, 3.9, RED, 1.1, 2.15, 0)
  boiler.rotation.z = Math.PI / 2
  for (const x of [-0.3, 1.3, 2.8]) { const b = cyl(1.09, 1.09, 0.2, BRASS, x, 2.15, 0); b.rotation.z = Math.PI / 2 }
  box(2.3, 2.6, 2.7, BLUE, -2.1, 2.4, 0)
  box(2.8, 0.35, 3.1, CREAM, -2.1, 3.85, 0)
  for (const s of [-1, 1]) box(1.1, 0.95, 0.1, YELLOW, -2.1, 2.9, s * 1.33)
  cyl(0.45, 0.3, 1.4, INK, 2.3, 3.7, 0)
  cyl(0.62, 0.45, 0.4, BRASS, 2.3, 4.45, 0)
  ball(0.42, BRASS, 0.7, 3.25, 0)
  const lamp = cyl(0.45, 0.45, 0.4, YELLOW, 3.15, 2.5, 0)
  lamp.rotation.z = Math.PI / 2
  for (const [x, r] of [[-2.1, 0.85], [0.2, 0.7], [2, 0.7]]) for (const s of [-1, 1]) {
    const w = cyl(r, r, 0.35, YELLOW, x, r - 0.05, s * 1.35)
    w.rotation.x = Math.PI / 2
    w.userData.wheel = r
    for (let i = 0; i < 3; i++) { const m = box(r * 1.7, 0.4, 0.16, RED, 0, 0, 0, w, 0.05); m.rotation.y = i * Math.PI / 3 }
  }
}

// ---- Decoration beside the course ----------------------------------------------------

export function buildDecor (d, { paint, shadows }) {
  const g = new THREE.Group(), { box, cyl, ball, lathe, ring, add } = kit(g, paint, shadows)
  g.position.set(d.at[0] * CELL, TABLE, d.at[1] * CELL)
  g.rotation.y = -(d.angle || 0) * Math.PI / 180
  g.scale.setScalar(d.scale || 1)
  const wood = '#b98148'
  switch (d.kind) {
    case 'baum':
      cyl(1.9, 2.1, 0.5, GREEN, 0, 0.25, 0); cyl(0.42, 0.5, 3, wood, 0, 2, 0)
      ball(2.3, '#5da04c', 0, 5, 0); ball(1.6, '#6fb158', 1, 6.2, 0.5)
      for (const [x, y, z] of [[1.6, 4.6, 1.5], [-1.2, 5.4, 1.9], [0.2, 6.6, 2]]) ball(0.4, RED, x, y, z)
      break
    case 'tanne':
      cyl(1.7, 1.9, 0.5, wood, 0, 0.25, 0); cyl(0.4, 0.4, 1.4, wood, 0, 1.1, 0)
      for (const [y, r, h] of [[2.7, 2.3, 2.6], [4.4, 1.8, 2.4], [6, 1.25, 2.2]]) cyl(0.05, r, h, '#3e8255', 0, y, 0)
      ball(0.35, YELLOW, 0, 7.3, 0)
      break
    case 'haus':
      box(5, 4, 4.4, CREAM, 0, 2, 0)
      for (const s of [-1, 1]) { const r = box(3.6, 0.4, 5, RED, s * 1.35, 4.9, 0); r.rotation.z = -s * 0.75 }
      add(new THREE.CylinderGeometry(0.01, 2.5, 2.1, 4, 1).rotateY(Math.PI / 4).scale(1.42, 1, 1.24), paint(CREAM), 0, 5, 0)
      box(1.2, 2.2, 0.2, GREEN, 0, 1.2, 2.2)
      for (const s of [-1, 1]) box(1, 1, 0.2, BLUE, s * 1.6, 2.5, 2.2)
      box(0.8, 1.8, 0.8, wood, 1.4, 5.8, -0.8)
      break
    case 'blume': {
      const c = [RED, YELLOW, '#d77fa1', CREAM][Math.floor(Math.abs(d.at[0] * 7 + d.at[1] * 3)) % 4]
      cyl(0.22, 0.22, 4, GREEN, 0, 2, 0)
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, m = ball(0.75, c, Math.cos(a) * 1.05, 4.2, Math.sin(a) * 1.05); m.scale.y = 0.45 }
      ball(0.65, YELLOW, 0, 4.4, 0)
      const l = ball(0.8, GREEN, 0.8, 1.6, 0); l.scale.set(1.2, 0.3, 0.6)
      cyl(1.1, 1.3, 0.4, wood, 0, 0.2, 0)
      break
    }
    case 'busch': for (const [x, z, r] of [[0, 0, 1.7], [1.7, 0.4, 1.3], [-1.6, 0.3, 1.35]]) ball(r, '#569a4a', x, r * 0.7, z); break
    case 'knopf': {
      const c = [BLUE, RED, YELLOW, GREEN][Math.floor(Math.abs(d.at[0] * 5 + d.at[1])) % 4]
      lathe([[0, 0], [1.9, 0], [2, 0.35], [1.9, 0.75], [1.5, 0.7], [1.4, 0.5], [0, 0.5]], c, 0, 0, 0)
      for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) cyl(0.2, 0.2, 0.1, INK, x, 0.5, z)
      break
    }
    case 'kreisel': {
      const t = new THREE.Group(); g.add(t); t.rotation.z = 0.5; t.position.y = 0.4
      const q = kit(t, paint, shadows)
      q.lathe([[0, 0], [0.3, 0.3], [2.4, 2.1], [2.5, 2.5], [2.2, 2.9], [0.6, 3.6], [0.3, 4], [0.3, 5], [0, 5.1]], BLUE, 0, 0, 0)
      q.ring(2.45, 0.2, YELLOW, 0, 2.45, 0); q.ring(1.7, 0.16, RED, 0, 3.1, 0)
      break
    }
    case 'fass': lathe([[0, 0], [1.5, 0], [1.9, 1.8], [1.5, 3.6], [0, 3.6]], wood, 0, 0, 0); for (const y of [0.7, 2.9]) ring(1.72, 0.13, BRASS, 0, y, 0); break
    case 'ente':
      for (const [x, y, z, r, s] of [[0, 1.5, 0, 1.9, [1.25, 0.8, 0.9]], [1.7, 3.4, 0, 1.15, [1, 1, 0.95]]]) ball(r, YELLOW, x, y, z).scale.set(...s)
      ball(0.55, '#e0752a', 2.9, 3.3, 0).scale.set(1.2, 0.45, 1); ball(1, YELLOW, -2, 2.2, 0).scale.set(1, 0.6, 0.6)
      for (const s of [-1, 1]) ball(0.2, INK, 2.3, 3.8, s * 0.72)
      break
    case 'eis':
      cyl(1.25, 0.15, 3.8, '#d99a4e', 0, 2.5, 0); ball(1.4, '#f0a9b8', 0, 5, 0); ball(1.2, CREAM, 0.1, 6.6, 0); ball(0.45, RED, 0.2, 7.9, 0); cyl(1.2, 1.4, 0.9, wood, 0, 0.45, 0)
      break
    case 'pilz': cyl(0.7, 0.9, 2.2, CREAM, 0, 1.1, 0); lathe([[2, 0], [1.9, 0.5], [1.2, 1.4], [0, 1.8]], RED, 0, 2, 0); for (const [x, y, z] of [[0, 3.75, 0], [1.1, 3.2, 0.6], [-0.9, 3.25, 0.8], [0.1, 3.2, -1.2]]) ball(0.28, CREAM, x, y, z); break
    case 'zaun': for (let i = -2; i <= 2; i++) box(0.9, 3, 0.35, CREAM, i * 1.35, 1.5, 0); for (const y of [0.9, 2.1]) box(6.6, 0.4, 0.3, CREAM, 0, y, -0.3); break
    case 'kegel': lathe([[0, 0], [0.8, 0], [1.05, 1.2], [0.8, 2.5], [0.4, 3.2], [0.45, 3.6], [0.7, 4.2], [0.5, 4.9], [0, 5.1]], CREAM, 0, 0, 0); ring(0.44, 0.14, RED, 0, 3.3, 0); break
  }
  return g
}

// ---- Painted faces ---------------------------------------------------------------------

const face = (size, draw) => { const [c, g] = canvas(size, size); g.translate(size / 2, size / 2); draw(g, size / 2); return c }

function record (left) {
  return face(512, (g, r) => {
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#f3e6c6' : '#d98a2b'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, i * Math.PI / 6, (i + 1) * Math.PI / 6); g.fill() }
    g.strokeStyle = '#7c3d12'; g.lineWidth = 9
    for (const q of [0.95, 0.38]) { g.beginPath(); g.arc(0, 0, r * q, 0, 7); g.stroke() }
    g.fillStyle = '#7c3d12'
    for (let i = 0; i < 3; i++) { // which way it turns
      g.save(); g.rotate(i * 2.0944); if (left) g.scale(1, -1)
      g.beginPath(); g.arc(0, 0, r * 0.72, -0.5, 0.35); g.arc(0, 0, r * 0.62, 0.35, -0.5, true); g.fill()
      g.translate(Math.cos(0.35) * r * 0.67, Math.sin(0.35) * r * 0.67); g.rotate(0.35 + Math.PI / 2)
      g.beginPath(); g.moveTo(-4, -44); g.lineTo(56, 0); g.lineTo(-4, 44); g.fill(); g.restore()
    }
  })
}
function springFace () {
  return face(256, (g, r) => {
    g.fillStyle = YELLOW; g.fillRect(-r, -r, 2 * r, 2 * r)
    g.strokeStyle = INK; g.lineWidth = 14; g.beginPath(); g.arc(0, 0, r * 0.86, 0, 7); g.stroke()
    g.fillStyle = INK
    for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); g.beginPath(); g.moveTo(0, -r * 0.74); g.lineTo(r * 0.3, -r * 0.3); g.lineTo(-r * 0.3, -r * 0.3); g.fill(); g.restore() }
    g.fillStyle = RED; g.beginPath(); g.arc(0, 0, r * 0.2, 0, 7); g.fill()
  })
}
function fieldLines () {
  return face(512, (g, r) => { for (let i = 1; i <= 5; i++) { g.strokeStyle = `rgba(200,40,30,${1.05 - i * 0.16})`; g.lineWidth = 8; g.setLineDash([26, 18]); g.beginPath(); g.arc(0, 0, r * i / 5.1, 0, 7); g.stroke() } })
}
function bigArrow () {
  return face(256, (g, r) => { g.fillStyle = CREAM; g.beginPath(); g.moveTo(-r * 0.7, -r * 0.28); g.lineTo(r * 0.1, -r * 0.28); g.lineTo(r * 0.1, -r * 0.7); g.lineTo(r * 0.8, 0); g.lineTo(r * 0.1, r * 0.7); g.lineTo(r * 0.1, r * 0.28); g.lineTo(-r * 0.7, r * 0.28); g.fill() })
}
function tinHouse () {
  const [c, g] = canvas(256, 256)
  g.fillStyle = '#f0dfba'; g.fillRect(0, 0, 256, 256)
  g.fillStyle = '#c96f3f'
  for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) if ((x * 3 + y * 5) % 7 < 4) g.fillRect(x * 44 + (y % 2) * 22, y * 32 + 3, 40, 26)
  return c
}
function loopLane () {
  const [c, g] = canvas(64, 128)
  g.fillStyle = '#e2762c'; g.fillRect(0, 0, 64, 128)
  g.fillStyle = '#f6ecd6'; g.fillRect(0, 52, 34, 24)
  g.fillStyle = '#a94c14'; g.fillRect(0, 0, 64, 9); g.fillRect(0, 119, 64, 9)
  return c
}
