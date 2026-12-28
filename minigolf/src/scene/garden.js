// A summer garden: lawn, picket fence, hedge and flower beds, and in it the
// white garden table on which the courses stand. Rendered once per course and
// view as a picture (backdrop.js); the course is only here for its shadow.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { texture, random } from './util.js'
import { wood, planks, sky, sign, leafShade } from './textures.js'
import { SUN, tableSize } from './place.js'
import { FIGURES } from './figures.js'

const LAWN = -72

export function buildGarden ({ tall, shadow, course, showSign, halfDepth, halfWidth }) {
  const scene = new THREE.Scene(), rnd = random(5)
  scene.background = new THREE.Color('#cfe6ee')
  const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra })
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }
  const box = (w, h, d, mat, x, y, z, parent, r = 0.4) => add(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), mat, x, y, z, parent)
  const cyl = (r0, r1, h, mat, x, y, z, parent, n = 40) => add(new THREE.CylinderGeometry(r0, r1, h, n), mat, x, y, z, parent)
  const lathe = (pts, mat, x, y, z, parent) => add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 56), mat, x, y, z, parent)
  const group = (x, y, z, turn = 0, parent = scene) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = turn; parent.add(g); return g }
  const many = (geo, mat, list, colours) => { // list: [x, y, z, size, rx, ry]
    const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color()
    list.forEach(([x, y, z, s, a = 0, b = 0], i) => { o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.set(a, b, a * 2); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(colours[Math.floor(rnd() * colours.length)]).multiplyScalar(0.8 + rnd() * 0.4)) })
    m.castShadow = m.receiveShadow = true
    scene.add(m)
    return m
  }
  const leaf = new THREE.SphereGeometry(1, 6, 4).scale(1, 0.3, 0.62)

  // ---- The garden -------------------------------------------------------------------
  const lawn = add(new THREE.PlaneGeometry(1600, 1100), std('#7fae4e', 1), 0, LAWN, -200)
  lawn.rotation.x = -Math.PI / 2
  many(leaf, std('#ffffff', 1), Array.from({ length: 5000 }, () => [(rnd() - 0.5) * 760, LAWN + 1, -60 - rnd() * 330, 1.6 + rnd() * 2.4, rnd() * 3, rnd() * 6]), ['#8dbb55', '#6d9f43', '#a2c866', '#5f9040'])
  const heaven = new THREE.Mesh(new THREE.PlaneGeometry(1700, 850), new THREE.MeshBasicMaterial({ map: texture(sky()), color: new THREE.Color(1.25, 1.22, 1.15) }))
  heaven.position.set(0, 190, -640)
  scene.add(heaven)
  // Trees and hedge in the distance
  const puffs = (n, x0, x1, y0, y1, z, size, colours) => many(leaf, std('#ffffff', 0.9), Array.from({ length: n }, () => { const x = x0 + rnd() * (x1 - x0), k = Math.sqrt(rnd()); return [x, y0 + k * (y1 - y0 + Math.sin(x / 31) * 9 + Math.sin(x / 11) * 4), z + rnd() * 34, size * (0.6 + rnd()), rnd() * 6, rnd() * 6] }), colours)
  for (const [x, y, r] of [[-330, 40, 95], [-150, 70, 78], [250, 62, 100], [410, 40, 90]]) {
    many(leaf, std('#ffffff', 0.9), Array.from({ length: 1500 }, () => { const a = rnd() * 6.28, b = Math.acos(rnd() * 2 - 1), q = r * (0.75 + rnd() * 0.3); return [x + Math.sin(b) * Math.cos(a) * q, y + Math.cos(b) * q * 0.8, -470 + Math.sin(b) * Math.sin(a) * 40, 8 + rnd() * 8, rnd() * 6, rnd() * 6] }), ['#6f9f4d', '#83b05a', '#578640', '#98bd68'])
  }
  puffs(5200, -480, 480, LAWN, LAWN + 74, -330, 5.4, ['#4d8240', '#3f7337', '#629649', '#74a653'])
  // Fence
  const white = std('#f3eddd', 0.7)
  for (let x = -420; x <= 420; x += 17) {
    box(10, 46, 3, white, x, LAWN + 25, -262, scene, 1.2)
    const tip = add(new THREE.CylinderGeometry(0.1, 5, 5, 4), white, x, LAWN + 50, -262)
    tip.scale.z = 0.3
    tip.rotation.y = Math.PI / 4
  }
  for (const y of [16, 38]) box(860, 5, 3, white, 0, LAWN + y, -265)
  // Flower beds before the fence
  const bed = []
  for (let i = 0; i < 1500; i++) bed.push([(rnd() - 0.5) * 820, LAWN + 4 + rnd() * 17, -252 + rnd() * 26, 3 + rnd() * 3, rnd() * 6, rnd() * 6])
  many(leaf, std('#ffffff', 0.9), bed, ['#5c9447', '#77ab54', '#4a8040'])
  const petals = []
  for (let i = 0; i < 700; i++) { const x = (rnd() - 0.5) * 820; petals.push([x, LAWN + 14 + rnd() * 24 + Math.sin(x / 25) * 6, -248 + rnd() * 26, 2.4 + rnd() * 2.4, 0, 0]) }
  many(new THREE.SphereGeometry(1, 10, 8), std('#ffffff', 0.7), petals, ['#e0533f', '#f2b632', '#f6efe0', '#d9779f', '#8a6bb5', '#f08a3c'])
  // The apple tree whose shade falls on the table
  const bark = std('#ffffff', 0.95, { map: texture(wood(512, 256, { base: '#8a6a4c', dark: '#4a3322', light: '#b3926c', seed: 17 }), { repeat: [1, 3] }) })
  const tree = group(tall ? 120 : 176, LAWN, -150)
  const trunk = cyl(11, 17, 190, bark, 0, 95, 0, tree); trunk.rotation.z = 0.06
  for (const [y, a, l] of [[120, 0.9, 110], [145, -0.8, 100]]) { const b = cyl(4, 8, l, bark, -Math.sin(a) * l / 2, y + Math.cos(a) * l / 2, 0, tree); b.rotation.z = a }
  tree.traverse(o => { o.castShadow = false }) // its shade is in the light itself
  const crown = []
  for (let i = 0; i < 2300; i++) crown.push([(tall ? 90 : 130) + (rnd() - 0.55) * 300, 84 + rnd() * 70, -160 + (rnd() - 0.5) * 80, 6 + rnd() * 6, rnd() * 6, rnd() * 6])
  many(leaf, std('#ffffff', 0.85), crown, ['#5f9a45', '#7bb057', '#4d8439', '#93bf62']).castShadow = false
  many(new THREE.SphereGeometry(1, 14, 10), std('#ffffff', 0.45), Array.from({ length: 34 }, () => [(tall ? 90 : 130) + (rnd() - 0.55) * 270, 82 + rnd() * 40, -118 + rnd() * 14, 4.6]), ['#d8432f', '#e2673c', '#d5a53c']).castShadow = false

  // ---- The table ----------------------------------------------------------------------
  const T = tableSize(tall), w = T.x * 2, d = T.front - T.back, cz = (T.front + T.back) / 2
  const boards = texture(planks({ rows: 6, base: '#a9bdb8', dark: '#7d8f86', light: '#d3dfd8', gap: '#4f5a53', seed: 12, worn: 0.13 }), { repeat: [w / 70, d / 70], anisotropy: 16 })
  const top = add(new THREE.PlaneGeometry(w, d), std('#ffffff', 0.62, { map: boards }), 0, 0, cz)
  top.rotation.x = -Math.PI / 2
  const rim = std('#a9bdb8', 0.65)
  box(w + 1, 5, 2, rim, 0, -2.55, T.front, scene, 0.8); box(w + 1, 5, 2, rim, 0, -2.55, T.back, scene, 0.8)
  for (const s of [-1, 1]) { box(2, 5, d, rim, s * T.x, -2.55, cz, scene, 0.8); box(8, 70, 8, rim, s * (T.x - 9), -38, T.back + 9) }

  // ---- Things that lie around ------------------------------------------------------------
  const clay = std('#c46f45', 0.85), soil = std('#5b4030', 1), enamel = std('#f2ecdc', 0.25), rimBlue = std('#2f6396', 0.3)
  const pot = (x, z, s, colours, turn = 0) => {
    const g = group(x, 0, z, turn); g.scale.setScalar(s)
    lathe([[0, 0], [6.4, 0], [8.3, 11], [9.4, 11], [9.6, 14.5], [8.6, 14.5], [8.4, 13], [0, 13]], clay, 0, 0, 0, g)
    cyl(8.3, 8.3, 0.4, soil, 0, 13.1, 0, g)
    const leaves = [], heads = []
    for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 11; leaves.push([x + Math.cos(a) * r * s, (14 + rnd() * 11) * s, z + Math.sin(a) * r * s, (1.8 + rnd() * 1.6) * s, rnd() * 3, rnd() * 6]) }
    for (let i = 0; i < 17; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 10; heads.push([x + Math.cos(a) * r * s, (24 + rnd() * 6) * s, z + Math.sin(a) * r * s]) }
    many(leaf, std('#ffffff', 0.8), leaves, ['#5e9a49', '#76b058', '#478038'])
    const flowers = []
    for (const [hx, hy, hz] of heads) for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, b = rnd() * 3; flowers.push([hx + Math.cos(a) * Math.sin(b) * 1.7 * s, hy + Math.cos(b) * 1.4 * s, hz + Math.sin(a) * Math.sin(b) * 1.7 * s, 1.1 * s]) }
    many(new THREE.SphereGeometry(1, 8, 6), std('#ffffff', 0.7), flowers, colours)
  }
  const can = (x, z, turn) => { // enamel watering can
    const g = group(x, 0, z, turn)
    lathe([[0, 0], [9, 0], [9.4, 1], [8.6, 14], [6.6, 18], [6.4, 18.4], [5.9, 18], [0, 17]], enamel, 0, 0, 0, g)
    for (const [r, y] of [[9.3, 0.6], [6.5, 18.2]]) { const q = add(new THREE.TorusGeometry(r, 0.45, 10, 56), rimBlue, 0, y, 0, g); q.rotation.x = Math.PI / 2 }
    const curve = (pts, r, mat) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 40, r, 12), mat, 0, 0, 0, g)
    curve([[7.5, 4, 0], [14, 8, 0], [18, 17, 0], [20, 19, 0]], 1.3, enamel)
    const rose = cyl(3, 1.3, 2.4, rimBlue, 20.6, 19.8, 0, g); rose.rotation.z = -0.9
    curve([[-6.4, 16.5, 0], [-12, 17, 0], [-14, 11, 0], [-8.8, 4.5, 0]], 0.75, rimBlue)
    curve([[-5, 17.6, 0], [0, 24, 0], [5, 17.6, 0]], 0.75, rimBlue)
  }
  const apple = (x, z, s, colour) => {
    const g = group(x, 0, z, rnd() * 6)
    lathe([[0, 1], [1.6, 0.3], [3.4, 1.4], [4.3, 4], [3.7, 6.7], [1.8, 7.5], [0, 6.4]], std(colour, 0.35), 0, 0, 0, g)
    cyl(0.2, 0.25, 2.6, bark, 0, 7.4, 0, g).rotation.z = 0.25
    const l = add(leaf, std('#6ea84f', 0.7), 1.6, 8.3, 0, g); l.scale.set(2, 1, 1.8)
    g.scale.setScalar(s)
  }
  const pencil = (x, z, turn, colour) => {
    const g = group(x, 0.8, z, turn), a = cyl(0.8, 0.8, 24, std(colour, 0.45), 0, 0, 0, g, 6); a.rotation.z = Math.PI / 2
    const b = cyl(0.05, 0.8, 3, std('#e8c795', 0.8), 13.5, 0, 0, g, 6); b.rotation.z = -Math.PI / 2
    const e = cyl(0.8, 0.8, 2, std('#d98a86', 0.9), -13, 0, 0, g); e.rotation.z = Math.PI / 2
  }
  const jug = (x, z) => { // lemonade
    const g = group(x, 0, z, 0.5)
    lathe([[0, 0], [7, 0], [8.6, 3], [8.6, 11], [6, 17], [6.6, 21], [6.2, 21], [5.5, 17], [0, 16]], std('#f3c73f', 0.12), 0, 0, 0, g)
    lathe([[5.9, 16.4], [6.1, 17], [6.9, 22], [6.6, 22], [5.7, 16.6]], std('#fff3c4', 0.1), 0, 0, 0, g)
    add(new THREE.TorusGeometry(5, 0.8, 10, 30, Math.PI), std('#f6e3a0', 0.12), 8, 11.5, 0, g).rotation.z = -Math.PI / 2
    const slice = cyl(4, 4, 0.8, std('#f7d64f', 0.4), 1, 19.5, 1, g); slice.rotation.set(1.2, 0, 0.3)
  }
  const edge = halfDepth
  const side = halfWidth
  if (tall) {
    const back = showSign ? 17 : 0 // behind the sign, not in front of it
    pot(-side + 1 - back / 3, -edge - 13 - back, 0.8 + back / 60, ['#e0533f', '#ea7159']); can(side - 3 + back / 3, -edge - 16 - back, 2.7)
    apple(-side + 2, edge + 11, 0.7, '#d8432f'); pencil(side - 14, edge + 9, 0.12, '#2f6fb0')
  } else {
    pot(-side - 4, -edge - 7, 1, ['#e0533f', '#ea7159']); pot(-side - 21, -edge + 4, 0.8, ['#f6efe0', '#f2b632'])
    can(side + 7, -edge - 7, 2.6); jug(side + 27, -edge + 8)
    apple(-side - 13, edge - 8, 0.75, '#d8432f'); apple(-side - 20, edge - 15, 0.66, '#c9a53a')
    pencil(side + 13, edge - 16, 1.25, '#c8372a')
  }
  // The sign, and pennants across the table
  if (showSign) {
    const z = -edge - 13, g = group(0, 0, z), post = std('#ffffff', 0.7, { map: texture(wood(512, 128, { base: '#c99d69', dark: '#7d5530', light: '#edc997', seed: 26 })) })
    const sw = tall ? 46 : 58, sh = sw * 0.375
    box(sw + 1.4, sh + 1.4, 1.2, rimBlue, 0, 11 + sh / 2, 0, g, 0.6)
    add(new THREE.PlaneGeometry(sw, sh), std('#ffffff', 0.3, { map: texture(sign(), { anisotropy: 8 }) }), 0, 11 + sh / 2, 0.66, g)
    for (const s of [-1, 1]) { cyl(1.1, 1.3, 13 + sh, post, s * (sw / 2 - 5), (13 + sh) / 2, -1.6, g); cyl(3.4, 3.8, 1.4, post, s * (sw / 2 - 5), 0.7, -1.6, g) }
    const wide = tall ? 62 : 100, line = []
    for (let i = 0; i <= 40; i++) { const x = (i / 40 * 2 - 1) * wide; line.push(new THREE.Vector3(x, 33 + (x / wide) ** 2 * 13, -9)) }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 80, 0.22, 6), std('#efe6d2', 0.9), 0, 0, 0, g)
    const tri = new THREE.Shape([[-3.2, 0], [3.2, 0], [0, -7]].map(p => new THREE.Vector2(...p)))
    const n = tall ? 11 : 17
    for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n * 2 - 1) * wide * 0.96, m = add(new THREE.ShapeGeometry(tri), std([...FIGURES.map(f => f.main), '#4f9a57'][i % 5], 0.9, { side: THREE.DoubleSide }), x, 33 + (x / wide) ** 2 * 13, -9, g); m.rotation.set((rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.3, x / wide * 0.25) }
  }
  if (course) scene.add(course)

  // ---- Light ---------------------------------------------------------------------------------
  const pattern = texture(leafShade(), { srgb: false })
  for (const [dy, dz] of [[-2.2, -2.2], [2.6, -0.6], [-0.4, 2.8]]) {
    const l = new THREE.SpotLight('#fff0d2', 3.7 / 3, 0, SUN.angle, 0.12, 0)
    l.position.set(SUN.at[0], SUN.at[1] + dy, SUN.at[2] + dz)
    l.target.position.set(...SUN.to)
    l.map = pattern
    l.castShadow = true
    l.shadow.mapSize.set(shadow, shadow)
    l.shadow.camera.near = 80; l.shadow.camera.far = 360
    l.shadow.bias = -0.0006; l.shadow.normalBias = 0.08; l.shadow.radius = 2.6
    scene.add(l, l.target)
  }
  // Beyond the table the garden lies in plain sun
  const far = new THREE.DirectionalLight('#fff0d2', 0.9)
  far.position.set(120, 160, 90)
  scene.add(far, new THREE.HemisphereLight('#e6f2fb', '#a9a074', 1.15))
  return scene
}
