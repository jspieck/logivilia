// The four players: tin wind-up animals, built from painted shapes. They look
// towards +z. Adapted from ../fussball, each in a colour of its own here.
import * as THREE from 'three'
import { canvas, texture } from './util.js'

export const FIGURES = [
  { key: 'fuchs', name: 'Fuchs', main: '#c8372a', deep: '#7d1d1a', ball: '#d8392b', mark: '#f8efdb', number: '1' },
  { key: 'dachs', name: 'Dachs', main: '#2f6fb0', deep: '#183f6d', ball: '#2f74c0', mark: '#f8efdb', number: '2' },
  { key: 'hase', name: 'Hase', main: '#e3a21f', deep: '#8a5a10', ball: '#f2b01e', mark: '#7c3d12', number: '3' },
  { key: 'frosch', name: 'Frosch', main: '#f1e8d4', deep: '#3b4a57', ball: '#f7f2e6', mark: '#2c3a4a', number: '4', line: '#4c8c3f' }
]
const CREAM = '#f6ecd6', BLACK = '#17130f'

export function painter (level, env) {
  const known = new Map()
  return (color, { rough = 0.38, metal = 0, map = null, coat = 0.9 } = {}) => {
    const key = [color, rough, metal, map?.uuid, coat].join()
    if (!known.has(key)) {
      known.set(key, !level.lit
        ? new THREE.MeshLambertMaterial({ color, map })
        : level.ao
          ? new THREE.MeshPhysicalMaterial({ color, map, roughness: rough, metalness: metal, clearcoat: coat, clearcoatRoughness: 0.16, envMap: env, envMapIntensity: 0.9 })
          : new THREE.MeshStandardMaterial({ color, map, roughness: rough * 0.8, metalness: metal, envMap: env, envMapIntensity: 0.9 }))
    }
    return known.get(key)
  }
}

function jersey (team, number) {
  const [c, g] = canvas(1024, 256)
  g.fillStyle = team.main
  g.fillRect(0, 0, 1024, 256)
  g.fillStyle = team.main === '#f1e8d4' ? team.deep : CREAM
  for (let i = 0; i < 8; i++) g.fillRect(i * 128 + 40, 0, 48, 256)
  g.fillStyle = team.deep
  g.fillRect(0, 196, 1024, 60) // shorts
  g.fillRect(0, 0, 1024, 16)
  g.fillStyle = '#d5a550'
  g.fillRect(0, 190, 1024, 7)
  g.fillStyle = CREAM
  g.beginPath(); g.ellipse(512, 104, 66, 66, 0, 0, 7); g.fill()
  g.lineWidth = 7; g.strokeStyle = team.deep; g.stroke()
  g.fillStyle = team.deep
  g.font = '400 92px "Alfa Slab One", Georgia, serif'
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(number, 512, 110)
  const t = texture(c, { repeat: [1, 1], anisotropy: 8 })
  t.offset.x = 0.5 // the lathe's seam goes to the back
  return t
}

