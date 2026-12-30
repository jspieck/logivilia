// Renderer, camera, lights and everything that moves. The game only uses the
// public methods; it speaks in the units of the physics (core/course.js).
import * as THREE from 'three'
import { Backdrop } from './backdrop.js'
import { buildCourse } from './course3d.js'
import { painter, buildFigure, ballTexture, FIGURES } from './figures.js'
import { TOP, SUN, ROW } from './place.js'
import { LEVELS, ORDER, guessLevel, watchFrames } from './quality.js'
import { texture, disposeTree } from './util.js'
import { leafShade, blob } from './textures.js'
import { compile, height, R } from '../core/course.js'

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const DOTS = 90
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
    this.camera = new THREE.PerspectiveCamera(34, 1, 6, 520)
    this.backdrop = new Backdrop()
    this.scene.add(this.backdrop.mesh)
    this.view = 'start'
    this.margins = { top: 60, bottom: 90, side: 14 }
    this.zoom = { k: 1, want: 1, x: 0.5, y: 0.5, wantX: 0.5, wantY: 0.5 }
    // Turning: the course turns on the table like a tray, the garden stays. angle 0 is the usual view.
    this.spin = { now: 0, want: 0, held: false, stale: false }
    this.players = [0, 1, 2, 3] // which animals stand there
    this.bits = []
    this.listeners = []
    this.ray = new THREE.Raycaster()
    this.time = 0 // of the moving parts
    this.keys = []
    this.watch = watchFrames(() => {
      const lower = ORDER[ORDER.indexOf(this.level) - 1]
      if (this.quality === 'auto' && lower) this.pendingLevel = lower
    })
    this.level = quality === 'auto' ? guessLevel(r.getContext()) : quality
    this.quality = quality
    this.observer = new ResizeObserver(() => { clearTimeout(this.resizeTimer); this.resizeTimer = setTimeout(() => { if (this.C) this.frameCamera() }, 120) })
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

  /** Puts a course on the table. number: what the flag says. */
  setCourse (course, number, view = this.view) {
    if (this.C?.course === course && this.number === number && this.view === view) return
    this.C = this.C?.course === course ? this.C : compile(course)
    this.number = number
    this.view = view
    this.resetZoom()
    Object.assign(this.spin, { now: 0, want: 0, held: false, stale: false })
    this.build()
  }

  setPlayers (list) {
    if (list.join() === this.players.join()) return
    this.players = list
    this.placeFigures()
  }

  build () {
    const c = this.config = LEVELS[this.level], { C } = this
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
    paint.env = this.env?.texture || null
    const shadows = c.shadowLights > 0
    this.world.add(buildLights(c))
    // turn: rotates the course on upright screens; inside it the physics' coordinates
    this.turn = new THREE.Group()
    this.world.add(this.turn)
    this.game = new THREE.Group()
    this.game.position.set(-C.w / 2, TOP, -C.h / 2)
    this.turn.add(this.game)
    this.model = buildCourse(C, c, paint, this.number)
    this.game.add(this.model.group)

    this.balls = FIGURES.map(f => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 22), paint('#ffffff', { map: ballTexture(f), rough: 0.3, coat: 0.8 }))
      m.castShadow = m.receiveShadow = shadows
      m.visible = false
      // Shows through whatever stands before the ball, so it is never lost.
      const ghost = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ map: m.material.map, transparent: true, opacity: 0.45, depthFunc: THREE.GreaterDepth, depthWrite: false }))
      ghost.renderOrder = 5
      m.add(ghost)
      this.game.add(m)
      return m
    })
    const shade = new THREE.MeshBasicMaterial({ map: texture(blob()), color: '#1a1a10', transparent: true, depthWrite: false, opacity: shadows ? 0.4 : 0.75 })
    this.blobs = FIGURES.map(() => { const b = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade); b.visible = false; b.scale.setScalar(2.9); this.game.add(b); return b })

    this.figures = FIGURES.map(f => { const toy = buildFigure(f, paint, shadows); toy.joy = 0; this.turn.add(toy.root); return toy })
    // The table is only a picture, so the animals bring their own shadow.
    const soft = new THREE.MeshBasicMaterial({ map: texture(blob()), color: '#2a2618', transparent: true, depthWrite: false, opacity: 0.5 })
    for (const f of this.figures) { const b = new THREE.Mesh(new THREE.PlaneGeometry(11, 5.4).rotateX(-Math.PI / 2), soft); b.position.set(-3, 0.06, -0.8); f.root.add(b) }
    const many = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; this.game.add(m); return m }
    this.dots = many(flatDot(), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthTest: false }), DOTS)
    this.dots.renderOrder = 7
    this.signs = new THREE.BufferGeometry()
    const arrow = new THREE.Mesh(this.signs, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, side: THREE.DoubleSide }))
    arrow.frustumCulled = false
    arrow.renderOrder = 6
    this.game.add(arrow)
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.95, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: 0.95, depthTest: false }))
    this.ring.renderOrder = 4
    this.ring.visible = false
    this.game.add(this.ring)
    this.confetti = many(new THREE.PlaneGeometry(0.6, 0.4), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 140)
    this.drops = many(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshLambertMaterial({ color: '#bfe6f2' }), 26)
    this.spray = []
    this.poses = this.poses || []
    this.showBalls(this.poses)
    this.drawDots(this.dotList || [])
    this.drawSigns(this.signList || [])
    this.frameCamera()
  }

  /** The animals watch from behind the course. */
  placeFigures () {
    const list = this.players, back = -this.depth - ROW
    const wide = this.breadth, step = Math.min(13, wide * 2 / Math.max(1, list.length))
    this.figures.forEach((f, i) => {
      const k = list.indexOf(i)
      f.root.visible = k >= 0
      if (k < 0) return
      f.home = [(k - (list.length - 1) / 2) * step, 0, back]
      f.root.position.set(...f.home)
      f.root.scale.setScalar(0.95)
      f.root.rotation.y = 0
    })
  }

  // ---- Camera ------------------------------------------------------------------

  setMargins (margins) {
    if (Object.keys(margins).every(k => Math.abs(this.margins[k] - margins[k]) < 8)) return
    Object.assign(this.margins, margins)
    if (this.view === 'play' && this.C) this.frameCamera()
  }

  frameCamera () {
    const [w, h] = this.size()
    if (this.tall !== w / h < 0.95) return this.build()
    this.pose(w, h)
    this.renderer.setSize(w, h)
    this.canvas.style.width = this.canvas.style.height = '100%'
    this.paintGarden(w, h)
    this.applyZoom()
    this.effects(w, h)
    this.framed?.()
  }

  /** Course, animals and camera for the present angle. */
  pose (w, h) {
    const { C, tall } = this, cam = this.camera
    // Upright, the course runs from the bottom to the top. Some courses are best seen from an angle.
    const a = this.spin.now + (tall ? Math.PI / 2 : this.view === 'play' ? (C.course.view || 0) * Math.PI / 180 : 0)
    const c = Math.cos(a), s = Math.sin(a), x = C.w / 2, z = C.h / 2
    this.game.rotation.y = a
    this.game.position.set(-(x * c + z * s), TOP, x * s - z * c)
    this.corners = [[-x, -z], [x, -z], [x, z], [-x, z]].map(([p, q]) => [p * c + q * s, q * c - p * s])
    this.breadth = Math.max(...this.corners.map(p => p[0]))
    this.depth = Math.max(...this.corners.map(p => p[1]))
    this.placeFigures()
    cam.aspect = w / h
    cam.clearViewOffset()
    this.fit(w, h)
    cam.updateMatrixWorld()
    this.world.updateMatrixWorld(true)
  }

  /** The garden from where the camera is now. soft: comes in gently over the old picture. */
  paintGarden (w, h, soft = false) {
    const { camera: cam, tall } = this
    this.spin.stale = false
    // For its shadow the course itself stands in the garden while that is drawn.
    const parent = this.turn.parent
    this.model.tick(this.time, 0, 0, this.keys)
    const hidden = [...this.balls, ...this.blobs, this.dots, this.ring, ...this.figures.map(f => f.root)].map(o => [o, o.visible])
    if (this.view === 'play') for (const [o] of hidden) o.visible = false
    this.backdrop.bake(this.renderer, cam, w, h, { most: this.config.backdrop, tall, focus: this.focus, course: this.turn, soft, turns: this.view === 'play', showSign: this.view === 'start', halfDepth: this.depth, halfWidth: this.breadth })
    for (const [o, v] of hidden) o.visible = v
    parent.add(this.turn)
  }

  /** Turns on by an angle. held: a hand is still turning, so the garden waits. */
  turnBy (angle, held = false) {
    if (!this.spin.stale) this.backdrop.lift()
    this.spin.want += angle
    this.spin.held = held
    this.spin.movedAt = performance.now()
    if (held) this.spin.now = this.spin.want
    this.spin.stale = true
    if (calm) this.spin.now = this.spin.want
  }
  /** On to the next of eight directions. */
  turnStep (way) {
    const q = Math.PI / 4, now = this.spin.want / q
    this.turnBy((way > 0 ? Math.floor(now + 1.01) : Math.ceil(now - 1.01)) * q - this.spin.want)
  }
  letGo () { this.spin.held = false }

  moveSpin (dt) {
    const s = this.spin
    if (!s.stale) return
    const [w, h] = this.size(), far = s.want - s.now
    s.now = Math.abs(far) < 0.004 ? s.want : near(s.now, s.want, Math.min(1, dt * 9))
    this.pose(w, h)
    if (s.now === s.want && (!s.held || performance.now() - s.movedAt > 400)) this.paintGarden(w, h, !calm)
    this.applyZoom()
    this.framed?.()
  }

  /** Puts the course (and the animals behind it) as large as possible between the controls. */
  fit (w, h) {
    const cam = this.camera, { tall } = this, start = this.view === 'start'
    cam.fov = start ? (tall ? 40 : 34) : 32
    const tilt = (start ? (tall ? 30 : 25) : tall ? 64 : 54) * Math.PI / 180, side = start ? (tall ? 0.1 : 0.16) : tall ? 0 : 0.17
    const gz = this.depth + 1.8, pts = []
    for (const [x, z] of this.corners) pts.push([x + Math.sign(x) * 1.8, z > 0 ? TOP : TOP + 2, z + Math.sign(z) * 1.8])
    for (const s of [-1, 1]) pts.push([s * Math.min(this.breadth + 1.8, 20), 9, -gz - ROW])
    if (start) for (const s of [-1, 1]) pts.push([s * (tall ? 24 : 34), 36, -gz - 12])
    const m = this.margins
    const lo = -1 + 2 * (start ? w <= 700 ? 310 : 150 : m.bottom) / h, hi = 1 - 2 * (start ? 10 : m.top) / h, wide = 1 - 2 * (start ? 6 : m.side) / w
    let d = 120, tz = 0
    const v = new THREE.Vector3()
    for (let i = 0; i < 50; i++) {
      cam.position.set(Math.sin(side) * Math.cos(tilt) * -d, TOP + Math.sin(tilt) * d, tz + Math.cos(tilt) * Math.cos(side) * d)
      cam.lookAt(0, TOP, tz)
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld()
      let x = 0, y0 = 9, y1 = -9
      for (const p of pts) { v.set(...p).project(cam); x = Math.max(x, Math.abs(v.x)); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y) }
      const grow = Math.max(x / wide, (y1 - y0) / (hi - lo))
      d *= 1 + (grow - 1) * 0.7
      tz += ((lo + hi) / 2 - (y0 + y1) / 2) * d * Math.tan(cam.fov * Math.PI / 360) / Math.sin(tilt) * 0.6
    }
    this.focus = d + this.depth * Math.cos(tilt) + (start ? 24 : 16)
  }

  // Moving closer shows a part of the same view, so the garden's picture still fits.

  resetZoom () { Object.assign(this.zoom, { k: 1, want: 1, x: 0.5, y: 0.5, wantX: 0.5, wantY: 0.5 }) }

  /** k: 1 (all) to 3; x, y: middle of the part, 0 to 1 from the top left. */
  setZoom (k, x = this.zoom.wantX, y = this.zoom.wantY) {
    const z = this.zoom
    z.want = Math.min(3, Math.max(1, k))
    const half = 0.5 / z.want
    z.wantX = Math.min(1 - half, Math.max(half, x))
    z.wantY = Math.min(1 - half, Math.max(half, y))
  }

  /** Keeps a place on the course in the middle while closer. */
  follow (x, y, z = 0) {
    if (this.zoom.want <= 1.01) return
    const p = this.game.localToWorld(new THREE.Vector3(x, z, y)).project(this.plainCamera())
    this.setZoom(this.zoom.want, (p.x + 1) / 2, (1 - p.y) / 2)
  }
  plainCamera () { // the camera without the zoom
    const c = this.plain ||= new THREE.PerspectiveCamera()
    c.copy(this.camera, false)
    c.clearViewOffset()
    c.updateMatrixWorld()
    return c
  }

  applyZoom () {
    const z = this.zoom, [w, h] = this.size(), half = 0.5 / z.k
    const x = Math.min(1 - half, Math.max(half, z.x)) - half, y = Math.min(1 - half, Math.max(half, z.y)) - half
    if (z.k > 1.001) this.camera.setViewOffset(w, h, x * w, y * h, w / z.k, h / z.k)
    else if (this.camera.view?.enabled) this.camera.clearViewOffset()
    this.camera.updateProjectionMatrix()
    this.backdrop.crop(x, 1 - y - 1 / z.k, 1 / z.k, 1 / z.k)
  }

  moveZoom (dt) {
    const z = this.zoom, s = calm ? 1 : Math.min(1, dt * 6)
    if (Math.abs(z.k - z.want) + Math.abs(z.x - z.wantX) + Math.abs(z.y - z.wantY) < 1e-4) return
    z.k = near(z.k, z.want, s); z.x = near(z.x, z.wantX, s); z.y = near(z.y, z.wantY, s)
    if (Math.abs(z.k - z.want) + Math.abs(z.x - z.wantX) + Math.abs(z.y - z.wantY) < 6e-4) { z.k = z.want; z.x = z.wantX; z.y = z.wantY }
    this.applyZoom()
    this.framed?.()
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

  /** list: per player { x, y, z } or null when the ball is not on the course. */
  showBalls (list) {
    this.poses = list
    this.balls.forEach((m, i) => {
      const b = list[i], shade = this.blobs[i]
      m.visible = Boolean(b)
      shade.visible = false
      if (!b) { m.at = null; return }
      const o = m.at || b, dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy)
      if (d > 5) m.quaternion.identity()
      else if (d > 1e-4) m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(dy / d, 0, -dx / d), d / R))
      m.at = { x: b.x, y: b.y }
      m.position.set(b.x, b.z + R, b.y)
      const z = height(this.C, b.x, b.y)
      if (z > -100 && b.z > z - 0.4) {
        const up = Math.max(0, b.z - z)
        shade.visible = true
        shade.position.set(b.x, z + 0.07, b.y)
        shade.scale.setScalar(2.9 + up * 0.25)
      }
    })
    const at = list.filter(Boolean), { x, y } = this.C.hole
    // The flag makes room for a ball close to the hole.
    this.flagUp = at.some(b => Math.hypot(b.x - x, b.y - y) < 7)
  }

  /** list: [x, y, radius, colour] on the floor */
  drawDots (list) {
    this.dotList = list
    const m = new THREE.Matrix4(), color = new THREE.Color(), n = Math.min(DOTS, list.length)
    for (let i = 0; i < n; i++) {
      const [x, y, r, c] = list[i], z = height(this.C, x, y)
      this.dots.setMatrixAt(i, m.makeScale(r, 1, r).setPosition(x, (z > -100 ? z : 0) + 0.12, y))
      this.dots.setColorAt(i, color.set(c))
    }
    this.dots.count = n
    this.dots.instanceMatrix.needsUpdate = true
    if (this.dots.instanceColor) this.dots.instanceColor.needsUpdate = true
  }

  /** Flat shapes, later ones on top: { points: [[x, y], …] (convex), z, color, alpha } */
  drawSigns (list) {
    this.signList = list
    const at = [], tint = [], c = new THREE.Color()
    for (const { points, z = 0, color, alpha = 1 } of list) {
      c.set(color)
      for (let i = 2; i < points.length; i++) for (const [x, y] of [points[0], points[i - 1], points[i]]) { at.push(x, z + 0.15, y); tint.push(c.r, c.g, c.b, alpha) }
    }
    this.signs.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    this.signs.setAttribute('color', new THREE.Float32BufferAttribute(tint, 4))
  }

  /** Ring around the ball that is to be struck, or null. */
  mark (b, color = '#fff6d8') {
    this.ring.visible = Boolean(b)
    if (b) { this.ring.position.set(b.x, (b.z || 0) + 0.1, b.y); this.ring.material.color.set(color) }
  }

  /** The animal whose turn it is steps forward a little. */
  setTurn (player) { this.current = player }
  cheer (player) { const f = this.figures[player]; if (f) f.joy = 1.6 }

  /** What the physics reported: moves springs, bumpers and the like. */
  hit (kind, x, y) {
    this.model.hit(kind, x, y)
    if (kind === 'splash' && !calm) {
      this.spray = Array.from({ length: 26 }, () => { const a = Math.random() * 6.28, v = 3 + Math.random() * 7; return { p: [x, height(this.C, x, y), y], v: [Math.cos(a) * v, 14 + Math.random() * 16, Math.sin(a) * v] } })
    }
  }

  party (player) {
    if (calm) return
    const { x, y } = this.C.hole, c = new THREE.Color(), f = FIGURES[player]
    this.bits = Array.from({ length: 140 }, (_, i) => {
      this.confetti.setColorAt(i, c.set([f.main, '#fff3d6', '#efb743'][i % 3]))
      return { p: [x, this.C.holeZ + 2, y], v: [(Math.random() - 0.5) * 26, 18 + Math.random() * 24, (Math.random() - 0.5) * 26], r: Math.random() * 6, s: 4 + Math.random() * 8 }
    })
    this.confetti.count = 140
    this.confetti.instanceColor.needsUpdate = true
  }
  clearParty () { this.bits = []; this.confetti.count = 0 }

  /** Point of the page -> place on the course, at a height above its floor level. */
  toField (clientX, clientY, z = 0) {
    const r = this.canvas.getBoundingClientRect()
    this.ray.setFromCamera(new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, 1 - (clientY - r.top) / r.height * 2), this.camera)
    const p = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP - z), new THREE.Vector3())
    if (!p) return null
    this.game.worldToLocal(p)
    return { x: p.x, y: p.z }
  }

  /** Place on the course -> pixel inside the container. */
  toScreen (x, y, z = 0) {
    const p = this.game.localToWorld(new THREE.Vector3(x, z, y)).project(this.camera)
    const [w, h] = this.size()
    return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h }
  }

  /** Renders objects as small transparent pictures: [{ object, from, at, fov }] -> data addresses. */
  pictures (list, px = 240) {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 1, 400)
    scene.add(new THREE.HemisphereLight('#ffffff', '#b98a5c', 1.7))
    const key = new THREE.DirectionalLight('#fff0d5', 2.6)
    key.position.set(-10, 14, 14)
    scene.add(key)
    const target = new THREE.WebGLRenderTarget(px, px, { samples: 4 })
    const r = this.renderer, bytes = new Uint8Array(px * px * 4), clear = r.getClearAlpha()
    const enc = Array.from({ length: 256 }, (_, i) => { const v = i / 255; return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)) })
    const pictures = list.map(({ object, from, at }) => {
      cam.position.set(...from)
      cam.lookAt(...at)
      scene.add(object)
      r.setRenderTarget(target)
      r.setClearAlpha(0)
      r.clear()
      r.render(scene, cam)
      r.readRenderTargetPixels(target, 0, 0, px, px, bytes)
      scene.remove(object)
      object.traverse(o => o.geometry?.dispose())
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

  /** Small pictures of the four animals for the menus. */
  portraits () {
    return this.pictures(FIGURES.map(f => { const toy = buildFigure(f, this.paint, false); toy.root.rotation.y = 0.12; return { object: toy.root, from: [7.4, 9.2, 29], at: [0, 5.7, 0] } }))
  }

  /** Small pictures of the special fields, each on a piece of course of its own. */
  fieldPictures (keys) {
    const list = this.pictures(keys.map(k => fieldModel(k, this.paint, this.config)), 200)
    return Object.fromEntries(keys.map((k, i) => [k, list[i]]))
  }

  // ---- Every picture --------------------------------------------------------------

  loop (now) {
    this.raf = requestAnimationFrame(this.loop)
    if (!this.C) return
    const ms = now - this.last
    // Quiet moments do with about 30 pictures a second.
    if (!this.busy && !this.C.moving && ms < 30) return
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
    this.model.tick(this.time, calm ? 0 : now / 1000, dt, this.keys)
    const flag = this.model.flag, home = this.C.holeZ
    flag.position.y = near(flag.position.y, home + (this.flagUp ? 9 : 0), Math.min(1, dt * 7))
    this.figures.forEach((f, i) => {
      if (!f.home) return
      const mine = this.current === i
      f.joy = Math.max(0, f.joy - dt)
      f.go = near(f.go || 0, mine ? 1 : 0, Math.min(1, dt * 6))
      f.root.position.z = f.home[2] + f.go * 2.6
      f.toy.position.y = f.joy > 0 && !calm ? Math.abs(Math.sin(f.joy * 9)) * 2.2 : 0
      f.toy.rotation.z = f.joy > 0 && !calm ? Math.sin(f.joy * 14) * 0.16 : 0
      if (mine && !calm) f.key.rotation.z -= dt * 1.6
      f.root.rotation.y = this.view === 'start' ? 0.1 * (1.5 - i) : 0
    })
    this.fly(this.bits, this.confetti, dt, true)
    this.fly(this.spray, this.drops, dt, false)
    this.moveSpin(dt)
    this.moveZoom(dt)
    this.backdrop.fade(dt)
    if (this.composer) this.composer.render()
    else this.renderer.render(this.scene, this.camera)
  }

  /** Confetti lies down at the end, drops of water are gone. */
  fly (list, mesh, dt, lies) {
    if (!list.length) { mesh.count = 0; return }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), e = new THREE.Euler()
    mesh.count = list.length
    let alive = false
    list.forEach((c, i) => {
      const down = c.p[1] <= (lies ? Math.max(-2.9, Math.min(0.1, height(this.C, c.p[0], c.p[2]) + 0.1)) : -2)
      if (!down) {
        alive = true
        c.v[1] -= (lies ? 32 : 70) * dt
        for (let k = 0; k < 3; k++) { c.v[k] *= 1 - (lies ? 1.3 : 0.1) * dt; c.p[k] += c.v[k] * dt }
        if (lies) c.r += c.s * dt
      }
      if (lies) q.setFromEuler(e.set(down ? -Math.PI / 2 : c.r, down ? 0 : c.r * 0.7, c.r * 0.4))
      s.setScalar(!lies && down ? 0 : 1)
      mesh.setMatrixAt(i, m.compose(p.set(...c.p), q, s))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (!alive && !lies) this.spray = []
  }

  dispose () {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    clearTimeout(this.resizeTimer)
    this.observer.disconnect()
    this.composer?.passes.forEach(p => p.dispose?.())
    this.composer?.dispose()
    if (this.world) disposeTree(this.world)
    this.env?.dispose()
    this.backdrop.dispose()
    this.renderer.dispose()
    this.canvas.remove()
  }
}

/** Bright panels around the toys, only for reflections: sky, sun, green. */
function reflections (renderer) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#9fae96')
  const panel = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    scene.add(m)
  }
  panel('#fff1d0', 10, 3, 3, 7, 8, 2.8)
  panel('#d8ecff', 2.2, 14, 9, -3, 9, -5)
  panel('#6f9a50', 1, 20, 6, 0, 0, -10)
  panel('#f1e8d2', 0.9, 16, 8, 0, 6, 9)
  panel('#b9ae93', 0.8, 20, 20, 0, -6, 0)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const target = pmrem.fromScene(scene, 0.03)
  pmrem.dispose()
  disposeTree(scene)
  return target
}

