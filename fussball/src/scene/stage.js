// Renderer, camera, lights and everything that moves. The game only uses the
// public methods; it knows the pitch in its own units (see core/sim.js).
import * as THREE from 'three'
import { Backdrop } from './backdrop.js'
import { buildPitch } from './pitch.js'
import { buildSuitcase } from './suitcase.js'
import { painter, buildFigure, footballTexture, TEAM } from './figures.js'
import { TOP, SUN, caseSize } from './case.js'
import { LEVELS, ORDER, guessLevel, watchFrames } from './quality.js'
import { texture, disposeTree, random } from './util.js'
import { sunPattern, blob } from './textures.js'
import { FIELD, KINDS, BALL_R } from '../core/sim.js'

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const NUMBERS = ['7', '9', '4', '10']
const DOTS = 260
const near = (a, b, k) => a + (b - a) * k
const flatDot = () => new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2)

export class Stage {
  constructor (container, { quality = 'auto' } = {}) {
    this.container = container
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.PCFShadowMap
    r.toneMapping = THREE.NeutralToneMapping
    this.canvas = r.domElement
    container.append(this.canvas)
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(38, 1, 6, 420)
    this.backdrop = new Backdrop()
    this.scene.add(this.backdrop.mesh)
    this.view = 'start'
    this.side = 0 // the team at the left or the bottom edge
    this.margins = { top: 60, bottom: 110, side: 14 }
    this.score = [0, 0]
    this.bits = []
    this.listeners = []
    this.ray = new THREE.Raycaster()
    this.watch = watchFrames(() => {
      const lower = ORDER[ORDER.indexOf(this.level) - 1]
      if (this.quality === 'auto' && lower) this.pendingLevel = lower
    })
    this.setQuality(quality)
    this.observer = new ResizeObserver(() => { clearTimeout(this.resizeTimer); this.resizeTimer = setTimeout(() => this.frameCamera(), 120) })
    this.observer.observe(container)
    this.last = performance.now()
    this.loop = this.loop.bind(this)
    this.raf = requestAnimationFrame(this.loop)
  }

  onFrame (fn) { this.listeners.push(fn) }
  size () { return [Math.max(1, this.container.clientWidth), Math.max(1, this.container.clientHeight)] }

  // ---- Building ----------------------------------------------------------------

  setQuality (quality) {
    this.quality = quality
    this.watch.reset()
    this.level = quality === 'auto' ? guessLevel(this.renderer.getContext()) : quality
    this.build()
  }

