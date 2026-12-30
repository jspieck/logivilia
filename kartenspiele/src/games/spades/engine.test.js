// node --test src/games/spades/engine.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, view, fromView, ActionError } from './engine.js'

const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647
// Earlier rounds are public, and their cards have the same names.
const running = snapshot => ({ ...snapshot, rounds: snapshot.rounds.slice(-1) })
const people = n => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, bot: false }))

test('computer games run to the end in every variant', () => {
  let caught = 0
  for (let g = 0; g < 60; g++) {
    const players = g % 3 ? 4 : 3
    const events = []
    const game = new Game({
      options: { players, mode: g % 2 ? 'suicide' : 'acehigh', reneging: g % 4 < 2, pass: g % 5, lowClub: g % 5 < 3, blindBehind: g % 7 < 3, end: 'rounds', rounds: 4 },
      seats: people(players).map((s, i) => ({ ...s, bot: i > 0, auto: i === 0 })),
      random: rnd(g + 1),
      emit: e => events.push(e)
    })
    game.start()
    let steps = 0
    while (game.botStep()) assert.ok(++steps < 5000)
    assert.equal(game.phase, 'over')
    assert.ok(events.at(-2).won !== null)
    caught += events.filter(e => e.type === 'caught').length
  }
  assert.equal(caught, 0, 'nobody accuses anyone here')
})

test('no seat is ever told about cards it cannot see', () => {
  for (const players of [4, 3]) {
    for (let g = 0; g < 12; g++) {
      const seen = Array.from({ length: players }, () => [])
      let game
      const sent = e => {
        for (let seat = 0; seat < players; seat++) {
          const mine = view(e, seat, players)
          assert.equal('private' in mine, false)
          seen[seat].push(JSON.stringify(mine))
        }
        // Everything sent now may only name cards that are public or this seat's own.
        for (let seat = 0; seat < players; seat++) {
          const hidden = game.hands.flatMap((h, s) => (s === seat && game.pickedUp[seat] ? [] : h)).map(c => c.key)
          const passed = game.gifts[seat]?.map(c => c.key) || []
          for (const text of [seen[seat].at(-1), JSON.stringify(running(game.snapshot(seat)))]) {
            for (const key of hidden) if (!passed.includes(key)) assert.ok(!text.includes(`"${key}"`), `${e.type} tells seat ${seat} about ${key}`)
          }
        }
      }
      game = new Game({ options: { players, mode: g % 2 ? 'suicide' : 'acehigh', pass: 1 + g % 3, end: 'rounds', rounds: 4, reneging: g % 3 === 0 }, seats: people(players).map(s => ({ ...s, auto: true })), random: rnd(g + 5), emit: sent })
      game.start()
      while (game.botStep());
      assert.equal(game.phase, 'over')
    }
  }
})

test('every seat sees itself as seat 0', () => {
  const e = view({ type: 'score', bids: ['a', 'b', 'c', 'd'], totals: [10, 20], won: 1, caught: { seat: 3, by: 0 }, score: [{ bags: 1 }, { bags: 2 }] }, 3, 4)
  assert.deepEqual(e.bids, ['d', 'a', 'b', 'c'])
  assert.deepEqual([e.totals, e.won, e.caught, e.score], [[20, 10], 0, { seat: 0, by: 1 }, [{ bags: 2 }, { bags: 1 }]])
  const three = view({ type: 'x', totals: [1, 2, 3], won: 0, seats: [0, 2] }, 2, 3)
  assert.deepEqual([three.totals, three.won, three.seats], [[3, 1, 2], 1, [1, 0]])
  assert.equal(fromView({ type: 'accuse', seat: 1 }, 3, 4).seat, 0)
})

