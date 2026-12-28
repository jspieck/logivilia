// The pitch: felt with sewn lines in a wooden frame with rounded corners, two
// goals with nets. It lies in the suitcase and turns with the team you play.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { canvas, texture, random } from './util.js'
import { wood, noise } from './textures.js'
import { FIELD } from '../core/sim.js'
import { TOP } from './case.js'
import { TEAM } from './figures.js'

const { w: W, h: H, goal: G, depth: D, corner: C } = FIELD
const CREAM = '#f3ead2'

function felt (size) {
  const k = size / W, w = size, h = Math.round(H * k)
  const [c, g] = canvas(w, h)
  const rnd = random(12)
  for (let i = 0; i < 10; i++) {
    g.fillStyle = i % 2 ? '#5f9a49' : '#70ab57'
    g.fillRect(Math.floor(i * w / 10), 0, Math.ceil(w / 10) + 1, h)
  }
  for (let i = 0; i < size * 26; i++) { // fibres
    g.strokeStyle = rnd() < 0.5 ? 'rgba(28,62,22,.11)' : 'rgba(226,240,176,.1)'
    const x = rnd() * w, y = rnd() * h, a = rnd() * 6.3, l = 3 + rnd() * 9
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke()
  }
  const sew = draw => { // a ribbon with stitches along the middle
    const line = (style, width, dash = []) => { g.strokeStyle = style; g.lineWidth = width * k; g.setLineDash(dash.map(d => d * k)); g.beginPath(); draw(); g.stroke() }
    g.save(); g.translate(0.05 * k, 0.09 * k); line('rgba(20,40,14,.45)', 0.62); g.restore()
    line(CREAM, 0.52)
    line('#c3ac7c', 0.1, [0.5, 0.36])
  }
  const X = x => (x + W / 2) * k, Y = y => (y + H / 2) * k
  const m = 1.1
  sew(() => g.roundRect(X(-W / 2 + m), Y(-H / 2 + m), (W - 2 * m) * k, (H - 2 * m) * k, (C - m) * k))
  sew(() => { g.moveTo(X(0), Y(-H / 2 + m)); g.lineTo(X(0), Y(H / 2 - m)) })
  sew(() => g.arc(X(0), Y(0), 5.2 * k, 0, 6.3))
  for (const s of [-1, 1]) sew(() => { const a = s > 0 ? Math.PI / 2 : -Math.PI / 2; g.arc(X(s * (W / 2 - m)), Y(0), 8.6 * k, a, a + Math.PI) })
  g.setLineDash([])
  g.fillStyle = CREAM
  g.beginPath(); g.arc(X(0), Y(0), 0.75 * k, 0, 7); g.fill()
  return c
}

function net () {
  const [c, g] = canvas(256, 256)
  g.strokeStyle = '#ffffff'
  g.lineWidth = 6
  for (let i = -256; i < 512; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 256, 256); g.moveTo(i + 256, 0); g.lineTo(i, 256); g.stroke() }
  return texture(c, { anisotropy: 8 })
}

