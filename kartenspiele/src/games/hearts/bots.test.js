// node --test src/games/hearts/bots.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { normalize, passOffset, legalCards, scoreRound, shooter, winningCard, inPlay, isStarter, isQueen, cardPoints } from './rules.js'
import { choosePass, chooseCard, chooseMoon, temptation } from './bots.js'
import { SUITS, handSize, isRenege } from '../shared/tricks.js'

const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const NAMES = { J: 11, Q: 12, K: 13, A: 14 }
const SUIT = { c: 'clubs', d: 'diamonds', h: 'hearts', s: 'spades' }
const cards = (text, seat) => text.split(' ').filter(Boolean).map(t => ({ suit: SUIT[t[0]], rank: NAMES[t.slice(1)] || Number(t.slice(1)), seat }))
const key = c => c.suit[0] + c.rank

const smart = { pass: choosePass, card: chooseCard }
/** Ducks when it can and knows nothing else. */
const simple = {
  pass: (hand, n) => [...hand].sort((a, b) => b.rank - a.rank).slice(0, n),
  card: s => {
    const legal = legalCards(s.hand, s.trick, s.options, [...s.tricks.flatMap(t => t.cards), ...s.trick]).sort((a, b) => a.rank - b.rank)
    const best = s.trick.length && winningCard(s.trick)
    const under = best ? legal.filter(c => c.suit !== best.suit || c.rank < best.rank) : []
    return under.at(-1) || legal[0]
  }
}

function playRound (options, round, brains, random) {
  const { players } = options
  const deck = SUITS.flatMap(suit => Array.from({ length: 13 }, (_, i) => ({ suit, rank: i + 2 }))).filter(c => inPlay(c, players))
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]] }
  const hands = Array.from({ length: players }, (_, s) => deck.filter((_, i) => i % players === s))
  const offset = passOffset(options, round)
  if (offset) {
    const gifts = hands.map((h, s) => brains[s].pass(h, options.pass, options))
    gifts.forEach((g, s) => { assert.equal(new Set(g).size, options.pass); hands[s] = hands[s].filter(c => !g.includes(c)) })
    gifts.forEach((g, s) => hands[(s + offset) % players].push(...g))
  }
  hands.forEach((h, seat) => { assert.equal(h.length, handSize(players)); h.forEach(c => { c.seat = seat }) })
  let turn = hands.findIndex(h => h.some(isStarter))
  const tricks = []
  while (hands[0].length || hands[1].length) {
    const trick = []
    for (let i = 0; i < players; i++) {
      const seat = (turn + i) % players
      const state = { hand: hands[seat], trick, tricks, options, seat }
      const card = brains[seat].card(state)
      assert.ok(legalCards(hands[seat], trick, options, [...tricks.flatMap(t => t.cards), ...trick]).includes(card))
      const wrong = temptation(state)
      if (wrong) assert.ok(isRenege(hands[seat], trick, wrong))
      hands[seat].splice(hands[seat].indexOf(card), 1)
      trick.push(card)
    }
    turn = winningCard(trick).seat
    tricks.push({ cards: trick, winner: turn })
  }
  return Array.from({ length: players }, (_, s) => tricks.filter(t => t.winner === s).flatMap(t => t.cards))
}

for (const players of [4, 3]) {
  test(`${players} players: every variant is played by the rules, and better than by simple players`, () => {
    const random = rnd(7)
    const sum = { smart: 0, simple: 0 }
    let moons = 0, among = 0
    const N = 1200
    for (let r = 0; r < N; r++) {
      const options = normalize({ players, pass: r % 5, jack: r % 2 === 0, firstPoints: r % 3 === 0, queenBreaks: r % 4 === 0 })
      // One smart player among simple ones, in every seat.
      const me = r % players
      const brains = Array.from({ length: players }, (_, s) => (s === me ? smart : simple))
      scoreRound(playRound(options, r + 1, brains, random), options).forEach((s, seat) => { sum[seat === me ? 'smart' : 'simple'] += s.points / (seat === me ? 1 : players - 1) })
      const won = playRound(options, r + 1, brains.map(() => smart), random)
      if (shooter(won) !== null) moons++
      among += won.filter(c => c.some(isQueen)).length
    }
    console.log(players, 'points per round:', (sum.smart / N).toFixed(2), 'against', (sum.simple / N).toFixed(2), 'moons:', moons, 'of', N)
    assert.equal(among, N)
    assert.ok(sum.smart < sum.simple * 0.75)
  })
}

