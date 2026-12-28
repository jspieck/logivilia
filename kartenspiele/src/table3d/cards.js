// The 52 cards: one shared texture (all faces, the back and the edge colour)
// and one mesh per card with thickness, rounded corners and a bend.
import * as THREE from 'three'
import { canvas, texture } from './util.js'
import { CW, CH, SUITS, drawFace, drawBack } from './cardFaces.js'

export const CARD_W = 6.3
export const CARD_H = 8.8
export const CARD_T = 0.045
const COLS = 13
const ROWS = 5

/** All pictures on one texture, so every card shares one material. */
export function cardAtlas (cellWidth, style, anisotropy) {
  const cw = cellWidth, ch = Math.round(cellWidth * CH / CW)
  const [c, g] = canvas(cw * COLS, ch * ROWS)
  g.fillStyle = '#efe6d2'
  g.fillRect(0, 0, c.width, c.height)
  const cell = (col, row, draw) => {
    g.save()
    g.beginPath()
    g.rect(col * cw, row * ch, cw, ch)
    g.clip()
    g.translate(col * cw, row * ch)
    g.scale(cw / CW, ch / CH)
    draw()
    g.restore()
  }
  SUITS.forEach((suit, row) => {
    for (let rank = 2; rank <= 14; rank++) cell(rank - 2, row, () => drawFace(g, suit, rank, style))
  })
  cell(0, 4, () => drawBack(g))
  return texture(c, { anisotropy })
}

function cardGeometry (col, row) {
  const NX = 4
  const r = 0.36, hw = CARD_W / 2, hh = CARD_H / 2, t = CARD_T / 2
  const lines = []
  for (let i = 0; i <= 5; i++) {
    const a = i / 5 * Math.PI / 2
    lines.push([hh - r + Math.sin(Math.PI / 2 - a) * r, hw - r + Math.sin(a) * r])
  }
  for (let i = 1; i < 9; i++) lines.push([THREE.MathUtils.lerp(hh - r, -(hh - r), i / 9), hw])
  for (let i = 0; i <= 5; i++) {
    const a = i / 5 * Math.PI / 2
    lines.push([-(hh - r) - Math.sin(a) * r, hw - r + Math.cos(a) * r])
  }
  const pos = [], nor = [], uv = [], idx = [], dPos = [], dNor = []
  const inset = 0.002
  const put = (x, y, z, nx, ny, nz, u, v) => {
    pos.push(x, y, z)
    nor.push(nx, ny, nz)
    uv.push(u, v)
    const k = y / hh
    dPos.push(0, 0, k * k)
    dNor.push(0, -2 * k / hh * nz, 0)
  }
  const cellUv = (cx, cy, x, y) => [
    (cx + inset + (x / CARD_W + 0.5) * (1 - 2 * inset)) / COLS,
    1 - (cy + inset + (0.5 - y / CARD_H) * (1 - 2 * inset)) / ROWS
  ]
  for (const side of [1, -1]) {
    const base = pos.length / 3
    for (const [y, w] of lines) {
      for (let i = 0; i <= NX; i++) {
        const x = -w + 2 * w * i / NX
        put(x, y, side * t, 0, 0, side, ...(side > 0 ? cellUv(col, row, x, y) : cellUv(0, 4, -x, y)))
      }
    }
    for (let j = 0; j < lines.length - 1; j++) {
      for (let i = 0; i < NX; i++) {
        const a = base + j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1
        if (side > 0) idx.push(a, c, b, b, c, d)
        else idx.push(a, b, c, b, d, c)
      }
    }
  }
  // Edge: a ring of quads around the outline (cell 1/4 is plain paper colour)
  const ring = [
    ...lines.map(([y, w]) => [-w, y]),
    ...lines.map(([y, w]) => [w, y]).reverse()
  ]
  const u = 1.5 / COLS, v = 1 - 4.5 / ROWS
  const base = pos.length / 3
  ring.forEach(([x, y], i) => {
    const [px, py] = ring[(i - 1 + ring.length) % ring.length]
    const [qx, qy] = ring[(i + 1) % ring.length]
    const len = Math.hypot(qx - px, qy - py) || 1
    const nx = (qy - py) / len, ny = (px - qx) / len
    for (const z of [t, -t]) put(x, y, z, nx, ny, 0, u, v)
  })
  for (let i = 0; i < ring.length; i++) {
    const a = base + i * 2, b = base + ((i + 1) % ring.length) * 2
    idx.push(a, a + 1, b, b, a + 1, b + 1)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.morphTargetsRelative = true
  geo.morphAttributes.position = [new THREE.Float32BufferAttribute(dPos, 3)]
  geo.morphAttributes.normal = [new THREE.Float32BufferAttribute(dNor, 3)]
  return geo
}

export class Card extends THREE.Mesh {
  constructor (suit, rank) {
    super(cardGeometry(rank - 2, SUITS.indexOf(suit)))
    this.suit = suit
    this.rank = rank
    this.key = `${suit}-${rank}`
    this.seat = -1
  }

  /** 1 lifts both short ends by 1 cm, -1 lowers them. */
  get bend () { return this.morphTargetInfluences[0] }
  set bend (b) { this.morphTargetInfluences[0] = b }

  getPose () {
    return { p: this.position.clone(), q: this.quaternion.clone(), s: this.scale.x, b: this.bend }
  }

  setPose ({ p, q, s = 1, b = 0 }) {
    this.position.copy(p)
    this.quaternion.copy(q)
    this.scale.setScalar(s)
    this.bend = b
  }
}

export function createDeck () {
  return SUITS.flatMap(suit => Array.from({ length: 13 }, (_, i) => new Card(suit, i + 2)))
}