function buildLights (level) {
  const group = new THREE.Group(), n = level.shadowLights
  if (!level.lit) {
    const sun = new THREE.DirectionalLight('#fff0d2', 2.6)
    sun.position.set(...SUN.at)
    group.add(sun)
  } else {
    // On the highest level the sun is three lights side by side: their shadows
    // overlap into an edge that gets softer with distance.
    const spots = n > 1 ? [[-2.2, -2.2], [2.6, -0.6], [-0.4, 2.8]] : [[0, 0]]
    const pattern = texture(leafShade(), { srgb: false })
    for (const [dy, dz] of spots) {
      const l = new THREE.SpotLight('#fff0d2', 3.7 / spots.length, 0, SUN.angle, 0.12, 0)
      l.position.set(SUN.at[0], SUN.at[1] + dy, SUN.at[2] + dz)
      l.target.position.set(...SUN.to)
      l.map = pattern
      l.castShadow = true
      l.shadow.mapSize.set(level.shadowMap, level.shadowMap)
      l.shadow.camera.near = 100
      l.shadow.camera.far = 320
      l.shadow.bias = -0.0005
      l.shadow.normalBias = 0.05
      l.shadow.radius = n > 1 ? 2.4 : 2.8
      group.add(l, l.target)
    }
  }
  const front = new THREE.DirectionalLight('#fff6e6', level.lit ? 0.75 : 0.6)
  front.position.set(-30, 50, 90)
  group.add(front, new THREE.HemisphereLight('#e6f2fb', '#b0a47c', level.lit ? 1.05 : 1.35))
  return group
}

