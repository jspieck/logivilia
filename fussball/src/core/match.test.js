import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, view, moveLimit, ActionError } from './match.js'
import { normalize, describe } from './options.js'
import { random } from './random.js'

/** A clock that only runs when told to. */
function testClock () {
  let t = 0, id = 0
  const jobs = new Map()
  return {
    now: () => t,
    set (fn, ms) { jobs.set(++id, { fn, at: t + ms }); return id },
    clear (i) { jobs.delete(i) },
    run (ms) {
      const end = t + ms
      for (;;) {
        const next = [...jobs].filter(([, j]) => j.at <= end).sort((a, b) => a[1].at - b[1].at)[0]
        if (!next) break
        jobs.delete(next[0]); t = Math.max(t, next[1].at); next[1].fn()
      }
      t = end
    },
    get waiting () { return jobs.size }
  }
}
function setup (people, options = {}, seed = 1) {
  const clock = testClock(), events = []
  const match = new Match({ options, seats: [0, 1, 2, 3].map(i => (people.includes(i) ? { name: `P${i}` } : { name: null, bot: true })), emit: e => events.push(structuredClone(e)), random: random(seed), clock })
  match.start()
  const last = type => events.findLast(e => e.type === type)
  return { match, clock, events, last, draft: (seat, plan, figure = seat) => match.act(seat, { type: 'draft', no: match.no, figure, plan }), ready: (seat, extra) => match.act(seat, { type: 'ready', no: match.no, ...extra }) }
}
const RIGHT = { dx: 1, dy: 0, power: 0.5, late: false }

test('runs once everyone is ready, not before', () => {
  const { match, draft, ready, last } = setup([0, 1, 2, 3])
  for (const i of [0, 1, 2]) { draft(i, RIGHT); ready(i) }
  assert.equal(match.phase, 'plan')
  ready(3)
  assert.equal(match.phase, 'run')
  assert.deepEqual(last('run').plans, [RIGHT, RIGHT, RIGHT, null], 'without a plan a figure stands still')
})

test('being ready can be taken back; then plans can change again', () => {
  const { match, draft, ready } = setup([0, 2])
  ready(0)
  assert.throws(() => draft(0, RIGHT), ActionError)
  ready(0, { on: false })
  draft(0, RIGHT)
  ready(2)
  assert.equal(match.phase, 'plan')
})

test('the time limit starts the run; without a limit nothing happens by itself', () => {
  const a = setup([0], { time: 20 })
  a.clock.run(19_900)
  assert.equal(a.match.phase, 'plan')
  a.clock.run(200)
  assert.equal(a.match.phase, 'run')
  const b = setup([0], { time: 0 })
  b.clock.run(3_600_000)
  assert.equal(b.match.phase, 'plan')
  assert.equal(b.match.timeLeft(), null)
})

test('paused, the clock stands still', () => {
  const { match, clock } = setup([0], { time: 20 })
  clock.run(5000)
  match.pause(true)
  clock.run(600_000)
  assert.equal(match.phase, 'plan')
  assert.equal(match.timeLeft(), 15_000)
  match.pause(false)
  clock.run(14_900)
  assert.equal(match.phase, 'plan')
  clock.run(200)
  assert.equal(match.phase, 'run')
})

test('plans are for the own team only, until the run', () => {
  const { match, draft, events, clock } = setup([0, 1, 2])
  draft(0, RIGHT)
  clock.run(3000) // the computer beside the badger shows its plan as well
  const drafts = events.filter(e => e.type === 'draft')
  assert.ok(drafts.some(e => e.figure === 0) && drafts.some(e => e.figure === 3))
  for (const e of drafts) for (let seat = 0; seat < 4; seat++) assert.equal(view(e, seat) !== null, (e.figure < 2) === (seat < 2))
  assert.deepEqual(match.snapshot(1).plans[0], RIGHT)
  for (const seat of [2, 3]) assert.deepEqual(match.snapshot(seat).plans.slice(0, 2), [null, null])
  assert.equal(match.snapshot(0).plans[3], null)
})

