// node --test src/table3d/rest.test.js
// Cards must never cut into each other, neither lying nor while they move.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Layout } from './layout.js'
import { Animator, Packet } from './animator.js'
import { CARD_W, CARD_H, CARD_T } from './cards.js'

class Fake extends THREE.Object3D {
  bend = 0
  getPose () { return { p: this.position.clone(), q: this.quaternion.clone(), s: this.scale.x, b: this.bend } }
  setPose ({ p, q, s, b }) { this.position.copy(p); this.quaternion.copy(q); this.scale.setScalar(s); this.bend = b }
}

/** Deepest cut of `top` into `low` (cm); both roughly level. */
function cut (top, low) {
  top.updateMatrixWorld(); low.updateMatrixWorld()
  const inv = low.matrixWorld.clone().invert()
  const side = new THREE.Vector3(0, 0, 1).applyQuaternion(low.quaternion).y > 0 ? 1 : -1
  let worst = 0
  for (let i = -10; i <= 10; i++) {
    for (let j = -10; j <= 10; j++) {
      const x = i / 10 * CARD_W / 2, y = j / 10 * CARD_H / 2
      const p = new THREE.Vector3(x, y, (j / 10) ** 2 * top.bend).applyMatrix4(top.matrixWorld).applyMatrix4(inv)
      if (Math.abs(p.x) > CARD_W / 2 || Math.abs(p.y) > CARD_H / 2) continue
      const gap = side * (p.z - (p.y / CARD_H * 2) ** 2 * low.bend)
      worst = Math.max(worst, (CARD_T - gap) * low.scale.x)
    }
  }
  return worst
}

for (const [name, w, h, n] of [['wide', 1440, 860, 4], ['tall', 390, 844, 4], ['wide, three players', 1440, 860, 3], ['tall, three players', 390, 844, 3]]) {
  test(`${name}: a trick lies, is pushed together and turned over without cuts`, () => {
    const layout = new Layout(w, h, n)
    let touching = 0
    for (let seed = 0; seed < 120; seed++) {
      const seats = Array.from({ length: n }, (_, i) => (i + seed) % n)
      const cards = seats.map(() => new Fake())
      const check = when => {
        for (let i = 1; i < n; i++) {
          for (let j = 0; j < i; j++) {
            const c = cut(cards[i], cards[j])
            assert.ok(c < 0.002, `${when}, seed ${seed}: card ${i} cuts ${c.toFixed(3)} cm into ${j}`)
          }
        }
      }
      layout.trickCards(seats, seed).forEach((p, i) => {
        cards[i].setPose(p)
        if (Math.abs(p.q.z) + Math.abs(p.q.x + Math.SQRT1_2) > 0.0005) touching++
      })
      check('lying')

      const anim = new Animator()
      const middle = layout.packet()
      cards.forEach((c, i) => anim.move(c, layout.inPacket(middle, i), { duration: 0.32, arc: i * 0.9 }))
      while (anim.moving) { anim.update(1 / 60); check('pushed together') }
      const ordered = [...cards]
      anim.move(new Packet(cards, middle, (p, i) => layout.inPacket(p, i)), layout.pilePacket(1, 2), { duration: 0.6, arc: 7, flex: 0.25 })
      while (anim.moving) anim.update(1 / 60)
      ordered.forEach((c, i) => { if (i) assert.ok(c.position.y < ordered[i - 1].position.y, 'turned over: first card on top') })
    }
    assert.ok(touching > 0)
  })

  test(`${name}: a card lands on the others from above`, () => {
    const layout = new Layout(w, h, n)
    for (let seed = 0; seed < 40; seed++) {
      const seats = Array.from({ length: n }, (_, i) => (i + seed) % n)
      const poses = layout.trickCards(seats, seed)
      const cards = poses.map(p => { const c = new Fake(); c.setPose(p); return c })
      const last = n - 1, seat = seats[last]
      cards[last].setPose(seat ? layout.rack(seat, 4, 9) : layout.hand(4, 9))
      const anim = new Animator()
      anim.move(cards[last], poses[last], { duration: 0.52, arc: seat ? 7 : 2, flex: 0.45 })
      while (anim.moving) {
        anim.update(1 / 60)
        const level = Math.abs(new THREE.Vector3(0, 0, 1).applyQuaternion(cards[last].quaternion).y)
        if (level < 0.3) continue
        for (let j = 0; j < last; j++) assert.ok(cut(cards[last], cards[j]) < 0.02, `seed ${seed} seat ${seat} cuts ${cut(cards[last], cards[j]).toFixed(3)}`)
      }
    }
  })
}
