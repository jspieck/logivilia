// node --test src/games/spades/rules.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { normalize, allowedBids, passingTeams, scoreRound, winner, legalCards, winningCard, partner, sides, handSize, inPlay, isRenege, reneged, scoreCaught } from './rules.js'
import { chooseBid, choosePass, chooseCard, temptation } from './bots.js'

const n = tricks => ({ tricks, nil: false, blind: false })
const NIL = { tricks: 0, nil: true, blind: false }
const BLIND = { tricks: 0, nil: true, blind: true }

test('defaults: nil and blind nil on, one card passed', () => {
  const o = normalize({})
  assert.deepEqual([o.mode, o.nil, o.blindNil, o.pass], ['acehigh', true, true, 1])
})

test('suicide always has nil and never blind nil', () => {
  const o = normalize({ mode: 'suicide', nil: false, blindNil: true, pass: 0 })
  assert.deepEqual([o.nil, o.blindNil, o.pass], [true, false, 0])
})

test('suicide: exactly one nil per team', () => {
  const o = normalize({ mode: 'suicide' })
  assert.deepEqual(allowedBids(o, [null, null, null, null], 0), { nil: true, numbers: true })
  assert.deepEqual(allowedBids(o, [n(4), null, null, null], 2), { nil: true, numbers: false })
  assert.deepEqual(allowedBids(o, [NIL, null, null, null], 2), { nil: false, numbers: true })
  assert.deepEqual(allowedBids(o, [NIL, null, null, null], 1), { nil: true, numbers: true }, 'the other team is free')
})

test('ace high: nil can be switched off', () => {
  assert.deepEqual(allowedBids(normalize({ nil: false }), [null, null, null, null], 0), { nil: false, numbers: true })
})

test('only teams with a nil exchange cards, and none if the number is 0', () => {
  assert.deepEqual(passingTeams(normalize({}), [n(3), NIL, n(2), n(4)]), [1])
  assert.deepEqual(passingTeams(normalize({ pass: 0 }), [n(3), NIL, n(2), n(4)]), [])
})

test('spades must be broken before they are led, unless the option allows it', () => {
  const c = (suit, rank) => ({ suit, rank })
  const hand = [c('spades', 14), c('hearts', 3)]
  const strict = normalize({}), free = normalize({ leadSpades: true })
  assert.equal(strict.leadSpades, false)
  const lead = (o, played, h = hand) => legalCards(h, [], o, played).length
  assert.equal(lead(strict, [c('clubs', 5)]), 1, 'not broken: only the heart')
  assert.equal(lead(strict, [c('clubs', 5), c('spades', 2)]), 2, 'broken')
  assert.equal(lead(free, []), 2, 'option')
  assert.equal(lead(strict, [], [c('spades', 14), c('spades', 3)]), 2, 'only spades left')
  assert.equal(legalCards(hand, [c('clubs', 5)], strict, []).length, 2, 'trumping is always allowed')
})

test('the first trick is led with a diamond, if there is one', () => {
  const c = (suit, rank) => ({ suit, rank })
  const hand = [c('diamonds', 4), c('hearts', 3), c('spades', 9)]
  const o = normalize({})
  assert.equal(o.diamondsFirst, true)
  assert.deepEqual(legalCards(hand, [], o, []), [hand[0]])
  assert.deepEqual(legalCards(hand.slice(1), [], o, []), [hand[1]], 'no diamond: another suit, but not a spade')
  assert.equal(legalCards(hand, [], o, [c('clubs', 2)]).length, 2, 'only the first trick')
  assert.equal(legalCards(hand, [], normalize({ diamondsFirst: false }), []).length, 2)
  assert.deepEqual(legalCards(hand, [], normalize({ leadSpades: true }), []), [hand[0]])
})