test('nobody can plan for others, in other phases or for other moves', () => {
  const { match, draft, ready, clock } = setup([0, 2])
  assert.throws(() => draft(0, RIGHT, 1), ActionError)
  assert.throws(() => draft(0, RIGHT, 2), ActionError)
  assert.throws(() => draft(1, RIGHT), ActionError)
  assert.throws(() => match.act(0, { type: 'draft', no: 0, figure: 0, plan: RIGHT }), ActionError)
  assert.throws(() => match.act(0, { type: 'cheat', no: match.no }), ActionError)
  ready(0, { plans: [RIGHT, RIGHT, RIGHT, RIGHT] })
  assert.deepEqual([match.plans[0], match.plans[2]], [RIGHT, null])
  ready(2)
  assert.throws(() => draft(0, RIGHT), ActionError)
  clock.run(20_000)
  assert.equal(match.no, 2)
})

test('option: one person leads both animals', () => {
  const { match, draft, ready } = setup([0], { both: true })
  assert.deepEqual([0, 1, 2, 3].map(i => match.leader(i)), [0, 0, -1, -1])
  draft(0, RIGHT, 1)
  ready(0)
  assert.deepEqual(match.plans[1], RIGHT)
  assert.equal(match.phase, 'run')
})

test('whoever leaves is replaced, and nobody waits for them', () => {
  const { match, ready } = setup([0, 2])
  ready(0)
  match.setSeat(2, { away: true })
  assert.equal(match.phase, 'run')
})

test('a ball that does not move any more leads to a new kick-off', () => {
  const { match, clock, ready, events } = setup([0, 1, 2, 3])
  match.state.ball.x = 20
  for (let i = 0; i < 4; i++) { for (const s of [0, 1, 2, 3]) ready(s); clock.run(5000) }
  assert.equal(events.findLast(e => e.type === 'plan').note, 'stuck')
  assert.equal(match.state.ball.x, 0)
})

test('ten moves without a goal lead to a new kick-off', () => {
  const { match, clock, ready, draft, events } = setup([0, 1, 2, 3])
  for (let i = 0; i < 10; i++) {
    const { x, y } = match.state.ball // nudge the ball up and down
    Object.assign(match.state.men[0], { x, y: y > 0 ? y + 4.5 : y - 4.5 })
    draft(0, { dx: 0, dy: y > 0 ? -1 : 1, power: 0.4 })
    for (const s of [0, 1, 2, 3]) ready(s)
    clock.run(9000)
  }
  assert.equal(events.findLast(e => e.type === 'plan').note, 'dry')
})

test('games end even if nobody does anything', () => {
  const { match, clock, last, events } = setup([0, 1, 2, 3], { time: 20, goals: 3 })
  clock.run(3_600_000)
  assert.equal(match.phase, 'over')
  assert.equal(last('over').winner, null)
  assert.ok(events.some(e => e.note === 'golden'))
  assert.ok(last('over').moves <= moveLimit(match.options) + 12)
  assert.equal(clock.waiting, 0, 'no timer is left')
})

test('the lead decides at the move limit', () => {
  const { match, clock, last } = setup([0, 1, 2, 3], { time: 20, goals: 3 })
  match.score = [0, 1]
  clock.run(3_600_000)
  assert.deepEqual([last('over').winner, last('over').reason], [1, 'limit'])
})

test('whole games against the computer, on every level', () => {
  for (const [k, level] of ['leicht', 'normal', 'stark'].entries()) {
    const { match, clock, last, events } = setup([0], { time: 20, goals: 3, level }, 5 + k)
    clock.run(3_600_000)
    const over = last('over')
    assert.ok(over, level)
    if (over.reason === 'goals') assert.equal(Math.max(...over.score), 3)
    const goals = [0, 1].map(t => events.filter(e => e.type === 'run' && e.goal === t).length)
    assert.deepEqual(goals, over.score)
    assert.equal(match.no, over.moves)
  }
})

test('options from outside are checked', () => {
  assert.deepEqual(normalize({ goals: 99, time: -1, level: 'x', both: 'yes' }), { goals: 3, time: 30, level: 'normal', both: false })
  assert.deepEqual(normalize(null), normalize({}))
  assert.match(describe(normalize({ time: 0 })), /ohne Zeitlimit/)
})
