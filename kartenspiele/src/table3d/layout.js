// Where everything is: camera, seats and card poses for wide and tall
// screens. Units are centimetres, the table top is y = 0, the player sits at +z.
// Seats run clockwise. With four players: 0 = you, 1 = left, 2 = opposite,
// 3 = right; with three: 0 = you, 1 = left, 2 = right. `places` maps a seat to
// one of the four sides of the table.
import * as THREE from 'three'
import { CARD_W, CARD_H, CARD_T } from './cards.js'
import { random } from './util.js'
import { layDown, tilt } from './rest.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const Y = V(0, 1, 0), Z = V(0, 0, 1)
const FLAT = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2)
const FLIP = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI)

const PACKED = CARD_T * 0.9 * 1.12 // distance between cards in a taken trick

/** Lying on the table; angle turns it as seen from above. */
function lying (angle, faceUp) {
  const q = new THREE.Quaternion().setFromAxisAngle(Y, angle).multiply(FLAT)
  return faceUp ? q : q.multiply(FLIP)
}

export const placesFor = players => (players === 3 ? [0, 1, 3] : [0, 1, 2, 3])

export class Layout {
  constructor (width, height, players = 4) {
    this.setPlayers(players)
    this.camera = new THREE.PerspectiveCamera(40, 1, 8, 400)
    this.resize(width, height)
  }

  /** Call resize() afterwards. */
  setPlayers (n) {
    this.players = n
    this.places = placesFor(n)
    this.rackArc = n === 3 ? 0.355 : 0.285 // half the opening angle: 17 or 13 cards
  }

  resize (width, height) {
    const aspect = width / height
    this.aspect = aspect
    this.tall = aspect < 0.95
    const cam = this.camera
    cam.aspect = aspect
    if (this.tall) {
      cam.fov = 46
      // Keep the table centre wide enough on narrow phones.
      const k = THREE.MathUtils.clamp(0.5 / aspect, 0.72, 1.12)
      cam.position.set(0, 80 * k, 66 * k)
      this.target = V(0, 0, -1)
      this.seats = [V(0, 0, 21), V(-17.5, 0, -7), V(0, 0, -29), V(17.5, 0, -7)]
      this.seatTurn = [0, -0.75, 0, 0.75]
      this.rackScale = 0.82
      this.trick = { center: V(0, 0, -2.5), scale: 1.6, dx: 7.6, dz: 7 }
      this.piles = [V(-4, 0, 16), V(-16, 0, 7), V(0, 0, -21.5), V(16, 0, 7)]
      this.pileScale = 0.78
    } else {
      cam.fov = 40
      const k = THREE.MathUtils.clamp(1.45 / aspect, 0.94, 1.3)
      cam.position.set(0, 55 * k, 68 * k)
      this.target = V(0, 0, -5.5)
      this.seats = [V(0, 0, 26), V(-31, 0, -6), V(0, 0, -30), V(31, 0, -6)]
      this.seatTurn = [0, -0.62, 0, 0.62]
      this.rackScale = 1
      this.trick = { center: V(0, 0, -2.5), scale: 1.55, dx: 9.6, dz: 6.6 }
      this.piles = [V(-26, 0, 15), null, null, null] // the others: in front of their racks
      this.pileScale = 0.9
    }
    this.candle = this.players === 3 ? V(0, 0, -30) : V(-20, 0, -27)
    if (this.players === 3) {
      // Nobody opposite: the two others move towards the back.
      this.seats = this.tall ? [this.seats[0], V(-15.5, 0, -14), null, V(15.5, 0, -14)] : [this.seats[0], V(-28, 0, -13), null, V(28, 0, -13)]
      this.seatTurn = this.tall ? [0, -0.8, 0, 0.8] : [0, -0.75, 0, 0.75]
    }
    for (const key of ['seats', 'seatTurn', 'piles']) this[key] = this.places.map(p => this[key][p])
    // Taken tricks lie where one sees at once whose they are: between the
    // rack of a player and the middle.
    this.piles = this.piles.map((at, seat) => at ||
      V(0, 0, this.places[seat] === 2 ? -8 : -9.5).applyQuaternion(this.seatQuaternion(seat)).add(this.seats[seat]))
    cam.lookAt(this.target)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }

  /** Orientation of a seat: x along its rack, z towards the player sitting there. */
  seatQuaternion (seat) {
    const out = [0, -Math.PI / 2, Math.PI, Math.PI / 2][this.places[seat]]
    return new THREE.Quaternion().setFromAxisAngle(Y, out + this.seatTurn[seat])
  }