test('three players: everyone alone, 17 cards, no suicide', () => {
  const o = normalize({ players: 3, mode: 'suicide' })
  assert.deepEqual([o.mode, handSize(3), partner(1, 3), sides(3).length], ['acehigh', 17, null, 3])
  assert.deepEqual(passingTeams(o, [NIL, n(4), n(5)]), [])
  const score = scoreRound([n(5), NIL, n(6)], [6, 0, 11], [0, 0, 9])
  assert.deepEqual(score.map(s => s.points), [51, 100, 65 - 100])
  assert.equal(winner(o, [500, 500, 80], 9), null)
  assert.equal(winner(o, [80, 90, 510], 9), 2)
})

test('Boston wins the game', () => {
  const o = normalize({})
  const four = scoreRound([n(6), n(1), n(4), n(1)], [8, 0, 5, 0], [0, 0])
  assert.equal(winner(o, [60, 400], 2, four), 0)
  const three = scoreRound([n(2), n(9), n(2)], [0, 17, 0], [0, 0, 0])
  assert.equal(winner(o, [0, 10, 0], 1, three), 1)
})

test('reneging: what counts, what can be seen, what it costs', () => {
  const c = (suit, rank, seat) => ({ suit, rank, seat })
  const hand = [c('hearts', 9, 1), c('spades', 2, 1)]
  assert.equal(isRenege(hand, [c('hearts', 5, 0)], hand[1]), true)
  assert.equal(isRenege(hand, [c('hearts', 5, 0)], hand[0]), false)
  assert.equal(isRenege(hand, [c('clubs', 5, 0)], hand[1]), false)
  const first = [c('hearts', 5, 0), hand[1]]
  assert.equal(reneged([first], 1), false, 'nothing to see yet')
  assert.equal(reneged([first], 1, [hand[0]]), true)
  assert.equal(reneged([first, [c('hearts', 3, 0), hand[0]]], 1), true, 'the heart shows up')
  assert.equal(reneged([first, [c('hearts', 3, 0), hand[0]]], 0), false)
  assert.deepEqual(scoreCaught([n(3), n(4), NIL, n(2)], 3, [4, 5]).map(s => [s.points, s.bags]), [[130, 4], [-60, 5]])
  assert.deepEqual(scoreCaught([n(3), n(4), n(5)], 0, [0, 0, 0]).map(s => s.points), [-30, 40, 50])
})

test('a bid of 10 or more counts twice, up and down', () => {
  const o = normalize({})
  assert.equal(o.double, true)
  const points = (options, taken) => scoreRound([n(6), n(1), n(4), n(1)], taken, [0, 0], options).map(s => s.points)
  assert.deepEqual(points(o, [6, 1, 5, 1]), [201, 20])
  assert.deepEqual(points(o, [6, 2, 3, 2]), [-200, 22])
  assert.deepEqual(points(normalize({ double: false }), [6, 1, 5, 1]), [101, 20])
  assert.deepEqual(scoreCaught([n(6), NIL, n(4), n(3)], 0, [0, 0], o).map(s => s.points), [-200, 130])
  assert.deepEqual(scoreCaught([n(3), NIL, n(4), n(3)], 1, [0, 0], o).map(s => s.points), [70, -130], 'a nil is lost too')
})

test('scoring', () => {
  const [a, b] = scoreRound([n(3), n(4), n(2), n(3)], [4, 3, 3, 3], [0, 0])
  assert.deepEqual([a.points, a.bags, b.points, b.made], [52, 2, -70, false])
  const [c] = scoreRound([NIL, n(4), n(4), n(3)], [0, 4, 5, 4], [0, 0])
  assert.equal(c.points, 100 + 41)
  const [d] = scoreRound([BLIND, n(4), n(4), n(3)], [1, 4, 3, 5], [0, 0])
  assert.equal(d.points, -200 + 40, 'the trick of the failed nil helps the partner')
  const [e] = scoreRound([n(3), n(4), n(2), n(3)], [4, 3, 3, 3], [9, 0])
  assert.deepEqual([e.points, e.bags], [52 - 100, 1])
})