export function buildFigure (team, paint, shadows) {
  const { key, number } = team
  const root = new THREE.Group(), toy = new THREE.Group(), head = new THREE.Group()
  root.add(toy); toy.add(head)
  const add = (geo, mat, x, y, z, parent = toy) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = shadows
    parent.add(m)
    return m
  }
  const ball = new THREE.SphereGeometry(1, 28, 20)
  const blob = (color, x, y, z, rx, ry, rz, parent = head, opts) => {
    const m = add(ball, typeof color === 'string' ? paint(color, opts) : color, x, y, z, parent)
    m.scale.set(rx, ry, rz)
    return m
  }
  const lathe = (pts, mat, parent = toy) => add(new THREE.LatheGeometry(new THREE.CatmullRomCurve3(pts.map(([r, y]) => new THREE.Vector3(r, y, 0))).getPoints(30).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)), 40), mat, 0, 0, 0, parent)
  const eye = (x, y, z, r = 0.27) => {
    blob(BLACK, x, y, z, r, r * 1.25, r * 0.8, head, { rough: 0.1 })
    blob('#ffffff', x - r * 0.25, y + r * 0.5, z + r * 0.65, r * 0.3, r * 0.3, r * 0.2)
  }
  const brass = paint('#d0a04a', { rough: 0.24, metal: 1 })

  // Stand in the player's colour, the same as the ball
  add(new THREE.CylinderGeometry(2.35, 2.5, 0.5, 48), paint(team.main), 0, 0.3, 0, root)
  const ring = add(new THREE.TorusGeometry(2.4, 0.13, 10, 56), brass, 0, 0.52, 0, root)
  ring.rotation.x = Math.PI / 2

  const fur = { fuchs: '#d9661f', hase: '#a57a50', dachs: '#6f6a68', frosch: '#5a9a35' }[key]
  const wide = key === 'dachs' ? 1.16 : key === 'hase' ? 0.92 : 1
  // Shirt and shorts
  const body = lathe([[0.7, 1.05], [1.55, 1.2], [2, 2], [1.95, 3], [1.55, 4.1], [1, 4.75], [0.6, 4.9]], paint('#ffffff', { map: jersey(team, number) }))
  body.scale.set(wide, 1, wide)
  // Feet and arms
  for (const s of [-1, 1]) {
    const foot = blob(key === 'frosch' ? fur : BLACK, s * 0.95, 0.85, 0.65, key === 'frosch' ? 0.85 : 0.62, 0.36, key === 'frosch' ? 1.35 : 1.05, toy)
    foot.rotation.y = s * 0.2
    const arm = add(new THREE.CapsuleGeometry(0.42, 1.25, 8, 16), paint(team.main), s * 1.95 * wide, 3.1, 0.25)
    arm.rotation.set(-0.5, 0, s * 0.55)
    blob(fur, s * 2.42 * wide, 2.35, 0.75, 0.48, 0.48, 0.48, toy)
  }
  // The key
  const key3d = new THREE.Group()
  key3d.position.set(0, 3.1, -1.75 * wide)
  toy.add(key3d)
  add(new THREE.CylinderGeometry(0.19, 0.19, 1.5, 14), brass, 0, 0, -0.6, key3d).rotation.x = Math.PI / 2
  for (const s of [-1, 1]) {
    const loop = add(new THREE.TorusGeometry(0.72, 0.2, 12, 30), brass, s * 0.8, 0, -1.5, key3d)
    loop.scale.y = 0.85
  }

  head.position.y = key === 'frosch' ? 5.6 : 6.1
  if (key === 'fuchs') {
    blob(fur, 0, 0, 0, 1.85, 1.6, 1.65)
    for (const s of [-1, 1]) {
      blob(CREAM, s * 0.92, -0.5, 0.72, 0.98, 0.82, 0.95)
      const ear = new THREE.Group()
      ear.position.set(s * 1.08, 0.95, -0.15)
      ear.rotation.set(-0.08, 0, -s * 0.22)
      head.add(ear)
      // One profile cut in two, so the black tip continues the ear
      const part = (color, pts, z, k) => { const m = lathe(pts, paint(color), ear); m.scale.set(k, k, k * 0.42); m.position.z = z }
      part(fur, [[0.95, 0], [0.86, 0.5], [0.62, 1.1], [0.42, 1.5]], 0, 1)
      part(BLACK, [[0.42, 1.5], [0.24, 1.85], [0.07, 2.12], [0, 2.18]], 0, 1)
      part('#f0d9b8', [[0.95, 0], [0.8, 0.6], [0.45, 1.3], [0, 1.95]], 0.2, 0.68)
      eye(s * 0.72, 0.36, 1.42)
    }
    blob(CREAM, 0, -0.52, 1.6, 0.62, 0.42, 1.1)
    blob(fur, 0, -0.2, 1.65, 0.58, 0.46, 1.15)
    blob(BLACK, 0, -0.1, 2.78, 0.3, 0.26, 0.24, head, { rough: 0.15 })
    const tail = new THREE.Group()
    tail.position.set(0.9, 1.4, -1.5)
    tail.rotation.set(-0.85, 0, -0.55)
    toy.add(tail)
    lathe([[0.25, 0], [0.6, 0.8], [1.02, 2.2], [0.95, 3.2]], paint(fur), tail)
    lathe([[0.95, 3.2], [0.72, 3.95], [0.3, 4.6], [0, 4.85]], paint(CREAM), tail)
  }
  if (key === 'hase') {
    blob(fur, 0, 0, 0, 1.45, 1.42, 1.55)
    for (const s of [-1, 1]) {
      const ear = new THREE.Group()
      ear.position.set(s * 0.62, 1, -0.35)
      ear.rotation.set(-0.12, -s * 0.2, -s * 0.17)
      head.add(ear)
      blob(fur, 0, 1.75, 0, 0.55, 2.15, 0.27, ear)
      blob('#d99a8a', 0, 1.7, 0.13, 0.36, 1.75, 0.19, ear)
      blob(BLACK, 0, 3.45, -0.02, 0.33, 0.5, 0.25, ear)
      blob(CREAM, s * 0.4, -0.45, 1.2, 0.55, 0.46, 0.55)
      blob(CREAM, s * 0.98, 0.32, 0.98, 0.42, 0.48, 0.36)
      eye(s * 0.98, 0.34, 1.2, 0.3)
    }
    blob('#c9736a', 0, -0.12, 1.68, 0.25, 0.18, 0.18)
    add(new THREE.BoxGeometry(0.46, 0.5, 0.14), paint('#fffaf0'), 0, -0.98, 1.42, head)
    blob(CREAM, 0, 1.5, -1.95, 0.75, 0.75, 0.7, toy)
  }
  if (key === 'dachs') {
    blob(CREAM, 0, 0, 0, 1.75, 1.45, 1.75)
    blob(CREAM, 0, -0.32, 1.5, 0.78, 0.62, 1.2)
    blob(fur, 0, 0.05, -0.75, 1.72, 1.45, 1.2)
    for (const s of [-1, 1]) {
      const stripe = blob(BLACK, s * 0.82, 0.3, 0.42, 0.52, 1.06, 1.55)
      stripe.rotation.y = -s * 0.24
      blob(CREAM, s * 1.32, 1.12, -0.45, 0.55, 0.52, 0.32)
      blob(BLACK, s * 1.3, 1.08, -0.33, 0.38, 0.36, 0.3)
      blob('#ffffff', s * 0.72, 0.42, 1.86, 0.2, 0.22, 0.12)
      blob('#2b1a10', s * 0.72, 0.42, 1.93, 0.13, 0.16, 0.1, head, { rough: 0.1 })
    }
    blob(BLACK, 0, -0.12, 2.6, 0.42, 0.34, 0.28, head, { rough: 0.15 })
  }
  if (key === 'frosch') {
    blob(fur, 0, 0, 0, 2.05, 1.2, 1.65)
    blob('#d9dc9a', 0, -0.32, 0.06, 1.96, 0.98, 1.62)
    for (const s of [-1, 1]) {
      blob(fur, s * 1.05, 1.02, 0.35, 0.78, 0.78, 0.74)
      blob('#e9b53c', s * 1.12, 1.12, 0.72, 0.56, 0.56, 0.5)
      blob(BLACK, s * 1.15, 1.12, 1.14, 0.36, 0.2, 0.13, head, { rough: 0.1 })
      blob('#3c6d22', s * 0.3, 0.42, 1.52, 0.09, 0.07, 0.07)
    }
    const mouth = []
    for (let a = -1.15; a <= 1.16; a += 0.115) {
      const y = -0.18 + 0.2 * (a / 1.15) ** 2, k = Math.sqrt(1 - (y / 1.2) ** 2) * 1.015
      mouth.push(new THREE.Vector3(Math.sin(a) * 2.05 * k, y, Math.cos(a) * 1.65 * k))
    }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mouth), 40, 0.07, 8), paint('#27400f'), 0, 0, 0, head)
  }
  return { root, toy, head, key: key3d }
}


/** A painted wooden ball: a band and two dots show how it rolls. */
export function ballTexture ({ ball, mark }) {
  const [c, g] = canvas(256, 128)
  g.fillStyle = ball
  g.fillRect(0, 0, 256, 128)
  g.fillStyle = mark
  g.fillRect(0, 57, 256, 14)
  for (const y of [0, 116]) g.fillRect(0, y, 256, 12)
  return texture(c)
}
