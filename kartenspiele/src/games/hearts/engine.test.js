// node --test src/games/hearts/engine.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, view, fromView, ActionError } from './engine.js'
import { cardPoints, inPlay, isStarter, passOffset, normalize } from './rules.js'

const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const running = snapshot => ({ ...snapshot, rounds: snapshot.rounds.slice(-1) })
const people = n => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, bot: false }))
const deal = (options, seed = 3, seats) => {
  const events = []
  const o = normalize(options)
  const game = new Game({ options, seats: seats || people(o.players), random: rnd(seed), emit: e => events.push(e) })
  game.start()
  return { game, events }
}
/** Lets whoever is asked answer like a computer player. */
const step = game => game.botStep() || game.act(game.waiting[0], game.botAction(game.waiting[0]))

test('computer games run to the end in every variant', () => {
  const seen = { moons: 0, self: 0, caught: 0 }
  for (let g = 0; g < 120; g++) {
    const players = g % 3 ? 4 : 3
    const moon = ['others', 'self', 'choose'][g % 5 % 3]
    const { game, events } = deal({
      players, moon, reneging: g % 4 === 0, pass: g % 5, hold: g % 2 === 0, jack: g % 3 === 1, queenBreaks: g % 7 === 0, firstPoints: g % 6 === 0,
      ...(g % 2 ? { end: 'rounds', rounds: 4 } : { points: 50 })
    }, g + 1, people(players).map((s, i) => ({ ...s, bot: i > 0, auto: i === 0 })))
    let steps = 0
    while (game.botStep()) assert.ok(++steps < 20000)
    assert.equal(game.phase, 'over')
    const scores = events.filter(e => e.type === 'score')
    assert.equal(game.totals[scores.at(-1).won], Math.min(...game.totals))
    const sum = Array(players).fill(0)
    for (const s of scores) {
      s.score.forEach((x, i) => { sum[i] += x.points })
      const round = s.score.reduce((n, x) => n + x.points - x.jack, 0)
      const shot = s.score.some(x => x.moon)
      if (shot) seen[round < 0 ? 'self' : 'moons']++
      assert.ok(shot ? [-26, 26 * (players - 1)].includes(round) : round === 26)
    }
    assert.deepEqual(sum, game.totals)
    seen.caught += events.filter(e => e.type === 'caught').length
  }
  assert.ok(seen.moons && seen.self, JSON.stringify(seen))
  assert.equal(seen.caught, 0, 'nobody accuses anyone here')
})

for (const players of [4, 3]) {
  test(`passing with ${players}: the right seat gets the cards, in every round of the cycle`, () => {
    const { game, events } = deal({ players, end: 'rounds', rounds: 8 })
    for (let round = 1; round <= players + 1; round++) {
      assert.equal(game.round, round)
      const offset = passOffset(game.options, round)
      if (!offset) assert.equal(game.phase, 'play')
      else {
        assert.equal(game.phase, 'pass')
        const gifts = game.hands.map(h => h.slice(0, 3).map(c => c.key))
        gifts.forEach((cards, seat) => {
          assert.ok(events.at(-1).type === 'wait', 'nothing moves before everyone has chosen')
          game.act(seat, { type: 'pass', cards })
        })
        const passed = events.findLast(e => e.type === 'passed')
        gifts.forEach((cards, seat) => {
          const to = (seat + offset) % players
          assert.deepEqual(passed.private[to].got, cards)
          for (const key of cards) assert.equal(game.hands[to].find(c => c.key === key).seat, to)
        })
      }
      assert.ok(game.hands.every(h => h.length === (players === 4 ? 13 : 17)))
      assert.ok(game.hands.flat().every(c => inPlay(c, players)))
      assert.ok(game.hands[game.waiting[0]].some(isStarter), 'the 2 of clubs leads')
      assert.deepEqual(game.legal(game.waiting[0]).map(c => c.key), ['clubs-2'])
      while (game.round === round) step(game)
    }
  })
}

test('no seat is ever told about cards it cannot see', () => {
  for (const players of [4, 3]) {
    for (let g = 0; g < 5; g++) {
      let game
      const sent = e => {
        for (let seat = 0; seat < players; seat++) {
          const mine = view(e, seat, players)
          assert.equal('private' in mine, false)
          const hidden = game.hands.flatMap((h, s) => (s === seat && game.pickedUp[seat] ? [] : h)).map(c => c.key)
          const passed = game.gifts[seat]?.map(c => c.key) || []
          for (const text of [JSON.stringify(mine), JSON.stringify(running(game.snapshot(seat)))]) {
            for (const key of hidden) if (!passed.includes(key)) assert.ok(!text.includes(`"${key}"`), `${e.type} tells seat ${seat} about ${key}`)
          }
        }
      }
      game = new Game({ options: { players, end: 'rounds', rounds: 4, reneging: g % 3 === 0, moon: 'choose' }, seats: people(players).map(s => ({ ...s, auto: true })), random: rnd(g + 5), emit: sent })
      game.start()
      while (game.botStep());
      assert.equal(game.phase, 'over')
    }
  }
})