const pick = (hand, trick, { tricks = [], ...options } = {}) => {
  let seat = 3 - trick.length
  const on = trick.map(t => cards(t, (seat += 1) % 4)[0])
  return key(chooseCard({ hand: cards(hand, 3), trick: on, tricks: tricks.map(([t, winner]) => ({ cards: t.split(' ').map((c, i) => cards(c, i)[0]), winner })), options: normalize(options), seat: 3 }))
}
const FIRST = ['c2 c5 c6 cK', 3]

test('sensible cards: ducking, throwing and guarding the queen', () => {
  assert.equal(pick('s3 sQ sA d4', ['sK'], { tricks: [FIRST] }), 's12', 'the queen goes under the king')
  assert.equal(pick('sQ h9 d4', ['c9'], { tricks: [FIRST] }), 's12', 'the queen goes when void')
  assert.equal(pick('d3 d8 dK s4', ['d10'], { tricks: [FIRST] }), 'd8', 'ducks as high as possible')
  assert.notEqual(pick('s5 sK sA', ['s7'], { tricks: [FIRST] }), 's14', 'no high spade while the queen is out')
  assert.equal(pick('sK s5 h4 d4', ['c9'], { tricks: [FIRST] }), 's13', 'the king of spades is a danger')
})

test('someone about to shoot the moon is stopped', () => {
  const tricks = [FIRST, ['h2 h3 h4 hK', 1], ['sQ h5 h6 s14', 1].map(x => (typeof x === 'string' ? x.replace('s14', 'sA') : x)), ['h7 c3 c4 c7', 1]]
  // Seat 1 has every point so far and leads a heart: the ace takes it.
  assert.equal(key(chooseCard({
    hand: cards('hA h8 d3', 3), trick: [cards('hJ', 1)[0], cards('h9', 2)[0]], options: normalize({}), seat: 3,
    tricks: tricks.map(([t, winner]) => ({ cards: cards(t), winner }))
  })), 'h14')
  assert.equal(cardPoints(cards(pickFor())[0]), 0, 'and gets no hearts thrown at')
  function pickFor () {
    const c = chooseCard({ hand: cards('h8 d3 h10', 3), trick: [cards('cA', 1)[0]], options: normalize({}), seat: 3, tricks: tricks.map(([t, winner]) => ({ cards: cards(t), winner })) })
    return c.suit[0] + c.rank
  }
})

test('passing gets rid of an unguarded queen, and keeps a guarded one', () => {
  const pass = hand => choosePass(cards(hand), 3, normalize({})).map(key)
  assert.ok(pass('sQ s4 c2 c5 c9 cJ d3 d5 d8 d9 h2 h5 h9').includes('s12'))
  assert.ok(!pass('sQ s4 s5 s7 s9 cJ dK d5 d8 d9 hA h5 h9').includes('s12'))
})

test('a moon goes to the others, unless that hands them the game', () => {
  const won = [cards('h2 h3 h4 h5 h6 h7 h8 h9 h10 hJ hQ hK hA sQ'), [], [], []]
  const o = normalize({ moon: 'choose' })
  assert.equal(chooseMoon(won, o, [40, 10, 30, 50], 0, 3), 'others')
  assert.equal(chooseMoon(won, o, [80, 10, 70, 90], 0, 3), 'self')
})