  build () {
    const c = this.config = LEVELS[this.level]
    const [w, h] = this.size()
    this.tall = w / h < 0.95
    if (this.world) { this.scene.remove(this.world); disposeTree(this.world) }
    this.env?.dispose()
    this.env = c.lit ? reflections(this.renderer) : null
    this.renderer.setPixelRatio(Math.min(devicePixelRatio * (c.supersample || 1), c.pixelRatio))
    this.renderer.setSize(w, h)
    this.world = new THREE.Group()
    this.scene.add(this.world)
    const paint = this.paint = painter(c, this.env?.texture)
    const shadows = c.shadowLights > 0
    this.world.add(buildLights(c))
    const suitcase = buildSuitcase(c, paint, this.tall)
    this.blocks = suitcase.score
    this.blocks.forEach((b, t) => b.show(this.score[t]))
    this.world.add(suitcase.group)

    const game = this.game = new THREE.Group()
    this.world.add(game)
    game.add(buildPitch(c, paint).group)
    const old = this.toys
    this.toys = KINDS.map((k, i) => {
      const toy = buildFigure(k.key, k.team, NUMBERS[i], paint, shadows)
      Object.assign(toy, { wind: old?.[i].wind || 0, phase: 0 })
      game.add(toy.root)
      return toy
    })
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 40, 28), paint('#ffffff', { map: footballTexture(), rough: 0.5, coat: 0.35 }))
    this.ball.castShadow = this.ball.receiveShadow = shadows
    // Shows through whoever stands in front of the ball, so that you can always aim.
    const ghost = new THREE.Mesh(this.ball.geometry, new THREE.MeshBasicMaterial({ map: this.ball.material.map, transparent: true, opacity: 0.6, depthFunc: THREE.GreaterDepth, depthWrite: false }))
    ghost.renderOrder = 5
    this.ball.add(ghost)
    game.add(this.ball)
    const shade = new THREE.MeshBasicMaterial({ map: texture(blob()), color: '#0f1a08', transparent: true, depthWrite: false, opacity: shadows ? 0.42 : 0.85 })
    this.blobs = Array.from({ length: 5 }, (_, i) => {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shade)
      b.rotation.x = -Math.PI / 2
      b.scale.setScalar(i ? 7.6 : 4.2)
      game.add(b)
      return b
    })
    const many = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; game.add(m); return m }
    this.dots = many(flatDot(), new THREE.MeshBasicMaterial({ color: '#ffffff' }), DOTS)
    // Arrows and rings: once on the felt, once faintly through whatever is in front
    this.signs = new THREE.BufferGeometry()
    for (const [opacity, depthFunc] of [[1, THREE.LessEqualDepth], [0.4, THREE.GreaterDepth]]) {
      const m = new THREE.Mesh(this.signs, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, depthFunc, depthWrite: false, side: THREE.DoubleSide }))
      m.frustumCulled = false
      m.renderOrder = 4
      game.add(m)
    }
    this.confetti = many(new THREE.PlaneGeometry(0.7, 0.45), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 160)
    // A ring under the figure that is yours
    this.rings = [0, 1].map(() => {
      const m = new THREE.Mesh(new THREE.RingGeometry(2.95, 3.4, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: 0.95 }))
      m.visible = false
      game.add(m)
      return m
    })
    this.buildDust(c)
    this.drawDots(this.dotList || [])
    this.drawSigns(this.signList || [])
    this.frameCamera()
  }

  buildDust (c) {
    this.dust = null
    if (!c.dust) return
    const rnd = random(77), pos = new Float32Array(c.dust * 3)
    this.dustSeeds = Array.from({ length: c.dust }, (_, i) => { pos.set([(rnd() - 0.5) * 110, 8 + rnd() * 52, (rnd() - 0.6) * 90], i * 3); return [rnd() * 6, 0.4 + rnd(), rnd() * 6] })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    this.dust = new THREE.Points(geo, new THREE.PointsMaterial({ map: texture(blob()), color: '#ffedc4', size: 0.62, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }))
    this.dust.frustumCulled = false
    this.dustHome = pos.slice()
    this.world.add(this.dust)
  }

  // ---- Camera ------------------------------------------------------------------

  /** 'start' looks at the open suitcase, 'play' at the whole pitch from above. */
  setView (view, side = this.side) {
    if (view === this.view && side === this.side) return
    this.view = view
    this.side = side
    this.frameCamera()
  }

  setMargins (margins) {
    if (Object.keys(margins).every(k => Math.abs(this.margins[k] - margins[k]) < 6)) return
    Object.assign(this.margins, margins)
    if (this.view === 'play') this.frameCamera()
  }

  frameCamera () {
    const [w, h] = this.size(), a = w / h
    if (this.tall !== a < 0.95) return this.build()
    const cam = this.camera, tall = this.tall
    cam.aspect = a
    this.game.rotation.y = (tall ? Math.PI / 2 : 0) + (this.side ? Math.PI : 0)
    // The score stands on the side of its goal
    this.blocks.forEach((b, t) => { b.holder.position.x = Math.abs(b.holder.position.x) * (t === this.side ? -1 : 1) })
    if (this.view === 'start') {
      if (tall) { cam.fov = 46; cam.position.set(17, 38, 72); cam.lookAt(0, 7, -4) } else {
        cam.fov = 36
        const k = Math.max(1, 1.6 / a)
        cam.position.set(-6, 36 * k, 82 * k)
        cam.lookAt(2, 9, -14)
      }
      cam.updateProjectionMatrix()
    } else this.fitPitch(w, h)
    cam.updateMatrixWorld()
    this.game.updateMatrixWorld(true)
    this.renderer.setSize(w, h)
    this.canvas.style.width = this.canvas.style.height = '100%'
    this.backdrop.bake(this.renderer, cam, w, h, { most: this.config.backdrop, tall, focus: this.view === 'start' ? 118 : 112 })
    this.effects(w, h)
    this.framed?.()
  }

  /** Puts pitch, goals and score blocks as large as possible between the controls. */
  fitPitch (w, h) {
    const cam = this.camera, tall = this.tall, size = caseSize(tall)
    cam.fov = tall ? 40 : 36
    const tilt = (tall ? 63 : 48) * Math.PI / 180
    const gx = tall ? FIELD.h / 2 + 1.6 : FIELD.w / 2 + FIELD.depth + 0.8
    const gz = tall ? FIELD.w / 2 + FIELD.depth + 0.8 : FIELD.h / 2 + 1.6
    const pts = []
    for (const s of [-1, 1]) pts.push([s * gx, TOP + 1, gz], [s * gx, TOP + 1, -gz], [s * 8, TOP + 5.2, size.back + 4])
    const m = this.margins
    const lo = -1 + 2 * m.bottom / h, hi = 1 - 2 * m.top / h, wide = 1 - 2 * m.side / w
    let d = 90, tz = 0
    const v = new THREE.Vector3()
    for (let i = 0; i < 40; i++) {
      cam.position.set(0, TOP + Math.sin(tilt) * d, tz + Math.cos(tilt) * d)
      cam.lookAt(0, TOP, tz)
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld()
      let x = 0, y0 = 9, y1 = -9
      for (const p of pts) { v.set(...p).project(cam); x = Math.max(x, Math.abs(v.x)); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y) }
      const grow = Math.max(x / wide, (y1 - y0) / (hi - lo))
      d *= 1 + (grow - 1) * 0.7
      tz += ((lo + hi) / 2 - (y0 + y1) / 2) * d * Math.tan(cam.fov * Math.PI / 360) / Math.sin(tilt) * 0.7
    }
  }

  async effects (w, h) {
    const token = this.token = {}
    this.composer?.passes.forEach(p => p.dispose?.())
    this.composer?.dispose()
    this.composer = null
    if (!this.config.ao) return
    const { createComposer } = await import('./effects.js')
    if (token === this.token && !this.disposed) this.composer = createComposer(this.renderer, this.scene, this.camera, w, h)
  }

  // ---- For the game --------------------------------------------------------------

  /** Shows a state { ball, men } as the simulation or the server gives it. */
  pose (state, dt, { running = false } = {}) {
    state.men.forEach((m, i) => {
      const t = this.toys[i], speed = t.at ? Math.min(90, Math.hypot(m.x - t.at.x, m.y - t.at.y) / Math.max(dt, 0.004)) : 0
      t.at = { x: m.x, y: m.y }
      t.v = near(t.v || 0, running ? speed : 0, 0.35)
      t.root.position.set(m.x, TOP + m.z, m.y)
      let d = m.a - t.root.rotation.y
      d = Math.atan2(Math.sin(d), Math.cos(d))
      t.root.rotation.y += d * Math.min(1, dt * 14)
      // Tin toys waddle
      const go = calm ? 0 : Math.min(1, t.v / 14)
      t.phase += dt * (6 + t.v * 0.55)
      t.toy.rotation.z = Math.sin(t.phase) * 0.13 * go
      t.toy.position.y = Math.abs(Math.sin(t.phase)) * 0.4 * go
      t.toy.rotation.x = near(t.toy.rotation.x, m.z > 0.2 ? 0.25 : 0, 0.2)
      if (running && t.v > 0.5) t.key.rotation.z -= t.v * dt * 0.35
      else if (!running) t.key.rotation.z = near(t.key.rotation.z, t.wind * 9, Math.min(1, dt * 12))
      const b = this.blobs[i + 1]
      b.position.set(m.x, TOP + 0.025 + i * 0.002, m.y)
      b.scale.setScalar(7.6 - Math.min(3, m.z) * 0.7)
    })
    const b = state.ball, o = this.ballAt || b, dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy)
    if (d > 8) this.ball.quaternion.identity()
    else if (d > 1e-4) this.ball.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(dy / d, 0, -dx / d), d / BALL_R))
    this.ballAt = { x: b.x, y: b.y }
    this.ball.position.set(b.x, TOP + BALL_R, b.y)
    this.blobs[0].position.set(b.x, TOP + 0.03, b.y)
  }

  /** list: [x, y, radius, colour] on the felt */
  drawDots (list) {
    this.dotList = list
    const m = new THREE.Matrix4(), color = new THREE.Color()
    const n = Math.min(DOTS, list.length)
    for (let i = 0; i < n; i++) {
      const [x, y, r, c] = list[i]
      this.dots.setMatrixAt(i, m.makeScale(r, 1, r).setPosition(x, TOP + 0.06 + i * 0.0003, y))
      this.dots.setColorAt(i, color.set(c))
    }
    this.dots.count = n
    this.dots.instanceMatrix.needsUpdate = true
    if (this.dots.instanceColor) this.dots.instanceColor.needsUpdate = true
  }

  /** Flat shapes on the felt, later ones on top: { points: [[x, y], …] (convex), color, alpha } or { ring: [x, y, inner, outer], color, alpha } */
  drawSigns (list) {
    this.signList = list
    const at = [], tint = [], c = new THREE.Color()
    for (const { points, ring, color, alpha = 1 } of list) {
      c.set(color)
      const put = ([x, y]) => { at.push(x, TOP + 0.08, y); tint.push(c.r, c.g, c.b, alpha) }
      if (points) for (let i = 2; i < points.length; i++) [points[0], points[i - 1], points[i]].forEach(put)
      if (ring) {
        const [x, y, r0, r1] = ring, n = 40, p = (r, i) => [x + Math.cos(i / n * 2 * Math.PI) * r, y + Math.sin(i / n * 2 * Math.PI) * r]
        for (let i = 0; i < n; i++) [p(r0, i), p(r1, i), p(r1, i + 1), p(r0, i), p(r1, i + 1), p(r0, i + 1)].forEach(put)
      }
    }
    this.signs.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    this.signs.setAttribute('color', new THREE.Float32BufferAttribute(tint, 4))
  }

  /** Marks figures: [{ x, y, color }] */
  mark (list) {
    this.rings.forEach((r, i) => {
      r.visible = Boolean(list[i])
      if (list[i]) { r.position.set(list[i].x, TOP + 0.05, list[i].y); r.material.color.set(list[i].color) }
    })
  }

  setScore (score, animate = false) {
    score.forEach((n, t) => {
      if (n === this.score[t]) return
      const b = this.blocks[t]
      if (animate && !calm) { b.prepare(n); b.roll = { n, t: 0 } } else b.show(n)
    })
    this.score = [...score]
  }

  party (team) {
    if (calm) return
    const x = (team ? -1 : 1) * FIELD.w / 2, c = new THREE.Color()
    this.bits = Array.from({ length: 160 }, (_, i) => {
      this.confetti.setColorAt(i, c.set([TEAM[team].main, '#fff3d6', '#efb743'][i % 3]))
      return { p: [x, TOP + 5, (Math.random() - 0.5) * 10], v: [(Math.random() - 0.5) * 26 - x * 0.25, 14 + Math.random() * 22, (Math.random() - 0.5) * 30], r: Math.random() * 6, s: 4 + Math.random() * 8 }
    })
    this.confetti.count = 160
    this.confetti.instanceColor.needsUpdate = true
  }

  clearParty () { this.bits = []; this.confetti.count = 0 }

  /** Point of the page -> place on the pitch, at a height above the felt. */
  toField (clientX, clientY, height = 0) {
    const r = this.canvas.getBoundingClientRect()
    this.ray.setFromCamera(new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, 1 - (clientY - r.top) / r.height * 2), this.camera)
    const p = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP - height), new THREE.Vector3())
    if (!p) return null
    this.game.worldToLocal(p)
    return { x: p.x, y: p.z }
  }

  /** Place on the pitch -> pixel inside the container. */
  toScreen (x, y, height = 0) {
    const p = this.game.localToWorld(new THREE.Vector3(x, TOP + height, y)).project(this.camera)
    const [w, h] = this.size()
    return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h }
  }

  /** Small pictures of the four figures for the menus. */
  portraits (px = 240) {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 1, 100)
    cam.position.set(7, 8.5, 27)
    cam.lookAt(0, 5.2, 0)
    scene.add(new THREE.HemisphereLight('#ffffff', '#b98a5c', 1.7))
    const key = new THREE.DirectionalLight('#fff0d5', 2.6)
    key.position.set(-10, 14, 14)
    scene.add(key)
    const target = new THREE.WebGLRenderTarget(px, px, { samples: 4 })
    const r = this.renderer, bytes = new Uint8Array(px * px * 4), clear = r.getClearAlpha()
    const enc = Array.from({ length: 256 }, (_, i) => { const v = i / 255; return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)) })
    const pictures = KINDS.map((k, i) => {
      const toy = buildFigure(k.key, k.team, NUMBERS[i], this.paint, false)
      toy.root.rotation.y = 0.12
      scene.add(toy.root)
      r.setRenderTarget(target)
      r.setClearAlpha(0)
      r.clear()
      r.render(scene, cam)
      r.readRenderTargetPixels(target, 0, 0, px, px, bytes)
      scene.remove(toy.root)
      toy.root.traverse(o => o.geometry?.dispose())
      const c = document.createElement('canvas')
      c.width = c.height = px
      const g = c.getContext('2d'), img = g.createImageData(px, px)
      for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
        const s = ((px - 1 - y) * px + x) * 4, d = (y * px + x) * 4, al = bytes[s + 3] || 1
        for (let n = 0; n < 3; n++) img.data[d + n] = enc[Math.min(255, Math.round(bytes[s + n] * 255 / al))]
        img.data[d + 3] = bytes[s + 3]
      }
      g.putImageData(img, 0, 0)
      return c.toDataURL()
    })
    r.setRenderTarget(null)
    r.setClearAlpha(clear)
    target.dispose()
    return pictures
  }

  // ---- Every picture --------------------------------------------------------------

  loop (now) {
    this.raf = requestAnimationFrame(this.loop)
    const ms = now - this.last
    // Quiet moments do with about 30 pictures a second.
    if (!this.busy && ms < 30) return
    this.last = now
    if (this.busy) this.watch.frame(ms)
    this.tick(Math.min(0.05, ms / 1000), now)
    if (this.pendingLevel && !this.busy) {
      this.level = this.pendingLevel
      this.pendingLevel = null
      this.build()
    }
  }

  tick (dt, now) {
    for (const fn of this.listeners) fn(dt, now)
    for (const b of this.blocks) {
      if (!b.roll) continue
      const t = b.roll.t = Math.min(1, b.roll.t + dt / 0.75), e = t * t * (3 - 2 * t)
      b.rotation.x = e * Math.PI / 2
      b.position.y = Math.sin(t * Math.PI) * 3.4
      if (t === 1) { b.show(b.roll.n); b.position.y = 0; b.roll = null }
    }
    this.moveConfetti(dt)
    if (this.dust && !calm) {
      const p = this.dust.geometry.attributes.position, t = now / 1000
      this.dustSeeds.forEach(([a, v, b], i) => p.setXYZ(i, this.dustHome[i * 3] + Math.sin(t * 0.13 * v + a) * 9, this.dustHome[i * 3 + 1] + Math.sin(t * 0.17 * v + b) * 5, this.dustHome[i * 3 + 2] + Math.cos(t * 0.11 * v + a) * 7))
      p.needsUpdate = true
    }
    if (this.composer) this.composer.render()
    else this.renderer.render(this.scene, this.camera)
  }

  moveConfetti (dt) {
    if (!this.confetti.count || !this.bits.length) return
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), e = new THREE.Euler()
    this.bits.forEach((c, i) => {
      const lying = c.p[1] <= TOP + 0.1
      if (!lying) {
        c.v[1] -= 32 * dt
        for (let k = 0; k < 3; k++) { c.v[k] *= 1 - 1.3 * dt; c.p[k] += c.v[k] * dt }
        c.r += c.s * dt
      }
      q.setFromEuler(e.set(lying ? -Math.PI / 2 : c.r, lying ? 0 : c.r * 0.7, c.r * 0.4))
      this.confetti.setMatrixAt(i, m.compose(p.set(...c.p), q, s))
    })
    this.confetti.instanceMatrix.needsUpdate = true
  }

  dispose () {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    clearTimeout(this.resizeTimer)
    this.observer.disconnect()
    this.composer?.passes.forEach(p => p.dispose?.())
    this.composer?.dispose()
    disposeTree(this.world)
    this.env?.dispose()
    this.backdrop.dispose()
    this.renderer.dispose()
    this.canvas.remove()
  }
}

