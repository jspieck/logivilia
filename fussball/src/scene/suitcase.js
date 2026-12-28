// The open travel suitcase the pitch lies in, with the score on wooden blocks
// on a shelf in front of the lid.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { texture } from './util.js'
import { leather, lining, wood, brandLabel, postcard, blockFace } from './textures.js'
import { caseSize, TOP, RIM, WALL, SHELF } from './case.js'
import { TEAM } from './figures.js'

const BLOCK = 5
const shape = (x, y0, y1, r) => {
  const s = new THREE.Shape()
  s.moveTo(-x + r, y0); s.lineTo(x - r, y0); s.absarc(x - r, y0 + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x, y1 - r); s.absarc(x - r, y1 - r, r, 0, Math.PI / 2, false)
  s.lineTo(-x + r, y1); s.absarc(-x + r, y1 - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(-x, y0 + r); s.absarc(-x + r, y0 + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}
const frame = (x, y0, y1, t, r) => { const s = shape(x + t, y0 - t, y1 + t, r + t); s.holes.push(shape(x, y0, y1, r)); return s }

export function buildSuitcase (level, paint, tall) {
  const size = caseSize(tall), { x: X, front, back, mid, depth } = size
  const group = new THREE.Group()
  const shadows = level.shadowLights > 0
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = shadows
    parent.add(m)
    return m
  }
  const soft = (w, h, d, r, mat, x, y, z, parent) => add(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z, parent)
  const skin = paint('#ffffff', { map: texture(leather('#a3592b'), { repeat: [1 / 22, 1 / 22], anisotropy: 8 }), rough: 0.5, coat: 0.25 })
  const edge = paint('#6b3519', { rough: 0.5, coat: 0.3 })
  const brass = paint('#d3a64f', { rough: 0.25, metal: 1 })
  const cloth = paint('#ffffff', { map: texture(lining(), { repeat: [1 / 14, 1 / 14], anisotropy: 8 }), rough: 1, coat: 0 })

  // Walls: a rounded frame standing up. Extruding goes along z, so lay it down.
  const lay = (geo, mat, y, parent = group) => { const m = add(geo, mat, 0, y, 0, parent); m.rotation.x = -Math.PI / 2; return m }
  const wall = new THREE.ExtrudeGeometry(frame(X, -front, -back, WALL, 1.6), { depth: RIM - 1, bevelEnabled: false, curveSegments: 12 })
  lay(wall, skin, 0.3)
  const rim = (y, h, parent = group, out = 0.22, f = [-front, -back]) => lay(new THREE.ExtrudeGeometry(frame(X + 0.02, f[0], f[1], WALL + out, 1.6), { depth: h, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2, bevelOffset: -0.12, curveSegments: 12 }), edge, y, parent)
  rim(RIM - 1.1, 0.9)
  rim(0.1, 0.7)
  // Bottom with lining; pitch and shelf stand on it
  const bottom = add(new THREE.PlaneGeometry(1, 1), cloth, 0, TOP - 3, mid)
  bottom.geometry.dispose()
  bottom.geometry = new THREE.ShapeGeometry(shape(X, -depth / 2, depth / 2, 1.6))
  bottom.rotation.x = -Math.PI / 2
  bottom.castShadow = false
  // Metal corners
  for (const sx of [-1, 1]) for (const [z, sz] of [[front, 1], [back, -1]]) for (const y of [1.1, RIM - 1.2]) {
    const c = soft(4.4, 2.6, 4.4, 0.9, brass, sx * (X + WALL - 1.75), y, z + sz * (WALL - 1.75))
    c.scale.y = 0.92
  }
  // Handle and latches on the front
  const fz = front + WALL
  for (const s of [-1, 1]) {
    const lx = s * X * 0.62
    soft(4, 3.2, 0.6, 0.25, brass, lx, 6.3, fz + 0.3)
    soft(2, 3.8, 0.7, 0.3, brass, lx, 7.4, fz + 0.65)
    add(new THREE.SphereGeometry(0.42, 16, 12), edge, lx, 5.7, fz + 0.75)
    soft(2.6, 2.2, 0.8, 0.3, brass, s * 5.6, 6, fz + 0.4)
  }
  const grip = new THREE.CatmullRomCurve3([[-5.6, 6, 0.8], [-5, 4.6, 2], [-3, 3.9, 2.5], [3, 3.9, 2.5], [5, 4.6, 2], [5.6, 6, 0.8]].map(([x, y, z]) => new THREE.Vector3(x, y, fz + z)))
  add(new THREE.TubeGeometry(grip, 40, 0.75, 12), edge)

  // ---- Lid --------------------------------------------------------------------
  const lid = new THREE.Group()
  lid.position.set(0, RIM - 0.4, back - WALL)
  lid.rotation.x = -size.lean
  group.add(lid)
  const L = size.lid, DEEP = 5.4
  const pan = add(new THREE.ExtrudeGeometry(frame(X, 0.6, L, WALL, 1.6), { depth: DEEP, bevelEnabled: false, curveSegments: 12 }), skin, 0, 0, -DEEP, lid)
  pan.receiveShadow = shadows
  add(new THREE.ExtrudeGeometry(frame(X + 0.02, 0.6, L, WALL + 0.22, 1.6), { depth: 0.8, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2, bevelOffset: -0.12, curveSegments: 12 }), edge, 0, 0, -0.7, lid)
  soft(2 * X + 2 * WALL, L, 0.8, 0.3, skin, 0, L / 2 + 0.3, -DEEP, lid)
  const inside = add(new THREE.ShapeGeometry(shape(X, 0.6, L, 1.6)), cloth, 0, 0, -DEEP + 0.45, lid)
  inside.castShadow = false
  // Gathered pocket with an elastic band
  const ph = tall ? 9 : 12
  const pocketGeo = new THREE.PlaneGeometry(2 * X - 0.6, ph, 160, 6), p = pocketGeo.attributes.position
  for (let i = 0; i < p.count; i++) { const v = p.getY(i) / ph + 0.5, x = p.getX(i); p.setZ(i, 0.55 + Math.sin(v * Math.PI) * 0.7 + Math.sin(x * 2.6 + Math.sin(x)) * 0.2 * (0.4 + v)) }
  pocketGeo.computeVertexNormals()
  const pocketMat = paint('#b9543f', { rough: 1, coat: 0 })
  add(pocketGeo, pocketMat, 0, ph / 2 + 0.8, -DEEP + 0.5, lid)
  soft(2 * X - 0.4, 1, 0.5, 0.2, paint('#f0e2c4', { rough: 0.9, coat: 0 }), 0, ph + 0.7, -DEEP + 1.35, lid)
  // The maker's label and two postcards behind the pocket
  const card = (w, h, map, x, y, z, turn) => { const m = add(new THREE.BoxGeometry(w, h, 0.12), [0, 1, 2, 3, 5].reduce((a, i) => { a[i] = paint('#efe3c8', { rough: 0.9, coat: 0 }); return a }, []), x, y, z, lid); m.material[4] = paint('#ffffff', { map, rough: 0.7, coat: 0.15 }); m.rotation.z = turn; return m }
  const lw = tall ? 21 : 32
  const ly = tall ? 19 : 24.5
  card(lw, lw / 2, texture(brandLabel(), { anisotropy: 8 }), 0, ly, -DEEP + 0.6, 0)
  if (!tall) {
    card(11.5, 7.7, texture(postcard(0), { anisotropy: 8 }), -25.5, 16.6, -DEEP + 0.75, 0.13)
    card(11.5, 7.7, texture(postcard(1), { anisotropy: 8 }), 25.8, 16.2, -DEEP + 0.75, -0.1)
  }
  // Straps that hold the lid
  for (const s of [-1, 1]) {
    const from = new THREE.Vector3(s * (X - 0.2), L * 0.42, -0.6).applyEuler(lid.rotation).add(lid.position)
    const to = new THREE.Vector3(s * (X + 0.2), RIM - 0.6, back + L * 0.27)
    const len = from.distanceTo(to), m = add(new THREE.BoxGeometry(0.22, 0.95, len), edge, 0, 0, 0)
    m.position.copy(from).lerp(to, 0.5)
    m.lookAt(to)
  }

  // ---- Shelf with the score ------------------------------------------------------
  const shelfZ = back + SHELF / 2 - 0.1
  const board = texture(wood(1024, 128, { seed: 23, base: '#d3a165', dark: '#8f5f30', light: '#f0cb92' }), { anisotropy: 8 })
  const beech = paint('#ffffff', { map: board, rough: 0.45, coat: 0.5 })
  soft(2 * X - 0.4, 2.9, SHELF - 0.7, 0.25, beech, 0, TOP - 1.5, shelfZ)
  soft(2 * X - 0.4, 0.7, 0.6, 0.2, beech, 0, TOP + 0.3, back + SHELF - 0.8)

  const faces = new Map()
  const face = (text, color) => {
    const key = text + color
    if (!faces.has(key)) faces.set(key, paint('#ffffff', { map: texture(blockFace(text, color), { anisotropy: 8 }), rough: 0.55, coat: 0.35 }))
    return faces.get(key)
  }
  const blockGeo = new RoundedBoxGeometry(BLOCK, BLOCK, BLOCK, 4, 0.38)
  const block = (x, turn, sides) => {
    const holder = new THREE.Group()
    holder.position.set(x, TOP + BLOCK / 2, shelfZ - 0.2)
    holder.rotation.y = turn
    group.add(holder)
    return Object.assign(add(blockGeo, sides, 0, 0, 0, holder), { holder })
  }
  // Six sides: +x -x +y -y +z(front) -z
  const spread = tall ? 5.6 : 6.6
  const score = [0, 1].map(t => {
    const color = TEAM[t].main, star = face('*', color)
    const b = block((t ? 1 : -1) * spread, t ? -0.1 : 0.09, [star, star, star, star, face('0', color), star])
    // Rolls a new number to the front: sets the bottom side, then turns.
    b.show = n => { b.rotation.x = 0; b.material = b.material.slice(); b.material[2] = star; b.material[4] = face(String(n), color) }
    b.prepare = n => { b.material = b.material.slice(); b.material[2] = face(String(n), color) }
    return b
  })
  // Small pillars of coloured blocks as decoration between and beside
  const little = (x, z, s, color, turn, y = 0) => { const m = add(new RoundedBoxGeometry(s, s, s, 3, 0.25), paint(color, { rough: 0.5, coat: 0.3 }), x, TOP + y + s / 2, shelfZ + z); m.rotation.y = turn; return m }
  little(0, 0, 1.7, '#e6ad3a', 0.4); little(0, 0, 1.7, '#e6ad3a', 0.1, 1.7).scale.setScalar(0.85)
  const out = X - 4
  if (!tall) {
    little(-out, 0, 3.4, '#e6ad3a', 0.25); little(-out + 4.4, 0.3, 3.4, '#4c8a5e', -0.12); little(-out + 2.1, 0.1, 3.4, '#c8432e', 0.1, 3.4)
    little(out, 0, 3.4, '#3f7fb0', -0.3); little(out - 4.3, 0.2, 3.4, '#e6ad3a', 0.15)
  } else { little(-out + 0.4, 0, 3, '#4c8a5e', 0.25); little(out - 0.4, 0, 3, '#e6ad3a', -0.3) }

  // Odds and ends in the corners beside the goals (those never turn)
  const gx = tall ? [-11, 11] : [-31.2, 31.2], gz = tall ? [-31.2, 31.2] : [-11, 11]
  const y = TOP - 3
  const marble = (x, z, r, color) => add(new THREE.SphereGeometry(r, 24, 18), paint(color, { rough: 0.06, coat: 1 }), x, y + r, z)
  const spare = new THREE.Group()
  spare.position.set(gx[0], y + 0.4, gz[1]); spare.rotation.set(Math.PI / 2, 0, tall ? 1.3 : 0.4)
  group.add(spare)
  add(new THREE.CylinderGeometry(0.26, 0.26, 4.4, 14), brass, 0, 0, 0, spare)
  for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.85, 0.24, 12, 30), brass, s * 0.95, 2.5, 0, spare)
  marble(gx[1] - 0.6, gz[1] - 1.8, 1.3, '#2f8f86'); marble(gx[1] + 0.9, gz[1] + 0.6, 1.1, '#cf6a2a'); marble(gx[1] - 1, gz[1] + 1.6, 0.95, '#7c4a97')
  for (const [i, c] of ['#c8432e', '#3f7fb0', '#e6ad3a', '#4c8a5e'].entries()) { const m = add(new THREE.CylinderGeometry(1.15, 1.15, 0.5, 28), paint(c, { rough: 0.35 }), gx[0] + (i % 2) * 1.3 - 0.6, y + 0.3 + i * 0.42, gz[0] + (i - 1.5) * 0.5); m.rotation.x = 0.06 * i }
  soft(tall ? 5 : 3.4, 1.6, tall ? 3.4 : 5, 0.15, paint('#d9b06b', { rough: 0.9, coat: 0 }), gx[1], y + 0.85, gz[0])
  soft(tall ? 5.05 : 1.6, 0.9, tall ? 1.6 : 5.05, 0.05, paint('#c23f2d', { rough: 0.8, coat: 0 }), gx[1], y + 1.25, gz[0])
  return { group, score, size }
}