test('any whole number of points can be the target', () => {
  for (const points of [1, 137, 500, 9999]) assert.equal(normalize({ points }).points, points)
  for (const points of [0, -50, 12.5, 10000, '300', NaN, null, Infinity]) assert.equal(normalize({ points }).points, 500)
  assert.equal(winner(normalize({ points: 137 }), [136, 20], 2), null)
  assert.equal(winner(normalize({ points: 137 }), [137, 20], 2), 0)
})

test('end of the game', () => {
  const points = normalize({ points: 500 }), rounds = normalize({ end: 'rounds', rounds: 4 })
  assert.equal(winner(points, [499, 120], 9), null)
  assert.equal(winner(points, [510, 520], 9), 1)
  assert.equal(winner(points, [510, 510], 9), null)
  assert.equal(winner(rounds, [80, 40], 3), null)
  assert.equal(winner(rounds, [80, 40], 4), 0)
})

for (const players of [4, 3]) {
  test(`${players} computer players finish 400 rounds by the rules`, () => {
    let seed = 1
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const size = handSize(players)
    const count = { nils: 0, nilsMade: 0, contracts: 0, made: 0, tempted: 0 }
    for (let g = 0; g < 400; g++) {
      const suicide = players === 4 && g % 2 === 1
      const o = normalize({ players, mode: suicide ? 'suicide' : 'acehigh', pass: g % 4, leadSpades: g % 3 === 0, diamondsFirst: g % 5 !== 0 })
      const deck = ['clubs', 'diamonds', 'hearts', 'spades'].flatMap(suit => Array.from({ length: 13 }, (_, i) => ({ suit, rank: i + 2 }))).filter(c => inPlay(c, players))
      for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]] }
      const hands = Array.from({ length: players }, (_, s) => deck.slice(s * size, s * size + size))
      const bids = hands.map(() => null)
      for (let i = 0; i < players; i++) {
        const seat = (g + i) % players, may = allowedBids(o, bids, seat)
        const bid = chooseBid(hands[seat], o, bids, seat)
        assert.ok(bid.nil ? may.nil : may.numbers && bid.tricks > 0)
        bids[seat] = bid
      }
      if (suicide) for (const t of [0, 1]) assert.equal(+bids[t].nil + +bids[t + 2].nil, 1)
      for (const t of passingTeams(o, bids)) {
        const [x, y] = [t, t + 2].map(s => choosePass(hands[s], o.pass, bids[s].nil))
        hands[t] = hands[t].filter(c => !x.includes(c)).concat(y)
        hands[t + 2] = hands[t + 2].filter(c => !y.includes(c)).concat(x)
      }
      hands.forEach((h, seat) => { assert.equal(h.length, size); h.forEach(c => { c.seat = seat }) })
      const taken = hands.map(() => 0)
      let lead = g % players
      const tricks = []
      for (let r = 0; r < size; r++) {
        const trick = []
        for (let i = 0; i < players; i++) {
          const seat = (lead + i) % players
          const played = [...tricks.flat(), ...trick]
          const state = { hand: hands[seat], trick, options: o, played, bids, taken, seat }
          const card = chooseCard(state)
          assert.ok(legalCards(hands[seat], trick, o, played).includes(card))
          assert.ok(!isRenege(hands[seat], trick, card))
          const wrong = temptation(state)
          if (wrong) { count.tempted++; assert.ok(isRenege(hands[seat], trick, wrong)) }
          hands[seat].splice(hands[seat].indexOf(card), 1)
          trick.push(card)
        }
        tricks.push(trick)
        lead = winningCard(trick).seat
        taken[lead]++
      }
      assert.equal(taken.reduce((a, b) => a + b), size)
      for (let s = 0; s < players; s++) assert.equal(reneged(tricks, s), false)
      bids.forEach((b, s) => { if (b.nil) { count.nils++; count.nilsMade += !taken[s] } })
      scoreRound(bids, taken, sides(players).map(() => 0)).forEach(t => { count.contracts++; count.made += t.made })
    }
    console.log(players, JSON.stringify(count))
  })
}