  /** Card i of n in the wooden rack of another player: backs to the middle. */
  rack (seat, i, n) {
    const s = this.rackScale
    const R = 44 * s
    const a = (i - (n - 1) / 2) * 0.0355
    const q = this.seatQuaternion(seat)
    const p = V(Math.sin(a) * R, CARD_H / 2 * s + 0.55, (1 - Math.cos(a)) * R).applyQuaternion(q).add(this.seats[seat])
    // Tangent to the arc, plus a slight shingle so neighbours do not cut each other.
    q.multiply(new THREE.Quaternion().setFromAxisAngle(Y, -a + 0.07))
    q.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.1))
    return { p, q, s, b: 0 }
  }

  /** Card i of n in your own hand, held in front of the camera. */
  hand (i, n, lift = 0) {
    const cam = this.camera
    const d = 36
    const halfH = d * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))
    const halfW = halfH * cam.aspect
    let x, y, z, angle, s
    if (this.tall) {
      const width = Math.min(2 * halfW * 0.95, 2 * halfH * 0.62)
      const w = width / (1 + 6 * 0.64)
      s = w / CARD_W
      const back = n > 7 ? Math.ceil(n / 2) : 0
      const row = i < back ? 0 : 1
      const count = row ? n - back : back
      const step = 0.64 * 6 / Math.max(6, back - 1)
      const k = (row ? i - back : i) - (count - 1) / 2
      const h = CARD_H * s
      angle = -k * 0.022
      x = k * w * step
      y = -halfH + h * (row ? 0.44 : 1.02) - k * k * 0.03 * s + halfH * 0.03
      z = row * 0.9 + i * 0.09
    } else {
      s = halfH * 2 * 0.25 / CARD_H
      const w = CARD_W * s
      const step = Math.min(w * 0.6, (2 * halfW * 0.74 - w) / Math.max(1, n - 1))
      const k = i - (n - 1) / 2
      const fan = 0.034 * step / (w * 0.6)
      angle = -k * fan
      x = k * step
      y = -halfH + CARD_H * s * 0.42 - (1 - Math.cos(k * fan)) * step / fan
      z = i * 0.11
    }
    const q = new THREE.Quaternion().setFromAxisAngle(Z, angle)
    const up = V(0, lift * 1.1 * s, 0).applyQuaternion(q)
    const p = V(x + up.x, y + up.y, -d + z + lift * 0.05).applyMatrix4(cam.matrixWorld)
    q.premultiply(cam.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.12))
    return { p, q, s, b: 0.1 }
  }

  /** Just above the middle of a full hand, with room for a card that is lifted. */
  aboveHand () {
    const { p, q, s } = this.hand(this.tall ? 3 : 6, 13)
    return V(0, (CARD_H / 2 + 1.3) * s, 0).applyQuaternion(q).add(p)
  }

  /** The cards of a trick, in the order they were played, each resting on the ones before. */
  trickCards (seats, seed) {
    const { center, scale, dx, dz } = this.trick
    const cards = seats.map(seat => {
      const r = random(seed * 97 + seat * 13 + 1)
      return {
        x: center.x + [0, -dx, 0, dx][this.places[seat]] + (r() - 0.5) * 0.6,
        z: center.z + [dz, 0, -dz, 0][this.places[seat]] + (r() - 0.5) * 0.9,
        angle: (r() - 0.5) * 0.3,
        scale
      }
    })
    return layDown(cards).map(c => ({ p: V(c.x, c.y + c.t / 2, c.z), q: tilt(c).multiply(lying(c.angle, true)), s: scale, b: 0 }))
  }

  /** A trick pushed together: the packet's middle, first card at the bottom. */
  packet () {
    const { center, scale } = this.trick
    return { p: V(0, 0.9, 0).add(center), q: lying(0.04, true), s: scale, b: 0 }
  }

  /** The k-th taken trick of a seat, turned over as one packet. */
  pilePacket (seat, k) {
    const r = random(seat * 31 + k * 7 + 5)
    // Square to the rack, crosswise, so that the tricks can be counted.
    const angle = (k % 2 ? 0 : Math.PI / 2) + (r() - 0.5) * 0.07 + this.seatTurn[seat] + (this.places[seat] % 2 ? Math.PI / 2 : 0)
    const p = V((r() - 0.5) * 0.25, 0.06 + (k * this.players + (this.players - 1) / 2) * PACKED, (r() - 0.5) * 0.25).add(this.piles[seat])
    return { p, q: lying(angle, false), s: this.pileScale, b: 0 }
  }

  /** Card i of a packet: they lie on each other along the packet's own normal. */
  inPacket ({ p, q, s, b }, i) {
    const up = V(0, 0, (i - (this.players - 1) / 2) * PACKED * s / this.pileScale).applyQuaternion(q)
    return { p: up.add(p), q, s, b }
  }

  deck (i) {
    const p = V(Math.sin(i * 12.9) * 0.05, 0.04 + i * CARD_T * 1.04 * 1.1, Math.cos(i * 7.7) * 0.05).add(this.trick.center)
    return { p, q: lying(Math.sin(i * 3.3) * 0.012, false), s: 1.1, b: 0 }
  }

  /** Your cards while they are being dealt, face down in front of you. */
  dealt (i) {
    const r = random(i + 40)
    const p = V((r() - 0.5) * 1.2, 0.04 + i * CARD_T * 1.1, (this.tall ? 11 : 20.5) + (r() - 0.5) * 1.2)
    return { p, q: lying((r() - 0.5) * 0.3, false), s: 1, b: 0 }
  }
}
