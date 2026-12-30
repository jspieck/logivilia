// A match that is written down, and errors inside it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/core/match.js'
import { random } from '../src/core/random.js'
import { bot, handClock, person, setup } from './hand.js'

for (const turns of ['reihum', 'zugleich']) test(`a round goes on after a restart, whatever was happening: ${turns}`, () => {
  for (const when of [0, 200, 6000]) {
    const { m, clock } = setup({ tour: 'garten', length: 'kurz', turns }, [person('A'), bot(), null, null], 3, true)
    m.act(0, { type: 'stroke', no: turns === 'reihum' ? m.no : 0, angle: 0, power: 0.4, at: 0 })
    clock.run(when)
    const data = JSON.parse(JSON.stringify(m.save())), events = [], after = handClock()
    m.close()
    const n = Match.restore(data, { emit: e => events.push(e), random: random(1), clock: after, pace: 0 })
    n.setSeat(0, { away: true }) // the computer plays on for both
    for (let i = 0; i < 40 && n.phase !== 'over'; i++) { after.run(60000); if (n.phase === 'card') n.nextCourse() }
    assert.equal(n.phase, 'over', `${turns} after ${when} ms`)
    assert.ok(n.scores[0].length === n.tour.length)
  }
})

test('an error inside a round goes to whoever looks after it', () => {
  const clock = handClock(), errors = []
  const m = new Match({ options: {}, seats: [bot(), person('A')], emit: () => {}, clock, pace: 0, room: true, onError: e => errors.push(e.message) })
  m.start()
  m.after('x', 10, () => { throw new Error('broken') })
  clock.run(20)
  assert.deepEqual(errors, ['broken'])
})
