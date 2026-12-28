// The attic: whitewashed gable with a window, roof beams, old things in the
// corners and an old chest in the middle on which the suitcase lies open.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { texture, random } from './util.js'
import { wood, planks, day, sunPattern, leather, blob } from './textures.js'
import { caseSize, SUN, RIM, WALL } from './case.js'

const FLOOR = -60
const GABLE = -175

export function buildAttic ({ tall, shadow }) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#cbb594')
  const rnd = random(5)
  const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra })
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }
  const box = (w, h, d, mat, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent)
  const soft = (w, h, d, r, mat, x, y, z, parent) => add(new RoundedBoxGeometry(w, h, d, 4, r), mat, x, y, z, parent)
  const cyl = (r0, r1, h, mat, x, y, z, parent, n = 32) => add(new THREE.CylinderGeometry(r0, r1, h, n), mat, x, y, z, parent)
  const lathe = (pts, mat, x, y, z, parent) => add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 48), mat, x, y, z, parent)
  const group = (x, y, z, turn = 0, parent = scene) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = turn; parent.add(g); return g }

  // ---- The room ---------------------------------------------------------------
  const floor = add(new THREE.PlaneGeometry(760, 620), std('#ffffff', 0.62, { map: texture(planks({ rows: 8, seed: 3 }), { repeat: [4, 4], anisotropy: 8 }) }), 0, FLOOR, 60)
  floor.rotation.x = -Math.PI / 2
  const boards = std('#ffffff', 0.85, { map: texture(planks({ rows: 9, base: '#e9e0cd', dark: '#a99b80', light: '#fffaf0', gap: '#8d8068', seed: 12, worn: 0.12 }), { repeat: [1 / 130, 1 / 130], anisotropy: 8 }) })
  // Gable with a hole for the window (arched)
  const winX = tall ? -88 : -112, winY = FLOOR + 26, winW = 62, winH = 86
  const wall = new THREE.Shape([[-250, FLOOR], [250, FLOOR], [250, 20], [0, 240], [-250, 20]].map(p => new THREE.Vector2(...p)))
  const hole = new THREE.Path()
  hole.moveTo(winX - winW / 2, winY); hole.lineTo(winX + winW / 2, winY); hole.lineTo(winX + winW / 2, winY + winH - winW / 2)
  hole.absarc(winX, winY + winH - winW / 2, winW / 2, 0, Math.PI, false)
  hole.closePath()
  wall.holes.push(hole)
  add(new THREE.ExtrudeGeometry(wall, { depth: 10, bevelEnabled: false, curveSegments: 40 }), boards, 0, 0, GABLE - 10)
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshBasicMaterial({ map: texture(day()), color: new THREE.Color(1.5, 1.45, 1.35) }))
  sky.position.set(winX, winY + 62, GABLE - 60)
  scene.add(sky)
  const white = std('#f4eee0', 0.5)
  for (const x of [-winW / 2 + 1.6, 0, winW / 2 - 1.6]) box(x ? 3.2 : 2.6, x ? winH - winW / 2 : winH, 4, white, winX + x, winY + (x ? winH - winW / 2 : winH) / 2, GABLE - 3)
  for (const y of [1.6, 28, 55]) box(winW, y < 5 ? 3.2 : 2.2, 4, white, winX, winY + y, GABLE - 3)
  const arch = add(new THREE.TorusGeometry(winW / 2 - 1, 1.8, 8, 40, Math.PI), white, winX, winY + winH - winW / 2, GABLE - 3)
  arch.scale.z = 1.2
  box(winW + 14, 3, 13, white, winX, winY - 1.5, GABLE + 5)
  // Roof slopes, beams and posts
  const beam = std('#ffffff', 0.75, { map: texture(wood(512, 256, { base: '#7d5434', dark: '#3d2412', light: '#a87a4f', seed: 17 }), { repeat: [2, 1] }) })
  for (const s of [-1, 1]) {
    const planksUp = texture(planks({ rows: 9, base: '#e4d9c2', dark: '#a3957a', light: '#fbf4e4', gap: '#8d8068', seed: 15, worn: 0.12 }), { repeat: [2.5, 3] })
    planksUp.rotation = Math.PI / 2
    const slope = box(334, 1, 340, std('#ffffff', 0.85, { map: planksUp }), s * 125, 131, 0)
    slope.rotation.z = -s * 0.7217
    slope.castShadow = false
    for (let z = GABLE + 22; z < 120; z += 62) {
      const b = box(334, 9, 8, beam, s * 125, 125, z)
      b.rotation.z = -s * 0.7217
      b.castShadow = false
    }
    box(8, 90, 9, beam, s * 182, FLOOR + 45, GABLE + 14)
  }
  for (const z of [GABLE + 22, GABLE + 146]) { const b = box(300, 10, 9, beam, 0, 112, z); b.castShadow = false }

  // ---- Old things ---------------------------------------------------------------
  const brass = std('#c4964c', 0.35, { metalness: 0.85 })
  const trunk = (x, y, z, w, h, d, color, turn = 0, seed = 2) => {
    const t = group(x, y, z, turn)
    const skin = std('#ffffff', 0.6, { map: texture(leather(color, seed)) })
    soft(w, h, d, 2, skin, 0, h / 2, 0, t)
    const strap = std('#4c2b17', 0.6)
    for (const s of [-1, 1]) box(3.4, h + 0.7, d + 0.7, strap, s * w * 0.3, h / 2, 0, t)
    box(w + 0.3, 0.7, d + 0.3, strap, 0, h * 0.64, 0, t)
    for (const sx of [-1, 1]) for (const sy of [0, 1]) soft(5, 4, 5, 1.2, brass, sx * (w / 2 - 2.2), sy * (h - 3.4) + 1.7, d / 2 - 2.2, t)
    soft(5, 4, 1.4, 0.6, brass, 0, h * 0.64, d / 2 + 0.4, t)
    return t
  }
  const side = tall ? 0.62 : 1
  // Right: stacked luggage, a hat box and a globe
  trunk(118 * side, FLOOR, -128, 76, 27, 44, '#7a4527', -0.12, 2)
  trunk(121 * side, FLOOR + 27, -128, 62, 22, 38, '#3f6377', 0.1, 6)
  trunk(116 * side, FLOOR + 49, -129, 50, 16, 32, '#b98142', -0.05, 9)
  const hat = group(170 * side, FLOOR, -96)
  cyl(19, 19, 21, std('#e8d3ad', 0.8), 0, 10.5, 0, hat, 48)
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; box(3.4, 21, 0.4, std('#b65a49', 0.8), Math.sin(a) * 19, 10.5, Math.cos(a) * 19, hat).rotation.y = a }
  cyl(20, 20, 6, std('#b65a49', 0.75), 0, 23, 0, hat, 48)
  const globe = group(74 * side, FLOOR, -92)
  lathe([[0, 0], [9, 0], [9, 1.6], [2.4, 3.4], [1.7, 10], [2.6, 16], [1.3, 18], [0, 18]], std('#6a3f22', 0.4), 0, 0, 0, globe)
  const sphere = add(new THREE.SphereGeometry(13.5, 40, 28), std('#ffffff', 0.45, { map: texture(world()) }), 0, 32.5, 0, globe)
  sphere.rotation.set(0.2, 2.1, 0.41)
  const ring = add(new THREE.TorusGeometry(14.8, 0.7, 10, 60, Math.PI), brass, 0, 32.5, 0, globe)
  ring.rotation.z = -Math.PI / 2 - 0.41
  // Left below the window: books, a cane chair with a cushion, a crate of toys
  const crate = group(-128 * side, FLOOR, -104, 0.35)
  const pine = std('#ffffff', 0.8, { map: texture(wood(512, 128, { base: '#c99d69', dark: '#7d5530', light: '#edc997', seed: 26 })) })
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { box(50, 7.4, 1.4, pine, 0, 5 + i * 8.6, s * 17, crate); box(1.4, 7.4, 33, pine, s * 25, 5 + i * 8.6, 0, crate) }
  box(49, 1.4, 33, pine, 0, 1, 0, crate)
  const colours = ['#c8452f', '#e2ab3c', '#3f7fb0', '#f0e6d0', '#5b8f4d']
  for (let i = 0; i < 20; i++) { const c = soft(9, 9, 9, 0.7, std(colours[i % 5], 0.55), (rnd() - 0.5) * 38, 18 + rnd() * 8, (rnd() - 0.5) * 22, crate); c.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3) }
  const bookAt = (x, z, n, turn) => {
    const p = group(x, FLOOR, z, turn)
    let y = 0
    for (let i = 0; i < n; i++) { const h = 3 + rnd() * 3, w = 24 + rnd() * 7; const b = box(w, h, 17 + rnd() * 3, std(['#8c3b2f', '#2f5571', '#b88a43', '#58794e', '#6d4a64', '#d9c49b'][Math.floor(rnd() * 6)], 0.75), rnd() * 2, y + h / 2, rnd() * 2, p); b.rotation.y = (rnd() - 0.5) * 0.35; y += h }
    return [p, y]
  }
  bookAt(-54 * side, -140, 5, 0.2)
  bookAt(12, -146, 8, -0.3)
  // Rug under the chest
  const rug = cyl(108, 108, 0.7, std('#a4573f', 1), 0, FLOOR + 0.35, 8, scene, 80)
  rug.scale.z = 0.86
  for (const [r, c] of [[98, '#ead7ae'], [91, '#35617d'], [70, '#ead7ae'], [65, '#a4573f']]) { const q = cyl(r, r, 0.74 + (108 - r) * 0.002, std(c, 1), 0, FLOOR + 0.4, 8, scene, 80); q.scale.z = 0.86 }

  // ---- The chest and what stands on it --------------------------------------------
  const size = caseSize(tall)
  const cw = tall ? 74 : 122, front = size.front + (tall ? 13 : 12), back = size.back - 15
  const cd = front - back, cz = (front + back) / 2
  const topMap = texture(planks({ rows: 5, base: '#9a6a42', dark: '#4d2c16', light: '#c99866', gap: '#2f1b0e', seed: 31, worn: 0.18 }), { repeat: tall ? [0.8, 1.3] : [1.2, 1], anisotropy: 8 })
  soft(cw, 5, cd, 1, std('#ffffff', 0.55, { map: topMap }), 0, -2.5, cz)
  soft(cw - 4, 50, cd - 4, 1.5, std('#ffffff', 0.65, { map: texture(planks({ rows: 5, base: '#86603f', dark: '#432713', light: '#b18557', seed: 33 })) }), 0, FLOOR + 27, cz)
  const iron = std('#4b4640', 0.45, { metalness: 0.6 })
  for (const s of [-1, 1]) {
    box(5, 5.5, cd + 0.4, iron, s * cw * 0.41, -2.55, cz)
    box(5, 50, 1, iron, s * cw * 0.41, FLOOR + 27, front - 1.7)
    for (const e of [front - 3, back + 3]) cyl(0.8, 0.9, 0.6, iron, s * cw * 0.41, 0.3, e, scene, 14)
  }

  // Teddy bear, sitting
  const fur = std('#bd8347', 0.95), pad = std('#e5c08b', 0.95), dark = std('#2a1b12', 0.3)
  const ball = (mat, x, y, z, rx, ry, rz, parent) => { const m = add(new THREE.SphereGeometry(1, 28, 20), mat, x, y, z, parent); m.scale.set(rx, ry, rz); return m }
  const bear = tall ? group(25.5, 0, -46, -0.55) : group(50, 0, -21, -0.75)
  bear.scale.setScalar(tall ? 0.8 : 1)
  ball(fur, 0, 5.4, 0, 4.6, 5.6, 4.2, bear); ball(pad, 0, 5.2, 1.4, 3.2, 4.1, 3.3, bear)
  ball(fur, 0, 13.4, 0.4, 4.3, 3.9, 3.9, bear); ball(pad, 0, 12.4, 3.6, 2, 1.55, 1.7, bear)
  ball(dark, 0, 13.1, 5.2, 0.75, 0.55, 0.45, bear)
  for (const s of [-1, 1]) {
    ball(fur, s * 3.3, 16.5, 0, 1.75, 1.75, 1, bear); ball(pad, s * 3.3, 16.4, 0.6, 1.1, 1.1, 0.7, bear)
    ball(dark, s * 1.6, 14.4, 3.85, 0.48, 0.52, 0.35, bear)
    ball(fur, s * 3.6, 2, 5.2, 1.9, 1.9, 5, bear); ball(pad, s * 3.7, 2.3, 9.8, 1.5, 1.7, 0.7, bear)
    const arm = ball(fur, s * 5, 6.4, 1.8, 1.6, 3.9, 1.6, bear); arm.rotation.set(-0.5, 0, s * 0.45)
  }
  const bow = std('#b8412f', 0.7)
  for (const s of [-1, 1]) ball(bow, s * 1.5, 9.9, 3.6, 1.5, 1, 0.6, bear)
  ball(bow, 0, 9.9, 3.9, 0.6, 0.6, 0.5, bear)

  // Tin drum with sticks
  const drum = tall ? group(-27.5, 0, -44, 0.3) : group(-52, 0, -24, 0.3)
  drum.scale.setScalar(tall ? 0.72 : 1)
  cyl(7.2, 7.2, 8.6, std('#2f6b9e', 0.35, { metalness: 0.2 }), 0, 4.9, 0, drum, 48)
  for (const y of [0.8, 9]) cyl(7.6, 7.6, 1.5, std('#c8432e', 0.35, { metalness: 0.2 }), 0, y, 0, drum, 48)
  cyl(6.9, 6.9, 0.3, std('#f3e8cf', 0.7), 0, 9.75, 0, drum, 48)
  for (let i = 0; i < 20; i++) { const a = (i + 0.5) / 20 * 6.283, r = box(0.35, 7.6, 0.35, std('#f0c96a', 0.5), Math.sin(a) * 7.3, 4.9, Math.cos(a) * 7.3, drum); r.rotation.set(0, a, 0); r.rotateZ(i % 2 ? 0.29 : -0.29) }
  for (const [x, t] of [[-1, 0.5], [1.4, -0.35]]) {
    const st = group(x, 10.5, 0, t, drum)
    const rod = cyl(0.4, 0.4, 13, pine, 0, 0, 1, st, 12); rod.rotation.x = Math.PI / 2
    ball(pine, 0, 0, -5.8, 0.85, 0.85, 1.1, st)
  }

  // Spinning top and marbles in front
  const top = tall ? group(-26, 0, 30) : group(-51, 0, 9)
  top.scale.setScalar(tall ? 0.72 : 1)
  top.rotation.set(0.25, 0, 0.42)
  const spin = [['#c8432e', [[0, 0], [0.5, 0.6], [3.2, 3.2]]], ['#f2e4c2', [[3.2, 3.2], [5.2, 5]]], ['#2f6b9e', [[5.2, 5], [5.9, 6], [5.5, 7]]], ['#e9b23f', [[5.5, 7], [3.4, 8.6]]], ['#c8432e', [[3.4, 8.6], [1, 9.4], [0.55, 10], [0.5, 13], [0, 13.1]]]]
  for (const [c, pts] of spin) lathe(pts, std(c, 0.25, { metalness: 0.25, side: THREE.DoubleSide }), 0, 0, 0, top)
  const glass = [['#3a9a7c', 45, 17, 1.7], ['#d9792b', 49, 13, 1.7], ['#3d74b8', 51.5, 18.5, 2.3], ['#c23f55', 43.5, 22.5, 1.5]]
  for (const [c, x, z, r] of glass) ball(std(c, 0.06, { metalness: 0.1 }), tall ? 26 + (x - 47) * 0.7 : x, r, tall ? z + 16 : z, r, r, r, scene)
  // A locomotive on the far side
  const loco = tall ? group(26.5, 0, 6, -1.35) : group(51, 0, -1, -0.25)
  loco.scale.setScalar(tall ? 0.62 : 0.8)
  const red = std('#b93a2b', 0.35, { metalness: 0.15 }), black = std('#2b2a2c', 0.4, { metalness: 0.3 })
  soft(17, 1.6, 6.4, 0.4, black, 0, 2.7, 0, loco)
  const boiler = cyl(2.7, 2.7, 10, red, -2.6, 6, 0, loco); boiler.rotation.z = Math.PI / 2
  for (const x of [-6, -0.5]) { const b = cyl(2.8, 2.8, 0.7, brass, x, 6, 0, loco); b.rotation.z = Math.PI / 2 }
  soft(5.6, 7, 6.2, 0.4, red, 5.2, 6.8, 0, loco); soft(7, 0.9, 7.4, 0.4, black, 5.2, 10.6, 0, loco)
  box(3, 2.6, 6.5, std('#cfe2ea', 0.2), 5.2, 8, 0, loco)
  lathe([[0.9, 0], [0.9, 2.6], [1.6, 3.8], [1.2, 3.9], [0, 3.9]], black, -5.6, 8.3, 0, loco)
  ball(brass, -1.6, 8.8, 0, 1, 1.1, 1, loco)
  for (const s of [-1, 1]) for (const x of [-5.6, -1, 4.6]) { const w = cyl(2, 2, 0.9, red, x, 2, s * 3.4, loco); w.rotation.x = Math.PI / 2; const h = cyl(0.6, 0.6, 1.1, brass, x, 2, s * 3.45, loco); h.rotation.x = Math.PI / 2 }

  // The suitcase is drawn live; here it only throws its shadow.
  const none = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  const shade = (w, h, d, x, y, z, parent) => { const m = box(w, h, d, none, x, y, z, parent); m.receiveShadow = false; return m }
  shade(size.x * 2 + 2 * WALL, RIM, size.depth + 2 * WALL, 0, RIM / 2, size.mid)
  const lid = group(0, RIM, size.back - WALL)
  lid.rotation.x = -size.lean
  shade(size.x * 2 + 2 * WALL, size.lid, 6, 0, size.lid / 2, -3, lid)
  // Soft contact darkness around it
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 2 + 17, size.depth + 17), new THREE.MeshBasicMaterial({ map: texture(softBox()), color: '#1c0f06', transparent: true, depthWrite: false, opacity: 0.6 }))
  contact.rotation.x = -Math.PI / 2
  contact.position.set(0, 0.06, size.mid)
  scene.add(contact)

  // ---- Light -----------------------------------------------------------------------
  scene.add(new THREE.HemisphereLight('#dfeaf5', '#a06f43', 1.05))
  const sun = new THREE.SpotLight('#ffe2b0', 6.4, 0, SUN.angle, 0.3, 0)
  sun.position.set(...SUN.at)
  sun.target.position.set(...SUN.to)
  sun.castShadow = true
  sun.map = texture(sunPattern(0.3), { srgb: false })
  sun.shadow.mapSize.set(shadow, shadow)
  sun.shadow.camera.near = 40
  sun.shadow.camera.far = 420
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.25
  sun.shadow.radius = 3
  scene.add(sun, sun.target)
  const win = new THREE.SpotLight('#eaf3ff', 2.1, 0, 0.75, 0.9, 0)
  win.position.set(winX - 10, winY + 85, GABLE - 70)
  win.target.position.set(winX + 35, FLOOR, -40)
  win.castShadow = true
  win.shadow.mapSize.set(2048, 2048)
  win.shadow.camera.near = 20
  win.shadow.camera.far = 400
  win.shadow.bias = -0.001
  win.shadow.normalBias = 0.4
  win.shadow.radius = 6
  scene.add(win, win.target)
  const bounce = new THREE.PointLight('#ffcf94', 9000, 0, 2)
  bounce.position.set(-60, 10, 60)
  scene.add(bounce)
  const fill = new THREE.DirectionalLight('#ffe6c2', 1.25)
  fill.position.set(40, 60, 160)
  scene.add(fill)
  // Visible rays from the gable window
  const ray = texture(rays())
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(50, 130), new THREE.MeshBasicMaterial({ map: ray, color: '#ffe9c0', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))
    p.position.set(winX + 26 + i * 3, winY + 8, GABLE + 50 + i * 3)
    p.rotation.set(-0.85, 0, 0.3)
    p.translateX((i - 2) * 9)
    scene.add(p)
  }
  return scene
}