/** A tiny course that shows one special field. */
function fieldModel (key, paint, level) {
  const map = Array(3).fill('###'), parts = [], land = [], far = Array(3).fill('....')
  const at = [1.5, 1.5]
  let wide = 1
  const usual = { bank: { type: 'bank', at: [3, 3], corner: 'se', size: 2 }, windmill: { type: 'windmill', at, angle: 180, width: 3 }, slider: { type: 'slider', from: [1, 1.5], to: [2, 1.5] }, disc: { type: 'disc', at, r: 1.4 }, belt: { type: 'belt', at, size: [3, 2] }, boost: { type: 'boost', at, size: [2.4, 1.6] }, loop: { type: 'loop', at: [1.5, 1], angle: 0 }, magnet: { type: 'magnet', at, r: 1.5 }, teleport: { type: 'teleport', id: 'x', at, r: 0.8 }, jump: { type: 'jump', at, r: 0.9 }, bumper: { type: 'bumper', at, r: 0.7 }, switch: { type: 'switch', id: 'x', at, r: 0.7 }, oneway: { type: 'oneway', at, width: 2.8 } }
  if (usual[key]) parts.push(usual[key])
  if (key === 'windmill') { parts[0].angle = 120; wide = 1.75 }
  if (key === 'loop') wide = 1.5
  if (key === 'ramp') land.push({ type: 'ramp', area: [0, 0, 3, 3], angle: 0, z: 0, to: 0.8 })
  const letter = { sand: 's', ice: 'i', water: 'w' }[key]
  if (letter) for (const y of [0, 1, 2]) map[y] = letter.repeat(3)
  // The hole and the tee lie far off, outside the picture
  const C = compile({ format: 1, felt: 'moos', map: map.map((l, i) => l + far[i]), tee: [40, 40], hole: [60, 60], land, parts, decor: [] })
  const model = buildCourse(C, { ...level, shadowLights: 0, textures: 512 }, paint, ''), object = new THREE.Group()
  model.tick(0.35, 0, 0, [])
  model.flag.visible = false
  model.group.position.set(-6, 0, -6)
  object.add(model.group)
  return { object, from: [-19 * wide, 30 * wide, 38 * wide], at: [0, key === 'windmill' ? 4.6 : key === 'loop' ? 2.6 : -0.6, 0] }
}