export function buildPitch (level, paint) {
  const group = new THREE.Group()
  const shadows = level.shadowLights > 0
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = shadows
    parent.add(m)
    return m
  }
  const map = texture(felt(level.textures), { anisotropy: 8 })
  const feltMat = level.lit
    ? new THREE.MeshStandardMaterial({ map, roughness: 1, bumpMap: texture(noise(256), { srgb: false, repeat: [16, 9] }), bumpScale: 0.7 })
    : new THREE.MeshLambertMaterial({ map })
  const top = add(new THREE.PlaneGeometry(W, H), feltMat, 0, TOP, 0)
  top.rotation.x = -Math.PI / 2
  top.castShadow = false

  // Frame of beech, bent around the corners, open at the goals
  const grain = texture(wood(1024, 256, { seed: 21, base: '#d3a165', dark: '#8f5f30', light: '#f0cb92' }), { repeat: [1 / 40, 1 / 12], anisotropy: 8 })
  const beech = paint('#ffffff', { map: grain, rough: 0.45, coat: 0.6 })
  const B = 1.15, x0 = W / 2, y0 = H / 2
  for (const s of [-1, 1]) {
    const f = new THREE.Shape()
    f.moveTo(-x0 - B, G / 2); f.lineTo(-x0 - B, y0 + B); f.lineTo(x0 + B, y0 + B); f.lineTo(x0 + B, G / 2); f.lineTo(x0, G / 2)
    f.lineTo(x0, y0 - C); f.absarc(x0 - C, y0 - C, C, 0, Math.PI / 2, false)
    f.lineTo(-x0 + C, y0); f.absarc(-x0 + C, y0 - C, C, Math.PI / 2, Math.PI, false)
    f.lineTo(-x0, G / 2)
    const geo = new THREE.ExtrudeGeometry(f, { depth: 1.15, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.2, bevelSegments: 3, bevelOffset: -0.14, curveSegments: 24 })
    const m = add(geo, beech, 0, TOP, 0)
    m.rotation.set(-Math.PI / 2, 0, s > 0 ? Math.PI : 0)
  }
  const box = (w, h, d, x, y, z, mat = beech) => add(new RoundedBoxGeometry(w, h, d, 3, Math.min(0.25, h / 2.1)), mat, x, y, z)
  box(W + 2 * B, 2.9, H + 2 * B, 0, TOP - 1.5, 0)

  // Goals: team 0 defends the left one (-x)
  const GH = 6.4, a = G / 2
  const chrome = paint('#d9dde0', { rough: 0.2, metal: 1 })
  const netMat = new THREE.MeshBasicMaterial({ map: net(), color: '#efe6d2', transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.85 })
  for (const s of [-1, 1]) {
    const goal = new THREE.Group()
    goal.position.set(s * W / 2, 0, 0)
    goal.scale.x = s
    group.add(goal)
    const team = TEAM[s < 0 ? 0 : 1]
    box(D + 0.6, 2.9, G + 1.6, s * (W / 2 + D / 2 + 0.6), TOP - 1.52, 0)
    const floor = add(new THREE.PlaneGeometry(D + 0.5, G + 0.6), paint(team.main, { rough: 1, coat: 0 }), s * (W / 2 + D / 2 + 0.2), TOP - 0.03, 0)
    floor.rotation.x = -Math.PI / 2
    const bar = paint(CREAM, { rough: 0.3 })
    const tube = (pts, r, mat) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.05), 40, r, 10), mat, 0, 0, 0, goal)
    tube([[0.2, TOP, -a], [0.2, TOP + GH, -a], [0.2, TOP + GH, a], [0.2, TOP, a]], 0.36, bar)
    for (const z of [-a, a]) tube([[0.2, TOP + GH, z], [2.2, TOP + GH - 0.2, z], [D, TOP, z]], 0.14, chrome)
    tube([[D, TOP + 0.1, -a], [D, TOP + 0.1, a]], 0.14, chrome)
    const sheet = (pts, uvs) => {
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3))
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.flat(), 2))
      geo.setIndex([0, 1, 2, 0, 2, 3])
      const m = add(geo, netMat, 0, 0, 0, goal)
      m.castShadow = m.receiveShadow = false
    }
    const hi = TOP + GH, bend = hi - 0.2
    sheet([[0.2, hi, -a], [0.2, hi, a], [2.2, bend, a], [2.2, bend, -a]], [[0, 0], [1, 0], [1, 0.2], [0, 0.2]])
    sheet([[2.2, bend, -a], [2.2, bend, a], [D, TOP, a], [D, TOP, -a]], [[0, 0.2], [1, 0.2], [1, 0.75], [0, 0.75]])
    for (const z of [-a, a]) sheet([[0.2, hi, z], [2.2, bend, z], [D, TOP, z], [0.2, TOP, z]], [[0, 0.5], [0.2, 0.5], [0.45, 0], [0, 0]])
  }
  return { group, felt: top }
}
