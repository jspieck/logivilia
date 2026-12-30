// Everyone at once: own balls, meeting balls, and the clock after the first one.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ActionError } from '../src/core/match.js'
import { player as reader } from '../src/core/track.js'
import { bot, person, setup } from './hand.js'

const race = (more, seats, seed) => setup({ tour: 'fruehstuecksbrett', turns: 'zugleich', ...more }, seats, seed, true)
const kick = (m, seat, angle, power, no = m.race.balls[seat].n) => m.act(seat, { type: 'stroke', no, angle, power, at: m.time() })
/** Lets a ball lie anywhere, as if it had been played there. */
const put = (m, seat, x, y) => Object.assign(m.race.balls[seat], { on: true, x: x * 4, y: y * 4 })

test('everyone at once: nobody waits, and every ball counts its own strokes', () => {
  const { m, clock, of } = race({ bump: false }, [person('A'), person('B'), null, null])
  assert.equal(m.phase, 'race')
  kick(m, 0, 0, 0.3)
  clock.run(50)
  kick(m, 1, 0, 0.3)
  assert.throws(() => kick(m, 0, 0, 0.3), ActionError, 'its own ball still rolls')
  kick(m, 0, 0, 0.3, 0) // the first one once more: ignored
  clock.run(9000)
  assert.deepEqual(m.race.balls.map(b => b?.strokes), [1, 1, undefined, undefined])
  assert.deepEqual([m.race.balls[0].x, m.race.balls[0].y], [m.race.balls[1].x, m.race.balls[1].y], 'the same stroke, and no knocking')
  assert.equal(of('ball').length, 2)
  assert.equal(of('go').length, 2)
  kick(m, 0, 0, 0.3)
})

test('everyone at once: rolling balls meet, and the later stroke replaces what was calculated before', () => {
  const run = bump => {
    const { m, clock, of } = race({ bump }, [person('A'), person('B'), null, null])
    kick(m, 0, 0, 0.35)
    clock.run(100)
    kick(m, 1, 0, 0.75) // catches up
    const last = of('go').at(-1)
    clock.run(12000)
    return { m, last, knocks: last.hits.filter(h => h[1] === 'click').length }
  }
  const with_ = run(true), without = run(false)
  assert.equal(with_.last.track.balls.length, 2, 'both are in the new recording')
  assert.ok(with_.knocks > 0)
  assert.equal(without.last.track.balls.length, 1)
  assert.equal(without.knocks, 0)
  assert.notEqual(with_.m.race.balls[0].x, without.m.race.balls[0].x)
  assert.deepEqual(with_.m.race.balls.slice(0, 2).map(b => [b.strokes, b.moving]), [[1, false], [1, false]])
})

test('everyone at once: the recording that goes on begins where the ball was', () => {
  const { m, clock, of } = race({ bump: true }, [person('A'), person('B'), null, null])
  kick(m, 0, 0, 0.6)
  clock.run(400)
  kick(m, 1, Math.PI, 0.03) // the other way
  const [one, two] = of('go'), a = reader(one.track), b = reader(two.track), t = two.at - one.at
  const met = Math.min(1.5, ...two.hits.filter(h => h[1] === 'click').map(h => h[0] / 60 - 0.05))
  assert.ok(met > 0.6)
  for (const s of [0, 0.2, 0.5, met]) for (const k of ['x', 'y']) assert.ok(Math.abs(a(t + s)[0][k] - b(s)[0][k]) < 0.15, `after ${s} s`)
})

test('everyone at once: when the first is in, the clock starts; who is late gets the worst score and two more', () => {
  for (const [options, seconds, more] of [[{}, 25, 2], [{ finish: 15, late: 5 }, 15, 5]]) {
    const { m, clock, of, last } = race({ bump: false, tour: 'garten', length: 'kurz', ...options }, [person('A'), person('B'), person('C'), null])
    kick(m, 1, Math.PI / 2, 0.05)
    clock.run(4000)
    const { hole } = m.course, in_ = seat => { put(m, seat, hole[0] - 0.6, hole[1]); kick(m, seat, 0, 0.17) }
    in_(0)
    clock.run(3000)
    assert.ok(m.race.balls[0].done, 'A is in')
    assert.equal(of('late').length, 1)
    assert.ok(Math.abs(last('late').left - seconds * 1000) < 10)
    m.race.balls[2].strokes = 3
    in_(2)
    clock.run(3000)
    assert.deepEqual([m.phase, m.race.balls[2].done, m.race.balls[2].strokes], ['race', true, 4])
    clock.run(seconds * 1000)
    assert.equal(m.phase, 'card')
    assert.deepEqual(last('card').scores.map(l => l?.[0] ?? null), [1, 4 + more, 4, null])
    assert.deepEqual([last('card').late, last('card').extra], [[1], more])
  }
})

test('everyone at once: a ball that rolls when time runs out may still go in', () => {
  const { m, clock, last } = race({ bump: false, tour: 'garten', length: 'kurz' }, [person('A'), person('B'), null, null])
  const { hole } = m.course
  put(m, 0, hole[0] - 0.6, hole[1]); kick(m, 0, 0, 0.17)
  clock.run(2000)
  const rest = m.timeLeft()
  clock.run(rest - 50)
  put(m, 1, hole[0] - 0.6, hole[1]); kick(m, 1, 0, 0.17)
  clock.run(5000)
  assert.deepEqual(last('card').scores.slice(0, 2), [[1], [1]])
  assert.deepEqual(last('card').late, [])
})

test('everyone at once: computers play whole rounds, with and without knocking', () => {
  for (const bump of [true, false]) {
    const { m, clock, of, last } = setup({ tour: 'garten', length: 'kurz', turns: 'zugleich', bump }, [bot(), bot(), bot(), bot()], 5)
    clock.run(900000)
    assert.equal(m.phase, 'over')
    assert.equal(of('late').length, 0, 'computers do not hurry anybody')
    for (const l of last('over').scores) assert.ok(l.length >= 3 && l.every(n => n > 0))
    assert.equal(clock.size, 0)
  }
})