test('what is not allowed is refused and changes nothing', () => {
  const game = new Game({ options: { blindNil: true }, seats: people(4), random: rnd(3), emit () {} })
  game.start()
  const no = (seat, action) => assert.throws(() => game.act(seat, action), ActionError)
  no(0, { type: 'bid', tricks: 3 })
  assert.equal(game.snapshot(0).hand, null, 'no cards before the blind nil question')
  for (let s = 0; s < 4; s++) game.act(s, { type: 'blind', yes: s === 2 })
  no(2, { type: 'blind', yes: false })
  assert.equal(game.bids[2].blind, true)
  const turn = () => game.waiting[0]
  for (const tricks of [0, 14, 2.5, '3', null]) no(turn(), { type: 'bid', tricks })
  no((turn() + 1) % 4, { type: 'bid', tricks: 3 })
  while (game.phase === 'bid') game.act(turn(), { type: 'bid', tricks: 3 })
  assert.equal(game.phase, 'pass')
  assert.deepEqual([...game.waiting].sort(), [0, 2])
  no(0, { type: 'pass', cards: [game.hands[1][0].key] })
  no(0, { type: 'pass', cards: [] })
  no(0, { type: 'pass', cards: game.hands[0].slice(0, 2).map(c => c.key) })
  for (const s of [0, 2]) game.act(s, { type: 'pass', cards: [game.hands[s][0].key] })
  assert.equal(game.phase, 'play')
  const lead = turn()
  no(lead, { type: 'play', card: game.hands[(lead + 1) % 4][0].key })
  assert.ok(game.hands[lead].some(c => c.key === 'clubs-2'))
  no(lead, { type: 'play', card: game.hands[lead].find(c => c.key !== 'clubs-2').key })
  assert.equal(game.snapshot(0).last, null)
  no(0, { type: 'accuse', seat: 1 })
  assert.equal(game.played.length, 0)
})

test('reneging: a person is caught by a computer, or accused by a person', () => {
  const options = { reneging: true, nil: false, end: 'rounds', rounds: 4 }
  for (const accuse of [true, false]) {
    let tried = 0
    for (let g = 1; g < 60 && !tried; g++) {
      const events = []
      const seats = people(4).map((s, i) => ({ ...s, bot: accuse ? false : i > 0, auto: accuse && i > 0 }))
      const game = new Game({ options, seats, random: rnd(g), emit: e => events.push(e) })
      game.start()
      let wrong = null
      while (game.round === 1 && game.phase !== 'result') {
        if (game.waiting.includes(0) && game.phase === 'play' && !wrong && game.trick.length && !game.tricks.length) {
          const led = game.trick[0].suit
          const other = game.hands[0].find(c => c.suit !== led)
          if (game.hands[0].some(c => c.suit === led) && other) {
            wrong = other
            game.act(0, { type: 'play', card: other.key })
            continue
          }
        }
        if (wrong && accuse && game.tricks.length === 1 && game.phase === 'play') {
          assert.throws(() => game.act(1, { type: 'accuse', seat: 3 }), ActionError, 'not the own partner')
          game.act(1, { type: 'accuse', seat: 0 })
          break
        }
        if (!game.botStep()) game.act(game.waiting[0], game.botAction(game.waiting[0]))
      }
      const caught = events.find(e => e.type === 'caught')
      if (!wrong || !caught) continue
      tried++
      assert.equal(caught.seat, 0)
      const score = events.find(e => e.type === 'score')
      assert.ok(score.totals[0] < 0 && score.totals[1] > 0)
    }
    assert.equal(tried, 1)
  }
})

test('with reneging any card can be led, and a wrong opening is caught', () => {
  const events = []
  const game = new Game({ options: { reneging: true, nil: false }, seats: people(4), random: rnd(5), emit: e => events.push(e) })
  game.start()
  while (game.phase === 'bid') game.act(game.waiting[0], { type: 'bid', tricks: 3 })
  const seat = game.waiting[0]
  const wrong = game.hands[seat].find(c => c.key !== 'clubs-2')
  game.act(seat, { type: 'play', card: wrong.key })
  for (let i = 0; i < 3; i++) game.act(game.waiting[0], game.botAction(game.waiting[0]))
  assert.equal(game.snapshot(0).last, null, 'nothing to look up')
  game.act((seat + 1) % 4, { type: 'accuse', seat })
  assert.deepEqual(events.find(e => e.type === 'caught'), { type: 'caught', seat, by: (seat + 1) % 4 })
})

test('in Suicide everyone can look at the last trick, even with reneging', () => {
  const game = new Game({ options: { mode: 'suicide', reneging: true }, seats: people(4).map(s => ({ ...s, auto: true })), random: rnd(5), emit () {} })
  game.start()
  while (game.tricks.length < 2) game.botStep()
  const { last, rounds } = game.snapshot(1)
  assert.deepEqual(rounds, [])
  assert.deepEqual(last.cards.map(c => c.card), game.tricks[1].cards.map(c => c.key))
  assert.equal((last.winner + 1) % 4, game.tricks[1].winner)
})
