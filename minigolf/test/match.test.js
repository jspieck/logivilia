// Turns, strokes, penalties, scorecards and whole games, without pauses.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Match, ActionError } from '../src/core/match.js'
import { COURSES } from '../src/courses/courses.js'
import { normalize, tourOf, describe, TOURS, LENGTHS } from '../src/core/options.js'
import { random } from '../src/core/random.js'

/** A clock that only runs when somebody turns it. */
function handClock () {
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
const person = name => ({ name, bot: false }), bot = () => ({ name: null, bot: true })
function setup (options, seats, seed = 1, room = false) {
  const clock = handClock(), events = []
  const m = new Match({ options, seats, emit: e => events.push(JSON.parse(JSON.stringify(e))), random: random(seed), clock, pace: 0, room })
  m.start()
  const of = type => events.filter(e => e.type === type)
  return { m, clock, events, of, last: type => of(type).at(-1) }
}
const push = (m, seat, power = 0.03, angle = 0) => m.act(seat, { type: 'stroke', no: m.no, angle, power, at: m.time() })

test('a whole game over ten courses: strokes add up, the fewest win', () => {
  const { m, clock, of, last } = setup({ tour: 'garten', level: 'normal' }, [bot(), bot(), bot(), bot()], 7)
  clock.run(60000)
  assert.equal(m.phase, 'over')
  const e = last('over')
  assert.equal(of('course').length, 10)
  assert.equal(of('card').length, 9)
  for (const [i, l] of e.scores.entries()) {
    assert.equal(l.length, 10)
    l.forEach((n, k) => assert.ok(n >= 1 && n <= COURSES[k].limit + 1))
    assert.equal(e.total[i], l.reduce((a, b) => a + b, 0))
  }
  assert.deepEqual(e.winners, [0, 1, 2, 3].filter(i => e.total[i] === Math.min(...e.total)))
  assert.equal(clock.size, 0, 'nothing keeps running')
  // Every course has somebody else begin
  const starts = of('turn').filter(t => t.note === 'course').map(t => t.seat)
  assert.deepEqual(starts.slice(0, 5), [0, 1, 2, 3, 0])
})

test('in turn: one stroke each; whoever is in is left out', () => {
  const { clock, of } = setup({ tour: 'muehle', turns: 'reihum', level: 'leicht' }, [bot(), null, bot(), bot()], 3)
  clock.run(60000)
  const s = of('stroke')
  for (let i = 1; i < s.length; i++) {
    const open = [0, 2, 3].filter(k => !s[i - 1].balls[k][4]), order = [0, 2, 3, 0, 2, 3], from = order.indexOf(s[i - 1].seat)
    assert.equal(s[i].seat, order.slice(from + 1).find(k => open.includes(k)))
  }
})

test('one after the other: each holes out first', () => {
  const { clock, of } = setup({ tour: 'muehle', turns: 'nacheinander', level: 'leicht' }, [bot(), bot(), bot(), null], 3)
  clock.run(60000)
  const row = of('stroke').map(s => s.seat)
  assert.deepEqual(row, [...row].sort())
  assert.deepEqual([...new Set(row)], [0, 1, 2])
})

test('water costs a stroke and brings the ball back', () => {
  const { m, clock, last } = setup({ tour: 'ententeich', bots: 0 }, [person('A'), null, null, null])
  let e
  for (let a = 0; a < 360 && e?.what !== 'water'; a += 10) {
    const was = m.balls[0].strokes, at = [m.balls[0].x, m.balls[0].y]
    push(m, 0, 0.6, a * Math.PI / 180)
    e = last('stroke')
    if (e.what === 'water') { assert.equal(e.balls[0][3], was + 2); assert.deepEqual(e.balls[0].slice(0, 2), at) } else assert.equal(e.balls[0][3], was + 1)
    clock.run(100)
    m.balls[0].strokes = 0
    if (m.phase !== 'aim') return assert.fail('holed out before it got wet')
  }
  assert.equal(e.what, 'water')
})

test('after the last allowed stroke one more is written down', () => {
  const { m, clock, last } = setup({ tour: 'muehle' }, [person('A'), null, null, null]), { limit } = COURSES[3]
  for (let i = 0; i < limit; i++) { assert.equal(m.phase, 'aim'); push(m, 0, 0.03, i % 2 ? Math.PI : 0); clock.run(100) }
  assert.equal(last('stroke').what, 'limit')
  assert.deepEqual(last('over').scores[0], [limit + 1])
})

test('only the one whose turn it is may strike, once, with sensible numbers', () => {
  const { m } = setup({ tour: 'garten', length: 'vorn' }, [person('A'), person('B'), null, null])
  const no = m.no
  assert.throws(() => push(m, 1), ActionError)
  assert.throws(() => push(m, -1), ActionError)
  assert.throws(() => m.act(0, { type: 'next' }), ActionError)
  for (const wrong of [{ angle: NaN }, { angle: '0' }, { power: 2 }, { power: 0 }, { power: undefined }]) assert.throws(() => m.act(0, { type: 'stroke', no, angle: 0, power: 0.5, at: 0, ...wrong }), ActionError)
  push(m, 0)
  assert.throws(() => m.act(0, { type: 'stroke', no, angle: 0, power: 0.5, at: 0 }), ActionError, 'still rolling')
})

test('the time of the moving parts comes with the stroke, but only if it is honest', () => {
  const { m, clock, last } = setup({ tour: 'muehle' }, [person('A'), null, null, null])
  clock.run(5000)
  m.act(0, { type: 'stroke', no: m.no, angle: 0, power: 0.1, at: 4.6 })
  assert.equal(last('stroke').stroke.at, 4.6)
  clock.run(5000)
  const now = m.time()
  m.act(0, { type: 'stroke', no: m.no, angle: 0, power: 0.1, at: now + 60 })
  assert.ok(Math.abs(last('stroke').stroke.at - now) < 0.01)
})

test('who is too slow: the computer strikes instead', () => {
  const { m, clock, of } = setup({ tour: 'fruehstuecksbrett', time: 30 }, [person('A'), person('B'), null, null], 1, true)
  clock.run(29000)
  assert.equal(of('stroke').length, 0)
  clock.run(1500)
  assert.equal(of('stroke')[0].note, 'timeout')
  assert.ok(m.phase === 'aim' && m.turn === 1)
})

test('who is gone is played by the computer until they are back', () => {
  const { m, clock, of } = setup({ tour: 'garten', length: 'vorn', time: 60 }, [person('A'), person('B'), null, null], 1, true)
  m.setSeat(0, { away: true })
  clock.run(100)
  assert.equal(of('stroke').length, 1)
  m.setSeat(0, { away: false })
  push(m, 1)
  clock.run(100)
  assert.equal(m.turn, 0)
  clock.run(3000)
  assert.equal(of('stroke').length, 2, 'back, so nobody plays for them')
})

test('the scorecard waits for everybody, and with a time limit not for ever', () => {
  const { m, clock } = setup({ tour: 'garten', length: 'vorn', time: 30 }, [person('A'), person('B'), null, null], 1, true)
  const toCard = () => { while (m.phase !== 'card') { for (const b of m.balls) if (b) b.strokes = 99; push(m, m.turn); clock.run(100) } }
  toCard()
  m.act(0, { type: 'next' })
  clock.run(100)
  assert.equal(m.index, 0)
  m.act(1, { type: 'next' })
  clock.run(1)
  assert.equal(m.index, 1)
  toCard()
  clock.run(25100)
  assert.equal(m.index, 2)
})

test('a break stops the clock and the moving parts', () => {
  const { m, clock } = setup({ tour: 'muehle', time: 30 }, [person('A'), null, null, null], 1, true)
  clock.run(10000)
  m.pause(true)
  clock.run(500000)
  assert.equal(m.time(), 10)
  assert.equal(m.timeLeft(), 20000)
  m.pause(false)
  clock.run(1000)
  assert.equal(m.time(), 11)
  assert.equal(m.phase, 'aim')
})

test('knocked balls: moved ones keep their strokes, sunk ones are in, wet ones come back', () => {
  let moved = 0, sunk = 0, back = 0
  for (let seed = 1; seed < 9; seed++) {
    const { clock, of } = setup({ tour: seed % 2 ? 'ententeich' : 'eisdiele', bump: true, level: 'leicht' }, [bot(), bot(), bot(), bot()], seed)
    clock.run(60000)
    const s = of('stroke')
    for (let i = 1; i < s.length; i++) for (let k = 0; k < 4; k++) {
      if (k === s[i].seat) continue
      const a = s[i - 1].balls[k], b = s[i].balls[k], how = s[i].others.find(o => o[0] === k)?.[1]
      assert.equal(a[3], b[3], 'nobody pays for the stroke of another')
      if (a[0] !== b[0] || a[1] !== b[1]) moved++
      if (how === 'in') { sunk++; assert.ok(b[4] && !a[4]) }
      if (how === 'back') { back++; assert.deepEqual(a, b) }
    }
  }
  assert.ok(moved > 0, `moved ${moved}, sunk ${sunk}, back ${back}`)
})

test('without knocking the others stay where they are', () => {
  const { clock, of } = setup({ tour: 'eisdiele', bump: false, level: 'leicht' }, [bot(), bot(), bot(), bot()], 2)
  clock.run(60000)
  const s = of('stroke')
  for (let i = 1; i < s.length; i++) for (let k = 0; k < 4; k++) if (k !== s[i].seat) assert.deepEqual(s[i - 1].balls[k], s[i].balls[k])
})

test('a snapshot has everything for joining in, at any moment', () => {
  const { m, clock } = setup({ tour: 'garten', length: 'vorn', time: 60 }, [person('A'), bot(), null, null], 1, true)
  let s = m.snapshot(0)
  assert.ok(s.phase === 'aim' && s.stroke === null && s.balls.length === 4 && s.left === 60000)
  push(m, 0, 0.5)
  s = JSON.parse(JSON.stringify(m.snapshot(0)))
  assert.ok(s.phase === 'run' && s.stroke.track.n > 10 && s.stroke.since === 0)
  clock.run(0)
  assert.equal(m.snapshot(-1).seat, -1)
})

test('options from outside are cleaned', () => {
  const usual = normalize(null)
  for (const o of [undefined, 5, { tour: '__proto__', turns: 1, bump: 'ja', time: -1, bots: 9, level: [] }]) assert.deepEqual(normalize(o), usual)
  assert.ok(normalize({ time: 0 }, { room: true }).time > 0, 'a room always has a time limit')
  assert.equal(normalize({ tour: 'muehle' }).tour, 'muehle')
  assert.ok(Object.keys(TOURS).every(t => normalize({ tour: t }).tour === t))
})

test('a round is a set of ten, half of one, a mix or a single course', () => {
  const nums = (from, n) => Array.from({ length: n }, (_, i) => from + i)
  const of = (tour, length) => tourOf(normalize({ tour, length }), random(4))
  assert.deepEqual(of('garten', 'ganz'), nums(0, 10))
  assert.deepEqual(of('jahrmarkt', 'vorn'), nums(20, 5))
  assert.deepEqual(of('meister', 'hinten'), nums(45, 5))
  assert.deepEqual(of('muehle', 'ganz'), [3])
  assert.deepEqual(of('finale', 'vorn'), [49])
  for (const [length, n] of [['ganz', 10], ['vorn', 5], ['hinten', 5]]) {
    const mix = of('bunt', length)
    assert.equal(new Set(mix).size, n)
    assert.deepEqual(mix, [...mix].sort((a, b) => a - b))
    assert.ok(mix.every(i => COURSES[i]))
  }
  assert.notDeepEqual(tourOf(normalize({ tour: 'bunt' }), random(1)), tourOf(normalize({ tour: 'bunt' }), random(2)))
  for (const tour of [...Object.keys(TOURS), 'finale']) for (const length of Object.keys(LENGTHS)) assert.doesNotMatch(String(describe(normalize({ tour, length }))), /undefined|NaN/)
})

for (const tour of ['picknick', 'jahrmarkt', 'zauberwald', 'meister']) {
  test(`the set ${tour} can be played to the end, everybody on every course`, () => {
    const { m, clock, last } = setup({ tour, level: 'normal' }, [bot(), bot(), null, null], 5)
    clock.run(60000)
    assert.equal(m.phase, 'over')
    const { scores } = last('over')
    for (const i of [0, 1]) {
      assert.equal(scores[i].length, 10)
      scores[i].forEach((n, k) => assert.ok(n >= 1 && n <= COURSES[m.tour[k]].limit + 1))
    }
    assert.ok(scores.flat().filter(Boolean).reduce((a, b) => a + b, 0) / 2 < 45, 'far from the limits')
  })
}
