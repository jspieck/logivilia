// A recorded stroke. Whoever runs the game (the server, or the page when you
// play alone) calculates it once; every screen only plays the recording. So
// all browsers show the same, whatever machine they run on.
import { DT, play, makeBall } from './sim.js'
import { height } from './course.js'

const EVERY = 4 // steps per recorded picture
export const RATE = Math.round(1 / DT / EVERY) // recorded pictures per second
const q = v => Math.round(v * 100)
const r = v => Math.round(v * 100) / 100

/** Changes from picture to picture in hundredths, without the zeros at the end. */
function pack (values) {
  const d = values.map((v, i) => (i ? v - values[i - 1] : v))
  while (d.length > 1 && !d[d.length - 1]) d.pop()
  return d
}
function unpack (d, n) {
  const out = new Float64Array(n)
  let v = 0
  for (let i = 0; i < n; i++) { v += d[i] || 0; out[i] = v / 100 }
  return out
}

/**
 * balls: [{ seat, x, y, keys }], who: seat that strikes.
 * Returns the recording and where each ball ends: { seat, state, x, y, keys }.
 */
export function record (C, balls, who, stroke, { bump }) {
  // Without knocking, only the struck ball takes part.
  const list = bump ? balls : balls.filter(b => b.seat === who)
  const sim = list.map(b => Object.assign(makeBall(b.x, b.y, b.keys), { z: height(C, b.x, b.y) }))
  const lines = sim.map(() => [[], [], []]), cuts = sim.map(() => []), hits = []
  let n = 0
  const shoot = () => { sim.forEach((b, i) => { [b.x, b.y, b.z].forEach((v, k) => lines[i][k].push(q(v))); if (b.cut) { cuts[i].push(n); b.cut = false } }); n++ }
  shoot()
  let step = 0
  play(C, sim, list.findIndex(b => b.seat === who), stroke, {
    bump,
    hit: (kind, i, strength, x, y) => { if (hits.length < 200) hits.push([n, kind, list[i].seat, r(strength), r(x), r(y)]) },
    each: () => { if (++step % EVERY === 0) shoot() }
  })
  shoot()
  const moved = list.map((b, i) => lines[i].some(l => l.some(v => v !== l[0])) || b.seat === who)
  return {
    track: { n, balls: list.flatMap((b, i) => (moved[i] ? [{ seat: b.seat, cuts: cuts[i], lines: lines[i].map(pack) }] : [])) },
    hits,
    ends: list.map((b, i) => ({ seat: b.seat, state: sim[i].state, x: r(sim[i].x), y: r(sim[i].y), keys: [...sim[i].keys] }))
  }
}

/** Recording -> function(seconds) that returns a list of { seat, x, y, z } for that moment. */
export function player ({ n, balls }) {
  const list = balls.map(b => ({ seat: b.seat, cuts: new Set(b.cuts), l: b.lines.map(d => unpack(d, n)), at: { seat: b.seat, x: 0, y: 0, z: 0 } }))
  return Object.assign(t => {
    const f = Math.min(n - 1, Math.max(0, t * RATE)), i = Math.floor(f), j = Math.min(n - 1, i + 1), k = f - i
    return list.map(({ cuts, l, at }) => {
      const m = cuts.has(j) ? 0 : k // through a teleporter there is no way in between
      at.x = l[0][i] + (l[0][j] - l[0][i]) * m
      at.y = l[1][i] + (l[1][j] - l[1][i]) * m
      at.z = l[2][i] + (l[2][j] - l[2][i]) * m
      return at
    })
  }, { seconds: (n - 1) / RATE })
}
