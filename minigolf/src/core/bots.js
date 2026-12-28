// Computer players. They try strokes in their head with the same physics,
// judge where the ball would end with the course's guide (see solve.js), and
// then their hand is not quite steady. think() is a generator: whoever runs it
// decides how much of it to do before the screen or the server needs a break.
import { CELL, VOID, WATER, height, cellAt } from './course.js'
import { makeBall, play } from './sim.js'

// tries: strokes tried; angle (radians), power, time: how unsteady the hand is;
// careful: how often the best ideas are tried again with an unsteady hand
export const SKILL = {
  leicht: { tries: 90, angle: 0.085, power: 0.1, time: 0.25, best: 6, careful: 2 },
  normal: { tries: 240, angle: 0.034, power: 0.05, time: 0.12, best: 10, careful: 6 },
  stark: { tries: 520, angle: 0.011, power: 0.018, time: 0.05, best: 16, careful: 8 }
}

/** Without a solver's guide: the way to the hole over the floor, as a rough number of strokes. */
export function roughGuide (C) {
  const cost = new Array(C.kind.length).fill(Infinity), start = cellAt(C, C.hole.x, C.hole.y), open = [start]
  const ok = i => i >= 0 && C.kind[i] !== VOID && C.kind[i] !== WATER
  cost[start] = 0
  while (open.length) {
    open.sort((a, b) => cost[b] - cost[a])
    const i = open.pop(), x = i % C.cols, y = Math.floor(i / C.cols), next = []
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (x + dx >= 0 && x + dx < C.cols && y + dy >= 0 && y + dy < C.rows) next.push([i + dx + dy * C.cols, 1])
    for (const t of C.teleports) if (t.mate && cellAt(C, t.x, t.y) === i) next.push([cellAt(C, t.mate.x, t.mate.y), 1])
    for (const [j, d] of next) if (ok(j) && cost[i] + d < cost[j]) { cost[j] = cost[i] + d; open.push(j) }
  }
  return { '': cost.map(v => (v === Infinity ? null : 1 + v / 9)) }
}

export function valueAt (C, guide, x, y, keys) {
  const list = guide[[...keys].sort().join()] || guide['']
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL)
  let best = list[cellAt(C, x, y)] ?? null
  for (let r = 1; best === null && r < 4; r++) {
    for (let j = cy - r; j <= cy + r; j++) for (let i = cx - r; i <= cx + r; i++) {
      const v = i < 0 || j < 0 || i >= C.cols || j >= C.rows ? null : list[j * C.cols + i]
      if (v !== null && (best === null || v < best)) best = v
    }
  }
  return best ?? 8
}

const bell = rnd => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())

/**
 * balls: all balls on the course, who: index of the own one.
 * now: time of the moving parts when the ball can be struck at the earliest.
 * Returns { angle, power, at }.
 */
export function * think (C, guide, balls, who, { level = 'normal', bump = false, now = 0, rnd = Math.random } = {}) {
  const s = SKILL[level], me = balls[who], here = valueAt(C, guide, me.x, me.y, me.keys)
  const makeCopy = b => Object.assign(makeBall(b.x, b.y, b.keys), { z: height(C, b.x, b.y) })
  const judge = stroke => {
    const b = bump ? balls.map(b => makeCopy(b)) : [makeCopy(me)], own = bump ? b[who] : b[0]
    play(C, b, bump ? who : 0, stroke, { bump })
    if (own.state === 'in') return 1
    if (own.state !== 'rest') return 2 + here
    const far = Math.hypot(own.x - C.hole.x, own.y - C.hole.y)
    return 1 + valueAt(C, guide, own.x, own.y, own.keys) + Math.min(0.3, far / 300)
  }
  const later = () => (C.moving ? now + rnd() * 4 : now)
  const direct = Math.atan2(C.hole.y - me.y, C.hole.x - me.x), ideas = []
  for (let i = 0; i < s.tries; i++) {
    // A few straight at the hole, the rest all around
    const angle = i % 8 === 0 ? direct + (rnd() - 0.5) * 0.12 : (i + rnd()) / s.tries * Math.PI * 2 * 7
    const stroke = { angle, power: 0.12 + 0.88 * rnd() ** 0.8, at: later() }
    ideas.push({ stroke, score: judge(stroke) })
    if (i % 12 === 11) yield
  }
  ideas.sort((a, b) => a.score - b.score)
  const shaky = ({ angle, power, at }) => ({
    angle: angle + bell(rnd) * s.angle,
    power: Math.min(1, Math.max(0.05, power * (1 + bell(rnd) * s.power))),
    at: C.moving ? Math.max(now, at + bell(rnd) * s.time) : at
  })
  const best = ideas.slice(0, s.best)
  for (const idea of best) {
    for (let k = 0; k < s.careful; k++) idea.score += judge(shaky(idea.stroke))
    yield
  }
  best.sort((a, b) => a.score - b.score)
  return shaky(best[0].stroke)
}

/** Thinks without a break, for tests and scripts. */
export function decide (...args) {
  const run = think(...args)
  for (;;) { const { done, value } = run.next(); if (done) return value }
}
