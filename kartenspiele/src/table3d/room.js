// The room behind the table. It never moves, so it is not drawn every frame:
// it is lit, rendered once with real depth of field into two pictures (room,
// and fire light alone) and then shown as a backdrop. That makes a detailed
// room cost next to nothing, also on the lowest graphics level.
import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { texture, random, disposeTree } from './util.js'
import { wood, parquet, rug, night, brick, flames } from './textures.js'

const FLOOR = -75
const WALL = -205

function buildRoom (compact) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#0b100f')
  const rnd = random(5)
  const fireOnly = [], roomOnly = []
  const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra })
  const add = (geo, mat, x, y, z, parent = scene) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }
  const box = (w, h, d, mat, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent)
  const glow = (geo, color, power, x, y, z, list) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })
    const m = add(geo, mat, x, y, z)
    m.castShadow = false
    list.push(m)
    return m
  }

  const FIRE_X = compact ? -62 : -122
  const DOOR_X = compact ? 74 : 118
  const doorW = 104

  // Floor and rug
  const floorTex = texture(parquet(), { repeat: [7, 5], anisotropy: 8 })
  const floor = add(new THREE.PlaneGeometry(1000, 700), std('#ffffff', 0.45, { map: floorTex }), 0, FLOOR, 60)
  floor.rotation.x = -Math.PI / 2
  const carpet = add(new THREE.PlaneGeometry(330, 240), std('#ffffff', 1, { map: texture(rug(), { anisotropy: 8 }) }), 0, FLOOR + 0.6, -20)
  carpet.rotation.x = -Math.PI / 2

  // Wall with a gap for the garden door
  const paint = std('#35564f', 0.9)
  const panel = std('#2b4740', 0.7)
  const wall = (x0, x1) => {
    box(x1 - x0, 330, 6, paint, (x0 + x1) / 2, FLOOR + 165, WALL)
    box(x1 - x0, 16, 3, panel, (x0 + x1) / 2, FLOOR + 8, WALL + 4)
    box(x1 - x0, 5, 5, panel, (x0 + x1) / 2, FLOOR + 96, WALL + 4)
    const n = Math.max(1, Math.round((x1 - x0) / 58))
    for (let i = 0; i < n; i++) {
      const w = (x1 - x0) / n, cx = x0 + w * (i + 0.5)
      box(w - 14, 3, 3, panel, cx, FLOOR + 84, WALL + 4)
      box(w - 14, 3, 3, panel, cx, FLOOR + 26, WALL + 4)
      box(3, 58, 3, panel, cx - w / 2 + 8, FLOOR + 55, WALL + 4)
      box(3, 58, 3, panel, cx + w / 2 - 8, FLOOR + 55, WALL + 4)
    }
  }
  wall(-480, DOOR_X - doorW / 2)
  wall(DOOR_X + doorW / 2, 480)

  // Garden door
  const view = new THREE.Mesh(new THREE.PlaneGeometry(260, 330), new THREE.MeshBasicMaterial({ map: texture(night()) }))
  view.position.set(DOOR_X, FLOOR + 150, WALL - 60)
  view.material.color.setScalar(0.75)
  scene.add(view)
  roomOnly.push(view)
  const frame = std('#cfc6b0', 0.6)
  for (const dx of [-doorW / 2 + 3, 0, doorW / 2 - 3]) box(dx ? 6 : 8, 320, 6, frame, DOOR_X + dx, FLOOR + 160, WALL + 1)
  for (const dy of [4, 62, 118, 174]) box(doorW, 5, 5, frame, DOOR_X, FLOOR + dy, WALL + 1)
  // Curtains
  const velvet = std('#a2662c', 0.95, { side: THREE.DoubleSide })
  for (const s of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(36, 320, 60, 1)
    const p = geo.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 1.25) * 3.4 + Math.sin(p.getX(i) * 0.5) * 2)
    geo.computeVertexNormals()
    add(geo, velvet, DOOR_X + s * (doorW / 2 + 9), FLOOR + 162, WALL + 14)
  }

  // Fireplace
  const stone = std('#b9ab92', 0.75)
  const soot = std('#ffffff', 1, { map: texture(brick(), { repeat: [2, 1.4] }), side: THREE.DoubleSide })
  const fx = FIRE_X
  box(16, 78, 30, stone, fx - 48, FLOOR + 39, WALL + 14)
  box(16, 78, 30, stone, fx + 48, FLOOR + 39, WALL + 14)
  box(120, 20, 32, stone, fx, FLOOR + 82, WALL + 14)
  box(132, 6, 40, stone, fx, FLOOR + 95, WALL + 17)
  box(120, 5, 60, std('#39322c', 0.6), fx, FLOOR + 2.5, WALL + 34)
  box(82, 74, 1, soot, fx, FLOOR + 37, WALL + 4)
  box(1, 74, 26, soot, fx - 40, FLOOR + 37, WALL + 16)
  box(1, 74, 26, soot, fx + 40, FLOOR + 37, WALL + 16)
  const fireTex = texture(flames())
  const log = std('#2b1a12', 1)
  for (const [dx, dy, dz, r] of [[-10, 11, 20, 0.12], [12, 11, 17, -0.2], [0, 18, 18, 0.35]]) {
    const m = add(new THREE.CylinderGeometry(5, 5.6, 46, 10), log, fx + dx, FLOOR + dy, WALL + dz)
    m.rotation.set(0, r, Math.PI / 2 + r * 0.3)
  }
  for (const [dx, dz, w, h, power] of [[-6, 11, 62, 58, 1.5], [7, 22, 52, 44, 1.3]]) {
    const f = glow(new THREE.PlaneGeometry(w, h), '#ffffff', power, fx + dx, FLOOR + 9 + h / 2, WALL + dz, fireOnly)
    Object.assign(f.material, { map: fireTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  }
  glow(new THREE.BoxGeometry(50, 3, 14), '#ff4a12', 1.6, fx, FLOOR + 7, WALL + 19, fireOnly)
  // On the mantel: clock and candlesticks
  const brass = std('#b98a3e', 0.35, { metalness: 0.9 })
  for (const dx of [-52, 52]) {
    add(new THREE.CylinderGeometry(1.2, 4, 18, 12), brass, fx + dx, FLOOR + 107, WALL + 18)
    add(new THREE.CylinderGeometry(1.6, 1.6, 14, 12), std('#efe5cc'), fx + dx, FLOOR + 122, WALL + 18)
    glow(new THREE.SphereGeometry(1.9, 10, 10), '#ffb454', 14, fx + dx, FLOOR + 132, WALL + 18, roomOnly)
  }

  // Bookcases
  const shelfWood = std('#ffffff', 0.55, { map: texture(wood(512, 256, { seed: 8 })) })
  const covers = ['#7d2a2a', '#274a63', '#b08a45', '#2f5a45', '#5b3a52', '#c9b48a', '#8c5230', '#1f2f3f']
  const bookcase = (cx, w, h, d = 26) => {
    const z = WALL + 3 + d / 2
    box(w, 3, d, shelfWood, cx, FLOOR + h, z)
    box(3, h, d, shelfWood, cx - w / 2, FLOOR + h / 2, z)
    box(3, h, d, shelfWood, cx + w / 2, FLOOR + h / 2, z)
    box(w, h, 1.5, shelfWood, cx, FLOOR + h / 2, z - d / 2)
    for (let y = 7; y < h - 12; y += 31) {
      box(w, 2.4, d, shelfWood, cx, FLOOR + y, z)
      let x = cx - w / 2 + 3
      while (x < cx + w / 2 - 6) {
        if (rnd() < 0.07) { x += 6 + rnd() * 6; continue }
        const bw = 2 + rnd() * 3.4, bh = 17 + rnd() * 9
        box(bw - 0.3, bh, 17, std(covers[Math.floor(rnd() * covers.length)], 0.75), x + bw / 2, FLOOR + y + 1.2 + bh / 2, z + 1)
        x += bw
      }
    }
  }
  const lamp = (x, y, z) => {
    add(new THREE.CylinderGeometry(1.4, 7, 22, 16), brass, x, y + 11, z)
    const shade = glow(new THREE.CylinderGeometry(9, 15, 20, 24, 1, true), '#ffcf8f', 1.7, x, y + 31, z, roomOnly)
    shade.castShadow = false
    const bulb = new THREE.PointLight('#ffc995', 9000, 0, 2)
    bulb.position.set(x, y + 34, z + 20)
    scene.add(bulb)
    roomOnly.push(bulb)
  }
  if (compact) {
    lamp(8, FLOOR + 62, WALL + 18)
    box(44, 4, 28, shelfWood, 8, FLOOR + 60, WALL + 18)
    for (const dx of [-19, 19]) box(4, 60, 24, shelfWood, 8 + dx, FLOOR + 30, WALL + 18)
  } else {
    bookcase(0, 92, 88)
    lamp(-22, FLOOR + 90, WALL + 17)
    bookcase(-262, 130, 210, 30)
    bookcase(262, 130, 210, 30)
  }

  // Three chairs around the table (the fourth is yours)
  const leather = std('#6e2a26', 0.5)
  const chairWood = std('#4a2817', 0.45)
  const chair = (x, z, turn) => {
    const c = new THREE.Group()
    c.position.set(x, FLOOR, z)
    c.rotation.y = turn
    scene.add(c)
    box(50, 9, 48, leather, 0, 44, 0, c)
    box(52, 5, 50, chairWood, 0, 38, 0, c)
    for (const [lx, lz] of [[-22, 20], [22, 20], [-22, -20], [22, -20]]) box(5, 38, 5, chairWood, lx, 19, lz, c)
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(2.4, 2.8, 60, 12), chairWood, s * 23, 70, -22, c)
    const back = box(41, 38, 6, leather, 0, 76, -22, c)
    back.rotation.x = -0.06
    const rail = add(new THREE.CapsuleGeometry(3.4, 46, 6, 12), chairWood, 0, 99, -23, c)
    rail.rotation.z = Math.PI / 2
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(3.8, 14, 12), brass, s * 27, 99, -23, c)
  }
  chair(0, -84, 0)
  chair(-88, 0, Math.PI / 2)
  chair(88, 0, -Math.PI / 2)

  // The table only throws its shadow here; it is drawn live on top.
  const shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  const top = add(new THREE.CylinderGeometry(47, 47, 6, 40), shadowOnly, 0, -4, 0)
  top.receiveShadow = false
  const foot = std('#4a2817', 0.5)
  add(new THREE.CylinderGeometry(6, 9, 60, 20), foot, 0, FLOOR + 32, 0)
  add(new THREE.CylinderGeometry(26, 30, 5, 32), foot, 0, FLOOR + 3, 0)

  // Light
  const light = (l, x, y, z, list, shadow = 0) => {
    l.position.set(x, y, z)
    if (shadow) {
      l.castShadow = true
      l.shadow.mapSize.set(shadow, shadow)
      l.shadow.bias = -0.002
      l.shadow.normalBias = 0.6
      l.shadow.radius = 5
      l.shadow.camera.near = 5
      l.shadow.camera.far = 700
    }
    scene.add(l)
    list.push(l)
    return l
  }
  light(new THREE.HemisphereLight('#7f97b8', '#5a3a22', 0.55), 0, 1, 0, roomOnly)
  const pendant = light(new THREE.SpotLight('#ffd9a0', 30000, 0, 1.15, 0.8, 2), 0, 85, 0, roomOnly, 2048)
  pendant.target.position.set(0, FLOOR, 0)
  scene.add(pendant.target)
  const moon = light(new THREE.SpotLight('#9dbbf0', 120000, 0, 0.5, 0.4, 2), DOOR_X + 60, 190, WALL - 250, roomOnly, 2048)
  moon.target.position.set(DOOR_X - 24, FLOOR, WALL + 120)
  scene.add(moon.target)
  light(new THREE.PointLight('#ff9a55', 15000, 0, 2), fx, FLOOR + 38, WALL + 42, fireOnly, 1024)
  light(new THREE.PointLight('#ff7a30', 1600, 0, 2), fx, FLOOR + 34, WALL + 16, fireOnly)

  return { scene, fireOnly, roomOnly }
}