/** Bright panels around the toys, only for reflections: window, sky, wood. */
function reflections (renderer) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#8d7a5f')
  const panel = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    scene.add(m)
  }
  panel('#fff1d0', 9, 2.6, 4, -7, 7, 2.6)
  panel('#fff1d0', 9, 2.6, 4, -7.4, 6.4, -0.6)
  panel('#cfe5ff', 3.2, 4, 7, -4, 3, -9)
  panel('#f1e4cd', 1, 16, 8, 4, 8, 6)
  panel('#6d4a2c', 0.8, 20, 20, 0, -6, 0)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const target = pmrem.fromScene(scene, 0.03)
  pmrem.dispose()
  disposeTree(scene)
  return target
}

function buildLights (level) {
  const group = new THREE.Group(), n = level.shadowLights
  if (!level.lit) {
    const sun = new THREE.DirectionalLight('#ffe9c4', 2.5)
    sun.position.set(...SUN.at)
    group.add(sun)
  } else {
    // On the highest level the sun is three lights side by side: their shadows
    // overlap into an edge that gets softer with distance.
    const spots = n > 1 ? [[-2.2, -2.2], [2.6, -0.6], [-0.4, 2.8]] : [[0, 0]]
    const pattern = texture(sunPattern(0.45), { srgb: false })
    for (const [dy, dz] of spots) {
      const l = new THREE.SpotLight('#ffe2b0', 4.3 / spots.length, 0, SUN.angle, 0.3, 0)
      l.position.set(SUN.at[0], SUN.at[1] + dy, SUN.at[2] + dz)
      l.target.position.set(...SUN.to)
      l.map = pattern
      l.castShadow = true
      l.shadow.mapSize.set(level.shadowMap, level.shadowMap)
      l.shadow.camera.near = 90
      l.shadow.camera.far = 330
      l.shadow.bias = -0.0006
      l.shadow.normalBias = 0.06
      l.shadow.radius = n > 1 ? 2.6 : 3
      group.add(l, l.target)
    }
  }
  // Sky light from the gable window, and brightness for the side we look at
  const front = new THREE.DirectionalLight('#fff4e2', level.lit ? 0.9 : 0.8)
  front.position.set(20, 40, 90)
  const window = new THREE.DirectionalLight('#dcebff', 0.7)
  window.position.set(-70, 60, -150)
  group.add(front, window, new THREE.HemisphereLight('#eaf2fb', '#a87a4e', level.lit ? 0.95 : 1.35))
  return group
}