test('every seat sees itself as seat 0', () => {
  const e = view({ type: 'score', totals: [10, 20, 30, 40], won: 1, caught: { seat: 3, by: 0 }, haul: ['a', 'b', 'c', 'd'], score: [{ points: 1 }, { points: 2 }, { points: 3 }, { points: 4 }] }, 3, 4)
  assert.deepEqual([e.totals, e.won, e.caught, e.haul], [[40, 10, 20, 30], 2, { seat: 0, by: 1 }, ['d', 'a', 'b', 'c']])
  assert.deepEqual(e.score.map(s => s.points), [4, 1, 2, 3])
  assert.equal(fromView({ type: 'accuse', seat: 1 }, 3, 4).seat, 0)
})

test('what is not allowed is refused and changes nothing', () => {
  const { game } = deal({})
  const no = (seat, action) => assert.throws(() => game.act(seat, action), ActionError)
  const keys = (seat, n) => game.hands[seat].slice(0, n).map(c => c.key)
  no(0, { type: 'play', card: keys(0, 1)[0] })
  no(0, { type: 'pass', cards: keys(0, 2) })
  no(0, { type: 'pass', cards: keys(0, 4) })
  no(0, { type: 'pass', cards: keys(1, 3) })
  no(0, { type: 'pass', cards: Array(3).fill(keys(0, 1)[0]) })
  no(0, { type: 'pass' })
  for (let s = 0; s < 4; s++) game.act(s, { type: 'pass', cards: keys(s, 3) })
  const lead = game.waiting[0]
  no(lead, { type: 'play', card: game.hands[lead].find(c => !isStarter(c)).key })
  no((lead + 1) % 4, { type: 'play', card: keys((lead + 1) % 4, 1)[0] })
  no(lead, { type: 'moon', self: true })
  no(lead, { type: 'accuse', seat: (lead + 1) % 4 })
  assert.equal(game.played.length, 0)
})

test('who shoots the moon may choose what it counts for', () => {
  for (const self of [true, false]) {
    const { game, events } = deal({ moon: 'choose', pass: 0, end: 'rounds', rounds: 4 })
    // Seat 2 has taken everything that counts.
    const cards = game.hands.flat()
    game.hands = game.hands.map(() => [])
    game.tricks = [{ winner: 2, cards: cards.filter(cardPoints) }, { winner: 0, cards: cards.filter(c => !cardPoints(c)) }]
    game.finish()
    assert.deepEqual([game.phase, game.waiting], ['moon', [2]])
    assert.throws(() => game.act(1, { type: 'moon', self }), ActionError)
    game.act(2, { type: 'moon', self })
    assert.deepEqual(events.findLast(e => e.type === 'score').totals, self ? [0, 0, -26, 0] : [26, 26, 0, 26])
    assert.equal(game.phase, 'result')
  }
})

test('reneging: the wrong card is possible, and whoever is caught takes 26', () => {
  let tried = 0
  for (let g = 1; g < 40 && !tried; g++) {
    const { game, events } = deal({ reneging: true, pass: 0 }, g)
    let wrong = null
    while (game.phase === 'play' && !(wrong && !game.trick.length)) {
      const seat = game.waiting[0]
      const led = game.trick[0]?.suit
      const other = game.tricks.length === 1 && led && game.hands[seat].some(c => c.suit === led) && game.hands[seat].find(c => c.suit !== led)
      if (!wrong && other) { wrong = seat; game.act(seat, { type: 'play', card: other.key }) } else game.act(seat, game.botAction(seat))
    }
    if (wrong === null) continue
    tried++
    const by = (wrong + 1) % 4, honest = (wrong + 2) % 4
    game.act(by, { type: 'accuse', seat: honest })
    assert.equal(events.at(-1).type, 'accused')
    assert.throws(() => game.act(by, { type: 'accuse', seat: wrong }), ActionError, 'once per round')
    game.act(honest, { type: 'accuse', seat: wrong })
    const score = events.findLast(e => e.type === 'score')
    assert.deepEqual(score.totals, [0, 1, 2, 3].map(s => (s === wrong ? 26 : 0)))
    assert.deepEqual(score.caught, { seat: wrong, by: honest })
  }
  assert.equal(tried, 1)
})