const blurMaterial = () => new THREE.ShaderMaterial({
  uniforms: {
    tColor: { value: null }, tDepth: { value: null }, near: { value: 1 }, far: { value: 1 },
    focus: { value: 90 }, strength: { value: 0.02 }, aspect: { value: 1 }
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `
    varying vec2 vUv;
    uniform sampler2D tColor, tDepth;
    uniform float near, far, focus, strength, aspect;
    float dist(vec2 p) {
      float z = textureLod(tDepth, p, 0.).x;
      return near * far / (far - z * (far - near));
    }
    float coc(float d) { return strength * clamp((d - focus) / d, 0., 1.); }
    void main() {
      float here = dist(vUv);
      float radius = coc(here);
      vec3 sum = vec3(0.); float weight = 0.;
      // Golden-angle disc. A sample counts if its own blur reaches this pixel.
      for (int i = 0; i < 180; i++) {
        float r = sqrt((float(i) + .5) / 180.);
        float a = float(i) * 2.399963;
        vec2 o = vec2(cos(a), sin(a) * aspect) * r * strength;
        vec2 p = clamp(vUv + o, 0., 1.);
        float d = dist(p);
        float c = d > here ? min(coc(d), max(radius, .0008)) : coc(d);
        float w = smoothstep(r * strength - .0012, r * strength + .0012, c) / max(c * c * 1e4, .02);
        sum += min(textureLod(tColor, p, 0.).rgb, vec3(6.)) * w; weight += w;
      }
      gl_FragColor = vec4(weight > 0. ? sum / weight : textureLod(tColor, vUv, 0.).rgb, 1.);
    }`,
  depthTest: false,
  depthWrite: false
})

export class Backdrop {
  constructor () {
    const type = THREE.HalfFloatType
    this.targets = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false }))
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tRoom: { value: this.targets[0].texture },
        tFire: { value: this.targets[1].texture },
        flicker: { value: 1 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }`,
      fragmentShader: `
        uniform sampler2D tRoom, tFire; uniform float flicker; varying vec2 vUv;
        void main() {
          gl_FragColor = vec4(texture2D(tRoom, vUv).rgb + texture2D(tFire, vUv).rgb * flicker, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      depthTest: false,
      depthWrite: false
    })
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -1000
  }

  /** Renders the room for this camera and size. Takes a moment, runs once. */
  bake (renderer, camera, width, height, compact) {
    const scale = Math.min(1, 1500 / Math.max(width, height)) * 1.25
    const w = Math.round(width * scale), h = Math.round(height * scale)
    const { scene, fireOnly, roomOnly } = buildRoom(compact)
    const cam = camera.clone()
    cam.near = 20
    cam.far = 900
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()

    const sharp = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(w, h) })
    const blur = blurMaterial()
    Object.assign(blur.uniforms.tColor, { value: sharp.texture })
    Object.assign(blur.uniforms.tDepth, { value: sharp.depthTexture })
    blur.uniforms.near.value = cam.near
    blur.uniforms.far.value = cam.far
    blur.uniforms.aspect.value = w / h
    blur.uniforms.strength.value = 0.0062 * Math.min(1, h / w) + 0.0012
    const quad = new FullScreenQuad(blur)

    const black = new THREE.Color(0)
    const before = { target: renderer.getRenderTarget(), auto: renderer.shadowMap.autoUpdate, tone: renderer.toneMapping }
    renderer.shadowMap.autoUpdate = true
    renderer.toneMapping = THREE.NoToneMapping
    const off = list => {
      const undo = list.map(o => {
        if (o.isLight) { o.visible = false; return () => { o.visible = true } }
        const c = o.material.color.clone()
        o.material.color.copy(black)
        return () => o.material.color.copy(c)
      })
      return () => undo.forEach(f => f())
    }
    for (const [i, hidden] of [[0, fireOnly], [1, roomOnly]]) {
      const undo = off(hidden)
      const bg = scene.background
      if (i) scene.background = black
      renderer.setRenderTarget(sharp)
      renderer.clear()
      renderer.render(scene, cam)
      this.targets[i].setSize(w, h)
      renderer.setRenderTarget(this.targets[i])
      quad.render(renderer)
      scene.background = bg
      undo()
    }
    renderer.setRenderTarget(before.target)
    renderer.shadowMap.autoUpdate = before.auto
    renderer.toneMapping = before.tone
    quad.dispose()
    blur.dispose()
    sharp.depthTexture.dispose()
    sharp.dispose()
    disposeTree(scene)
  }

  dispose () {
    this.targets.forEach(t => t.dispose())
    this.material.dispose()
    this.mesh.geometry.dispose()
  }
}
