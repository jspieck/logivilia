// For the tests of match and race: a match on a clock that is turned by hand.
import { Match } from '../src/core/match.js'
import { random } from '../src/core/random.js'

/** A clock that only runs when somebody turns it. */
export function handClock () {
  let t = 1000, id = 0
  const list = new Map()
  return {
    now: () => t,
    set: (fn, ms) => { list.set(++id, { fn, at: t + ms }); return id },
    clear: i => list.delete(i),
    run (ms) {
      const end = t + ms
      for (let n = 0; ; n++) {
        const next = [...list].filter(([, e]) => e.at <= end).sort((a, b) => a[1].at - b[1].at)[0]
        if (!next) break
        if (n > 20000) throw new Error('runs for ever')
        list.delete(next[0])
        t = Math.max(t, next[1].at)
        next[1].fn()
      }
      t = end
    },
    get size () { return list.size }
  }
}
export const person = name => ({ name, bot: false }), bot = () => ({ name: null, bot: true })
export function setup (options, seats, seed = 1, room = false) {
  const clock = handClock(), events = []
  const m = new Match({ options, seats, emit: e => events.push(JSON.parse(JSON.stringify(e))), random: random(seed), clock, pace: 0, room })
  m.start()
  const of = type => events.filter(e => e.type === type)
  return { m, clock, events, of, last: type => of(type).at(-1) }
}
export const push = (m, seat, power = 0.03, angle = 0) => m.act(seat, { type: 'stroke', no: m.no, angle, power, at: m.time() })
