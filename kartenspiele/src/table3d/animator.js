// Moves cards between poses. A pose is { p: position, q: rotation,
// s: scale, b: bend }. Time comes from the render loop, so everything
// (including waits) pauses together with it.
import * as THREE from 'three'
import { smooth, clamp } from './util.js'

const EASE = {
  inOut: smooth,
  out: x => 1 - (1 - x) ** 3
}

export class Animator {
  constructor () {
    this.now = 0
    this.tweens = new Map() // card -> tween
    this.waits = []
    this.speed = 1
  }

  get active () { return this.tweens.size > 0 || this.waits.length > 0 }
  get moving () { return this.tweens.size > 0 }

  /** arc: extra height on the way (cm); flex: bend while flying; turn: extra turns around the card's own normal. */
  move (card, to, { duration = 0.5, delay = 0, arc = 0, flex = 0, turn = 0, ease = 'inOut', onStart } = {}) {
    this.tweens.get(card)?.resolve()
    return new Promise(resolve => {
      this.tweens.set(card, { to, from: null, start: this.now + delay, duration, arc, flex, turn, ease: EASE[ease], onStart, resolve })
    })
  }

  wait (seconds) {
    return new Promise(resolve => this.waits.push({ at: this.now + seconds, resolve }))
  }

  /** Jumps to the end of everything that is running. */
  finish () {
    for (const [card, t] of this.tweens) { t.onStart?.(); card.setPose(t.to); t.resolve() }
    this.tweens.clear()
    for (const w of this.waits.splice(0)) w.resolve()
  }

  update (dt) {
    this.now += dt * this.speed
    for (const [card, t] of [...this.tweens]) {
      const x = clamp((this.now - t.start) / t.duration, 0, 1)
      if (this.now < t.start) continue
      if (!t.from) {
        t.from = card.getPose()
        t.onStart?.()
      }
      if (x >= 1) {
        card.setPose(t.to)
        this.tweens.delete(card)
        t.resolve()
        continue
      }
      const e = t.ease(x)
      const hill = Math.sin(Math.PI * x)
      card.position.lerpVectors(t.from.p, t.to.p, e)
      card.position.y += t.arc * hill
      card.quaternion.slerpQuaternions(t.from.q, t.to.q, e)
      if (t.turn) card.quaternion.multiply(spin.setFromAxisAngle(Z, t.turn * Math.PI * 2 * (1 - e)))
      card.scale.setScalar(THREE.MathUtils.lerp(t.from.s, t.to.s, e))
      card.bend = THREE.MathUtils.lerp(t.from.b, t.to.b, e) + t.flex * hill
      card.moved?.()
    }
    const due = this.waits.filter(w => w.at <= this.now)
    if (due.length) {
      this.waits = this.waits.filter(w => w.at > this.now)
      for (const w of due) w.resolve()
    }
  }
}

const Z = new THREE.Vector3(0, 0, 1)
const spin = new THREE.Quaternion()

/** Several cards that move as one solid stack. Can be given to move(). */
export class Packet extends THREE.Object3D {
  constructor (cards, pose, place) {
    super()
    this.cards = cards
    this.place = place
    this.bend = 0
    this.setPose(pose)
  }

  getPose () { return { p: this.position.clone(), q: this.quaternion.clone(), s: this.scale.x, b: this.bend } }

  setPose ({ p, q, s, b }) {
    this.position.copy(p)
    this.quaternion.copy(q)
    this.scale.setScalar(s)
    this.bend = b
    this.moved()
  }

  moved () {
    const pose = this.getPose()
    this.cards.forEach((c, i) => c.setPose(this.place(pose, i)))
  }
}