function softBox () {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'); g.filter = 'blur(6px)'; g.fillStyle = '#fff'; g.fillRect(14, 14, 100, 100)
  return c
}
function rays () {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256
  const g = c.getContext('2d'), s = g.createLinearGradient(0, 0, 0, 256)
  s.addColorStop(0, 'rgba(255,255,255,.9)'); s.addColorStop(1, 'rgba(255,255,255,0)')
  g.filter = 'blur(5px)'; g.fillStyle = s; g.fillRect(12, 0, 40, 256)
  return c
}
/** A rough map of the world for the globe. */
function world () {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512
  const g = c.getContext('2d')
  g.fillStyle = '#7fb0bd'; g.fillRect(0, 0, 1024, 512)
  const land = [
    ['#d9b36b', [[150, 90], [260, 70], [330, 110], [280, 170], [250, 215], [215, 200], [180, 160]]],
    ['#8fae62', [[270, 235], [330, 250], [365, 295], [330, 360], [300, 430], [285, 360], [262, 290]]],
    ['#d98c5b', [[490, 190], [560, 185], [610, 235], [630, 265], [590, 320], [560, 385], [535, 380], [520, 290], [470, 250]]],
    ['#c8a0a0', [[490, 90], [560, 80], [580, 130], [540, 170], [490, 160]]],
    ['#e0c178', [[580, 80], [760, 60], [890, 90], [850, 160], [790, 210], [745, 250], [715, 190], [640, 210], [590, 150]]],
    ['#b9774c', [[810, 320], [880, 305], [915, 350], [880, 390], [820, 380]]]
  ]
  for (const [col, p] of land) { g.fillStyle = col; g.strokeStyle = '#6b4d2c'; g.lineWidth = 3; g.beginPath(); p.forEach(([x, y], i) => { const [a, b] = p[(i + 1) % p.length]; i ? 0 : g.moveTo((x + a) / 2, (y + b) / 2); const [e, f] = p[(i + 2) % p.length]; g.quadraticCurveTo(a, b, (a + e) / 2, (b + f) / 2) }); g.fill(); g.stroke() }
  g.fillStyle = '#eee4cf'; g.fillRect(0, 0, 1024, 26); g.fillRect(0, 470, 1024, 42)
  g.strokeStyle = 'rgba(60,40,20,.25)'; g.lineWidth = 1.5
  for (let x = 0; x < 1024; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke() }
  for (let y = 64; y < 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke() }
  return c
}
