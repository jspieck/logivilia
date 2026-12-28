// node --test src/games/hearts/rules.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULTS, normalize, passOffset, legalCards, winningCard, scoreRound, scoreCaught, shooter, winner, inPlay } from './rules.js'

const NAMES = { J: 11, Q: 12, K: 13, A: 14 }
const SUIT = { c: 'clubs', d: 'diamonds', h: 'hearts', s: 'spades' }
/** cards('s12 hA c2') */
const cards = text => text.split(' ').filter(Boolean).map(t => ({ suit: SUIT[t[0]], rank: NAMES[t.slice(1)] || Number(t.slice(1)) }))
const text = list => list.map(c => c.suit[0] + c.rank).join(' ')
const HEARTS = 'h2 h3 h4 h5 h6 h7 h8 h9 h10 hJ hQ hK hA'
const std = normalize({})
const legal = (hand, trick, options = {}, before = '') =>
  text(legalCards(cards(hand), cards(trick), normalize(options), [...cards(before), ...cards(trick)]))

test('defaults are the standard game, and nonsense falls back to them', () => {
  assert.deepEqual(std, DEFAULTS)
  assert.deepEqual(normalize({ players: 9, pass: 7, moon: 'constructor', points: 0, rounds: '4', end: 'x', hack: 1 }), DEFAULTS)
  assert.deepEqual(normalize(null), DEFAULTS)
})

test('any whole number of points can be the target', () => {
  for (const points of [1, 60, 9999]) assert.equal(normalize({ points }).points, points)
  for (const points of [-5, 7.5, 10000, '75']) assert.equal(normalize({ points }).points, DEFAULTS.points)
})

test('passing: left, right, across, none; three players without across', () => {
  const cycle = (o, n) => Array.from({ length: n }, (_, i) => passOffset(normalize(o), i + 1))
  assert.deepEqual(cycle({}, 5), [1, 3, 2, 0, 1])
  assert.deepEqual(cycle({ hold: false }, 4), [1, 3, 2, 1])
  assert.deepEqual(cycle({ players: 3 }, 4), [1, 2, 0, 1])
  assert.deepEqual(cycle({ players: 3, hold: false }, 3), [1, 2, 1])
  assert.deepEqual(cycle({ pass: 0 }, 4), [0, 0, 0, 0])
})

test('51 cards for three players: the 2 of diamonds stays out', () => {
  const [d2, c2] = cards('d2 c2')
  assert.deepEqual([inPlay(d2, 3), inPlay(d2, 4), inPlay(c2, 3)], [false, true, true])
})

test('the 2 of clubs leads the first trick', () => {
  assert.equal(legal('c2 c9 sA h3', ''), 'c2')
})

test('suit has to be followed', () => {
  assert.equal(legal('c5 c9 sQ h3', 'c2'), 'c5 c9')
  assert.equal(legal('d5 sQ h3', 'c4', {}, 'c2 c5 c6 c7'), 'd5 s12 h3', 'none left: anything')
})

test('no points on the first trick, unless there is nothing else or the option allows it', () => {
  assert.equal(legal('d5 sQ sK h3', 'c2'), 'd5 s13')
  assert.equal(legal('sQ h3 h9', 'c2'), 's12 h3 h9')
  assert.equal(legal('d5 sQ h3', 'c2', { firstPoints: true }), 'd5 s12 h3')
  assert.equal(legal('dJ h3', 'c2', { jack: true }), 'd11', 'the jack is no penalty')
})

test('hearts cannot be led until broken', () => {
  const before = 'c2 c5 c6 c7'
  assert.equal(legal('d5 h3', '', {}, before), 'd5')
  assert.equal(legal('d5 h3', '', {}, before + ' d3 h9'), 'd5 h3')
  assert.equal(legal('h3 h8', '', {}, before), 'h3 h8', 'only hearts left')
  assert.equal(legal('sQ h8', '', {}, before), 's12', 'the queen is another suit')
})

test('the queen of spades breaks hearts only with the option', () => {
  const before = 'c2 c5 c6 c7 d3 sQ'
  assert.equal(legal('d5 h3', '', {}, before), 'd5')
  assert.equal(legal('d5 h3', '', { queenBreaks: true }, before), 'd5 h3')
})

test('the highest card of the suit led wins, there are no trumps', () => {
  assert.equal(text([winningCard(cards('d5 sA d9 hA'))]), 'd9')
  assert.equal(text([winningCard(cards('d5 sA cA hA'))]), 'd5')
})

test('scoring: hearts 1 each, the queen 13', () => {
  const won = [cards('h2 h3 cA'), cards('sQ h5'), cards('sK sA'), cards('h4 h6 h7 h8 h9 h10 hJ hQ hK hA')]
  assert.deepEqual(scoreRound(won, std).map(s => s.points), [2, 14, 0, 10])
  assert.equal(shooter(won), null)
})

test('the jack of diamonds takes 10 off, if it is played for', () => {
  const won = [cards('dJ h2'), cards('sQ'), [], cards('h4')]
  assert.deepEqual(scoreRound(won, std).map(s => s.points), [1, 13, 0, 1])
  assert.deepEqual(scoreRound(won, normalize({ jack: true })).map(s => s.points), [-9, 13, 0, 1])
})

test('shooting the moon, in every way it can count, for four and three', () => {
  const all = cards(`${HEARTS} sQ`)
  assert.deepEqual(scoreRound([[], all, [], []], std).map(s => s.points), [26, 0, 26, 26])
  assert.deepEqual(scoreRound([[], [], all], normalize({ players: 3 })).map(s => s.points), [26, 26, 0])
  assert.deepEqual(scoreRound([[], all, [], []], normalize({ moon: 'self' })).map(s => s.points), [0, -26, 0, 0])
  const choose = normalize({ moon: 'choose' })
  assert.deepEqual(scoreRound([[], all, [], []], choose, 'self').map(s => s.points), [0, -26, 0, 0])
  assert.deepEqual(scoreRound([[], all, [], []], choose, 'others').map(s => s.points), [26, 0, 26, 26])
  const jack = normalize({ jack: true })
  assert.deepEqual(scoreRound([cards('dJ'), all, [], []], jack).map(s => s.points), [16, 0, 26, 26], 'the jack counts on its own')
  assert.deepEqual(scoreRound([[], [...all, ...cards('dJ')], [], []], jack).map(s => s.points), [26, -10, 26, 26])
  assert.equal(shooter([cards(HEARTS), cards('sQ'), [], []]), null, 'all hearts alone are not enough')
})

test('caught with a wrong card: all points of the round', () => {
  assert.deepEqual(scoreCaught(4, 2).map(s => s.points), [0, 0, 26, 0])
  assert.deepEqual(scoreCaught(3, 0).map(s => s.points), [26, 0, 0])
})

test('the lowest score wins once someone reaches the target; ties go on', () => {
  assert.equal(winner(std, [99, 20, 30, 40], 9), null)
  assert.equal(winner(std, [100, 20, 30, 40], 9), 1)
  assert.equal(winner(std, [104, 20, 20, 40], 9), null)
  assert.equal(winner(std, [104, 50, -3], 9), 2)
  const rounds = normalize({ end: 'rounds', rounds: 4 })
  assert.equal(winner(rounds, [130, 20, 30, 40], 3), null)
  assert.equal(winner(rounds, [10, 2, 30, 40], 4), 1)
  assert.equal(winner(rounds, [2, 2, 30, 40], 4), null)
})
