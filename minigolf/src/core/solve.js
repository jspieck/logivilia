// Finds out whether a course can be finished, and how hard it is. It plays
// strokes in all directions from every place a ball can come to rest:
//   least     fewest strokes that reach the hole
//   casual    strokes someone needs whose aim is a step off now and then
//   stuck     places from which the hole can never be reached (must be empty)
//   guide     expected strokes from every square; the computer players use it
import { compile, cellAt } from './course.js'
import { makeBall, play } from './sim.js'

const POWERS = [0.14, 0.24, 0.34, 0.45, 0.57, 0.7, 0.84, 1]

/** All strokes from one place: [time][direction][strength] -> 'in', 'lost', 'back' or [cell, x, y, keys]. */
export function explore (C, { x, y, keys }, { angles, clock }) {
  const direct = Math.atan2(C.hole.y - y, C.hole.x - x)
  return Array.from({ length: clock }, (_, t) => Array.from({ length: angles }, (_, i) => POWERS.map(power => {
    const b = makeBall(x, y, keys)
    play(C, [b], 0, { angle: direct + i / angles * Math.PI * 2, power, at: t * 1.37 })
    if (b.state === 'rest') return [cellAt(C, b.x, b.y), b.x, b.y, b.keys.sort()]
    return b.state === 'in' || b.state === 'lost' ? b.state : 'back'
  })))
}

/** expand(list of places) -> Promise of their tables; scripts/solve.js spreads them over several workers. */
export async function solve (course, { angles = 60, times = null, most = 1000, expand = null } = {}) {
  const C = compile(course), clock = times || (C.moving ? 2 : 1)
  expand ||= async list => list.map(s => explore(C, s, { angles, clock }))
  const states = [], known = new Map()
  const lost = new Set() // strokes that ended nowhere (endless rides)
  const idOf = ([cell, x, y, keys]) => {
    const key = `${cell}|${keys}`
    if (!known.has(key)) { known.set(key, states.length); states.push({ cell, x, y, keys, next: null }) }
    return known.get(key)
  }
  idOf([cellAt(C, C.tee.x, C.tee.y), C.tee.x, C.tee.y, []])
  for (let i = 0; i < states.length && i < most;) {
    const list = states.slice(i, most)
    const tables = await expand(list.map(({ x, y, keys }) => ({ x, y, keys })), { angles, clock })
    for (const table of tables) {
      const s = states[i], me = i++
      s.next = table.map(t => t.map(row => row.map(r => {
        if (r === 'in') return -1
        if (r === 'back') return -2 - me // penalty: back to the same place, one more stroke
        if (r === 'lost') { lost.add(s.cell); return me }
        return idOf(r)
      })))
    }
  }
  // Fewest strokes
  const done = states.filter(s => s.next), least = new Array(states.length).fill(Infinity)
  for (let change = true; change;) {
    change = false
    done.forEach((s, i) => {
      let best = least[i]
      for (const table of s.next) for (const row of table) for (const n of row) best = Math.min(best, 1 + (n === -1 ? 0 : n < -1 ? Infinity : least[n]))
      if (best < least[i]) { least[i] = best; change = true }
    })
  }
  // Expected strokes when the neighbouring directions and strengths happen too
  let value = states.map(() => 12)
  for (let round = 0; round < 80; round++) {
    const V = n => (n === -1 ? 0 : n < -1 ? 1 + value[-2 - n] : value[n])
    value = states.map((s, i) => {
      if (!s.next) return 12
      let sum = 0
      for (const table of s.next) {
        let best = 12
        const n = table.length
        for (let a = 0; a < n; a++) for (let p = 0; p < POWERS.length; p++) {
          const up = table[a][Math.min(POWERS.length - 1, p + 1)], down = table[a][Math.max(0, p - 1)]
          best = Math.min(best, 1 + (V(table[a][p]) * 4 + V(table[(a + 1) % n][p]) + V(table[(a + n - 1) % n][p]) + V(up) + V(down)) / 8)
        }
        sum += best
      }
      return Math.min(12, sum / s.next.length)
    })
  }
  const layers = {}
  states.forEach((s, i) => { (layers[s.keys.join()] ||= new Array(C.kind.length).fill(null))[s.cell] = Math.round(value[i] * 100) / 100 })
  return {
    states: states.length,
    complete: done.length === states.length,
    least: least[0],
    casual: Math.round(value[0] * 100) / 100,
    stuck: states.filter((s, i) => s.next && least[i] === Infinity).map(s => [s.cell % C.cols, Math.floor(s.cell / C.cols)]),
    endless: lost.size,
    worst: Math.max(...least.filter(v => v < Infinity)),
    guide: layers
  }
}
