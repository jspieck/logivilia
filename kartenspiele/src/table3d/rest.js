// How a card comes to rest on the table and on cards already lying there.
// A stiff card settles on three contact points around its centre, so it leans
// on the cards below instead of floating over them or cutting through them.
import * as THREE from 'three'
import { CARD_W, CARD_H, CARD_T } from './cards.js'

const TABLE = 0.03
const GAP = 1.12 // a hair more than the thickness, so faces never flicker
const UP = new THREE.Vector3(0, 1, 0)

function outline (x, z, angle, scale) {
  const c = Math.cos(angle), s = Math.sin(angle)
  const w = CARD_W / 2 * scale, h = CARD_H / 2 * scale
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + i * w * c + j * h * s, z - i * w * s + j * h * c])
}

const inside = (poly, [x, z]) => {
  let sign = 0
  for (let i = 0; i < 4; i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % 4]
    const d = (bx - ax) * (z - az) - (bz - az) * (x - ax)
    if (Math.abs(d) < 1e-9) continue
    if (sign && Math.sign(d) !== sign) return false
    sign = Math.sign(d)
  }
  return true
}

function crossings (p, q) {
  const out = []
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const a = p[i], b = p[(i + 1) % 4], c = q[j], d = q[(j + 1) % 4]
      const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1]
      const den = rx * sz - rz * sx
      if (Math.abs(den) < 1e-9) continue
      const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den
      const u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) out.push([a[0] + rx * t, a[1] + rz * t])
    }
  }
  return out
}

/** Height of a lying card's underside at a point. */
export const underside = (card, x, z) => card.y + card.a * (x - card.x) + card.b * (z - card.z)

/**
 * Lays cards down in order. Each is { x, z, angle, scale }; the result adds
 * y (underside at the centre), the slopes a and b, and the thickness t.
 */
export function layDown (cards) {
  const lying = []
  for (const { x, z, angle, scale } of cards) {
    const poly = outline(x, z, angle, scale)
    const points = [...poly]
    for (const low of lying) {
      points.push(...crossings(poly, low.poly), ...low.poly.filter(p => inside(poly, p)))
    }
    const contacts = points.map(p => [p[0] - x, p[1] - z, lying.reduce(
      (y, low) => (inside(low.poly, p) || crossesAt(low.poly, p) ? Math.max(y, underside(low, ...p) + low.t) : y), TABLE)])
    lying.push({ x, z, angle, scale, poly, t: CARD_T * scale * GAP, ...settle(contacts) })
  }
  return lying
}

// Crossing points lie exactly on an outline; count them as on the card.
const crossesAt = (poly, [x, z]) => poly.some(([ax, az], i) => {
  const [bx, bz] = poly[(i + 1) % 4]
  const len = Math.hypot(bx - ax, bz - az)
  const along = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / len
  return along > -1e-6 && along < len + 1e-6 && Math.abs((bx - ax) * (z - az) - (bz - az) * (x - ax)) / len < 1e-6
})

function settle (pts) {
  let best = { y: -Infinity, a: 0, b: 0, miss: Infinity }
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      for (let k = j + 1; k < pts.length; k++) {
        const [p, q, r] = [pts[i], pts[j], pts[k]]
        const det = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])
        if (Math.abs(det) < 1e-3) continue
        // Only triangles around the centre of the card can carry it.
        const u = (-p[0] * (r[1] - p[1]) + p[1] * (r[0] - p[0])) / det
        const v = (-(q[0] - p[0]) * p[1] + (q[1] - p[1]) * p[0]) / det
        if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue
        const y = p[2] + u * (q[2] - p[2]) + v * (r[2] - p[2])
        if (y < best.y - 1e-7) continue
        const a = ((q[2] - p[2]) * (r[1] - p[1]) - (r[2] - p[2]) * (q[1] - p[1])) / det
        const b = ((q[0] - p[0]) * (r[2] - p[2]) - (r[0] - p[0]) * (q[2] - p[2])) / det
        const miss = pts.reduce((m, [x, z, h]) => Math.max(m, h - (y + a * x + b * z)), 0)
        if (y > best.y + 1e-7 || miss < best.miss) best = { y, a, b, miss }
      }
    }
  }
  return { y: best.y, a: best.a, b: best.b }
}

export const tilt = ({ a, b }) => new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(-a, 1, -b).normalize())
