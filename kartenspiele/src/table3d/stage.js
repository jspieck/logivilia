// The shared 3D card table: renderer, scene, cards, graphics levels.
// Games only use the public methods of Stage; none of the drawing is theirs.
import * as THREE from 'three'
import { Animator } from './animator.js'
import { Layout } from './layout.js'
import { Backdrop } from './room.js'
import { createDeck, cardAtlas, CARD_W, CARD_H, CARD_T } from './cards.js'
import { buildTable, buildLights, reflections, blobMaterial } from './tableModel.js'
import { LEVELS, ORDER, guessLevel, watchFrames, isPhone } from './quality.js'
import { disposeTree } from './util.js'

const UP = new THREE.Vector3(0, 1, 0)
const calm = matchMedia('(prefers-reduced-motion: reduce)')

export class Stage {
  constructor (container, { quality = 'auto', indexStyle = 'de', players = 4 } = {}) {
    this.container = container
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1
    this.canvas = this.renderer.domElement
    container.append(this.canvas)

    this.indexStyle = indexStyle
    this.scene = new THREE.Scene()
    this.layout = new Layout(...this.size(), players)
    this.camera = this.layout.camera
    this.animator = new Animator()
    this.deck = createDeck()
    this.dimmed = new Set()
    this.scene.add(...this.deck)
    this.backdrop = new Backdrop()
    this.scene.add(this.backdrop.mesh)
    this.listeners = { layout: [], frame: [], level: [] }
    this.ray = new THREE.Raycaster()
    this.fps = 0

    this.watch = watchFrames(() => {
      const lower = ORDER[ORDER.indexOf(this.level) - 1]
      if (this.quality === 'auto' && lower) this.pendingLevel = lower
    })
    this.setQuality(quality)

    this.observer = new ResizeObserver(() => {
      clearTimeout(this.resizeTimer)
      this.resizeTimer = setTimeout(() => this.resize(), 120)
    })
    this.observer.observe(container)
    this.loop = this.loop.bind(this)
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.loop)
  }

  on (name, fn) { this.listeners[name].push(fn) }
  emit (name, ...args) { for (const fn of this.listeners[name]) fn(...args) }
  size () { return [Math.max(1, this.container.clientWidth), Math.max(1, this.container.clientHeight)] }
  /** Something changed: draw again (and refresh the shadows). */
  wake () { this.dirty = true }

  // ---- Graphics level ------------------------------------------------------

  setQuality (quality) {
    this.quality = quality
    this.watch.reset()
    this.applyLevel(quality === 'auto' ? guessLevel(this.renderer.getContext()) : quality)
  }

  applyLevel (name) {
    this.level = name
    this.config = LEVELS[name]
    this.build()
    this.emit('level', name)
  }

  setIndexStyle (style) {
    this.indexStyle = style
    this.buildCardMaterial()
    this.wake()
  }

  /** (Re)builds everything that depends on the level or the screen shape. */
  build () {
    const [w, h] = this.size()
    const c = this.config
    this.renderer.setPixelRatio(Math.min(devicePixelRatio * (c.supersample || 1), c.pixelRatio))
    this.renderer.setSize(w, h)
    this.canvas.style.width = this.canvas.style.height = '100%'

    if (this.world) { this.scene.remove(this.world); disposeTree(this.world) }
    this.env?.dispose()
    this.env = c.lit ? reflections(this.renderer) : null
    this.world = new THREE.Group()
    const table = buildTable(c, this.layout, this.env?.texture)
    const lights = buildLights(c)
    this.fireLight = lights.fire
    this.world.add(table.group, lights.group)
    // Soft patches under lying cards. Real shadows of something this thin are
    // hardly visible, so the higher levels get them too, only fainter.
    this.blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(CARD_W * 1.5, CARD_H * 1.38), blobMaterial(c.blobShadows ? 1 : 0.85), 52)
    this.blobs.frustumCulled = false
    this.world.add(this.blobs)
    this.scene.add(this.world)

    this.buildCardMaterial()
    for (const card of this.deck) card.castShadow = card.receiveShadow = c.shadowLights > 0

    this.backdrop.bake(this.renderer, this.layout.camera, w, h, this.layout.tall)
    this.buildComposer(w, h)
    this.wake()
  }

  buildCardMaterial () {
    const c = this.config
    const cell = isPhone() ? Math.min(315, c.cardWidth) : c.cardWidth
    const key = `${cell}/${this.indexStyle}`
    if (this.atlasKey !== key) {
      this.atlas?.dispose()
      this.atlas = cardAtlas(cell, this.indexStyle, Math.min(8, this.renderer.capabilities.getMaxAnisotropy()))
      this.atlasKey = key
    }
    this.cardMaterials?.forEach(m => m.dispose())
    this.cardMaterials = ['#ffffff', '#85898c'].map(color => c.lit
      ? new THREE.MeshStandardMaterial({ map: this.atlas, color, roughness: 0.5, envMap: this.env.texture, envMapIntensity: 0.55 })
      : new THREE.MeshLambertMaterial({ map: this.atlas, color }))
    for (const card of this.deck) card.material = this.cardMaterials[this.dimmed.has(card) ? 1 : 0]
  }

  /** Ambient occlusion and glow; the code for them is only loaded on "high". */
  async buildComposer (w, h) {
    this.composer?.dispose()
    this.composer?.passes.forEach(p => p.dispose?.())
    this.composer = null
    const token = this.composerToken = {}
    if (!this.config.ao) return
    const { createComposer } = await import('./effects.js')
    if (token !== this.composerToken || this.disposed) return
    this.composer = createComposer(this.renderer, this.scene, this.camera, w, h)
    this.wake()
  }

  resize () {
    const [w, h] = this.size()
    const { tall } = this.layout
    this.layout.resize(w, h)
    this.animator.finish()
    if (tall !== this.layout.tall) return this.build(), this.emit('layout')
    this.renderer.setSize(w, h)
    this.canvas.style.width = this.canvas.style.height = '100%'
    this.backdrop.bake(this.renderer, this.layout.camera, w, h, this.layout.tall)
    this.buildComposer(w, h)
    this.emit('layout')
    this.wake()
  }

  // ---- For the games -------------------------------------------------------

  /** Three or four seats; cards that are not needed disappear. */
  setPlayers (n, inPlay = () => true) {
    for (const card of this.deck) card.visible = inPlay(card)
    this.wake()
    if (n === this.layout.players) return
    this.animator.finish()
    this.layout.setPlayers(n)
    this.layout.resize(...this.size())
    this.build()
    this.emit('layout')
  }

  setDimmed (cards) {
    this.dimmed = new Set(cards)
    for (const card of this.deck) card.material = this.cardMaterials[this.dimmed.has(card) ? 1 : 0]
    this.wake()
  }

  /** The front-most of these cards under a point of the page. */
  pick (clientX, clientY, cards) {
    const r = this.canvas.getBoundingClientRect()
    this.ray.setFromCamera(new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, 1 - (clientY - r.top) / r.height * 2), this.camera)
    return this.ray.intersectObjects(cards, false)[0]?.object || null
  }

  /** Table position -> pixel inside the container. */
  project (v) {
    const p = v.clone().project(this.camera)
    const [w, h] = this.size()
    return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h }
  }

  // ---- Drawing -------------------------------------------------------------

  loop (now) {
    this.raf = requestAnimationFrame(this.loop)
    const ms = now - this.last
    const { fire } = this.config
    const moving = this.animator.active
    // With nothing going on, only the fire flickers, and that is fine at
    // about 24 pictures a second. Without fire, nothing is drawn at all.
    if (!moving && !this.dirty) {
      if (!fire || calm.matches) { this.last = now; return }
      if (ms < 40) return
    }
    this.last = now
    if (moving) {
      this.watch.frame(ms)
      this.fps = this.fps ? this.fps * 0.92 + 80 / Math.max(ms, 1) : 1000 / ms
    }
    this.animator.update(Math.min(ms, 100) / 1000)
    this.draw(now, moving || this.dirty)
    this.dirty = false
    this.emit('frame', ms)
    if (this.pendingLevel && !this.animator.active) {
      const level = this.pendingLevel
      this.pendingLevel = null
      this.applyLevel(level)
    }
  }

  draw (now, cardsMoved) {
    if (cardsMoved) {
      this.renderer.shadowMap.needsUpdate = this.config.shadowLights > 0
      this.updateBlobs()
    }
    const t = now / 1000
    const flicker = this.config.fire && !calm.matches
      ? 1 + 0.13 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1) + 0.09 * Math.sin(t * 13.7 + 2) + 0.06 * Math.sin(t * 23.1)
      : 1
    this.backdrop.material.uniforms.flicker.value = flicker
    this.fireLight.intensity = 0.8 * flicker
    if (this.composer) this.composer.render()
    else this.renderer.render(this.scene, this.camera)
  }

  updateBlobs () {
    const m = new THREE.Matrix4(), n = new THREE.Vector3(), down = new THREE.Quaternion(), at = new THREE.Vector3()
    const resting = []
    // From the bottom up; a stack needs only the patch of its lowest card.
    const cards = this.deck.map((card, i) => ({ card, i })).sort((a, b) => a.card.position.y - b.card.position.y)
    for (const { card, i } of cards) {
      n.set(0, 0, 1).applyQuaternion(card.quaternion)
      if (n.y < 0) n.negate()
      const { x, y, z } = card.position
      const stacked = !card.visible || resting.some(p => Math.hypot(p.x - x, p.z - z) < 1.1)
      let s = 0
      down.copy(card.quaternion)
      if (n.y > 0.995 && y < 1.2 && !stacked) {
        // Just below the card, so it also falls on the cards underneath.
        s = card.scale.x
        at.copy(card.position).addScaledVector(n, -(CARD_T / 2 * s + 0.004))
        resting.push(card.position)
      } else if (this.config.blobShadows && n.y > 0.75 && y >= 1.2 && y < 9) {
        s = card.scale.x * (1 - y * 0.05)
        down.premultiply(new THREE.Quaternion().setFromUnitVectors(n, UP))
        at.set(x + 0.15 + y * 0.12, 0.02, z + 0.2)
      }
      this.blobs.setMatrixAt(i, m.compose(at, down, new THREE.Vector3(s, s, s)))
    }
    this.blobs.instanceMatrix.needsUpdate = true
  }

  dispose () {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    clearTimeout(this.resizeTimer)
    this.observer.disconnect()
    this.composerToken = null
    this.composer?.passes.forEach(p => p.dispose?.())
    this.composer?.dispose()
    disposeTree(this.world)
    this.deck.forEach(c => c.geometry.dispose())
    this.cardMaterials.forEach(m => m.dispose())
    this.atlas.dispose()
    this.env?.dispose()
    this.backdrop.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.canvas.remove()
  }
}
