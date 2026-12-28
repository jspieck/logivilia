// The rules of Spades. Pure functions: no screen, no randomness, so a server
// can use the same file later.
//
// Seats run clockwise from 0. With four players, partners sit opposite (seat
// and seat + 2); with three, everyone plays alone. The number of players is
// the length of the bids. A "side" is a team or a single player.
// A bid is { tricks, nil: boolean, blind: boolean } or null.
import { handSize, pointTarget } from '../shared/tricks.js'
export { handSize, isRenege, reneged } from '../shared/tricks.js'

export const MODES = {
  acehigh: { name: 'Ace High', text: 'Das normale Spades. Jeder sagt an, was er sich zutraut.' },
  suicide: { name: 'Suicide', text: 'In jedem Team muss genau einer Nil ansagen.' }
}

export const DEFAULTS = {
  players: 4,
  mode: 'acehigh',
  nil: true,
  blindNil: true,
  diamondsFirst: true, // the first trick of a round is led with a diamond
  reneging: false, // wrong cards are possible, and can be called out
  double: true, // a side that bids 10 or more plays for twice the points
  leadSpades: false, // true: spades may be led before one was played on another suit
  pass: 1, // cards partners exchange when one of them bid nil
  end: 'points', // or 'rounds'
  points: 500,
  rounds: 8
}
export const PLAYER_CHOICES = [4, 3]
export const PASS_CHOICES = [0, 1, 2, 3]
export const POINT_CHOICES = [200, 300, 500] // suggestions, any other number works too
export const ROUND_CHOICES = [4, 8, 12]

export const SCORE = { trick: 10, bag: 1, nil: 100, blindNil: 200, bagLimit: 10, bagPenalty: 100, doubleFrom: 10 }

export const partner = (seat, players) => (players === 4 ? (seat + 2) % 4 : null)
export const sides = players => (players === 4 ? [[0, 2], [1, 3]] : [[0], [1], [2]])
export const sideOf = (seat, players) => (players === 4 ? seat % 2 : seat)
/** Three players get 17 cards each, so one stays out: the lowest club. */
export const inPlay = (card, players) => players === 4 || card.suit !== 'clubs' || card.rank !== 2

/** Fills gaps and drops combinations that do not exist. */
export function normalize (options) {
  const o = Object.fromEntries(Object.entries(DEFAULTS).map(([key, value]) => [key, options?.[key] ?? value]))
  if (!Object.hasOwn(MODES, o.mode)) o.mode = DEFAULTS.mode
  if (!PLAYER_CHOICES.includes(o.players)) o.players = DEFAULTS.players
  if (o.players === 3) o.mode = 'acehigh' // suicide needs a partner
  if (o.mode === 'suicide') { o.nil = true; o.blindNil = false }
  if (!o.nil) o.blindNil = false
  for (const [key, list] of [['pass', PASS_CHOICES], ['rounds', ROUND_CHOICES]]) {
    if (!list.includes(o[key])) o[key] = DEFAULTS[key]
  }
  for (const key of ['nil', 'blindNil', 'diamondsFirst', 'reneging', 'double', 'leadSpades']) o[key] = Boolean(o[key])
  o.points = pointTarget(o.points, DEFAULTS.points)
  if (o.end !== 'rounds') o.end = 'points'
  return o
}

/** What a seat may bid now: { nil, numbers }. */
export function allowedBids (options, bids, seat) {
  const mate = bids[partner(seat, bids.length)]
  if (options.mode === 'suicide' && mate) return { nil: !mate.nil, numbers: mate.nil }
  return { nil: options.nil, numbers: true }
}

/** Teams that exchange cards: those with a nil bid. */
export const passingTeams = (options, bids) =>
  options.pass && bids.length === 4 ? [0, 1].filter(t => bids[t].nil || bids[t + 2].nil) : []

/** May spades be led? `played` are all cards played in this round so far. */
export const spadesOpen = (options, played) => options.leadSpades || played.some(c => c.suit === 'spades')

/** Cards a seat may play; `played` are all cards of the round so far. Nobody is ever left without one. */
export function legalCards (hand, trick, options, played) {
  const only = test => { const some = hand.filter(test); return some.length ? some : null }
  if (trick.length) return only(c => c.suit === trick[0].suit) || [...hand]
  return (options.diamondsFirst && !played.length && only(c => c.suit === 'diamonds')) ||
    (!spadesOpen(options, played) && only(c => c.suit !== 'spades')) || [...hand]
}

/** Does card a win against b when `led` was led? */
export function beats (a, b, led) {
  const value = c => c.rank + (c.suit === 'spades' ? 100 : c.suit === led ? 50 : 0)
  return value(a) > value(b)
}

export const winningCard = trick => trick.reduce((best, c) => (beats(c, best, trick[0].suit) ? c : best))

const contractWorth = (bid, options) => bid * SCORE.trick * (options.double && bid >= SCORE.doubleFrom ? 2 : 1)
const nilWorth = bid => (bid.blind ? SCORE.blindNil : SCORE.nil)

/**
 * Points of one round for every side. `bags` are the overtricks each side
 * carries into the round. Tricks of a failed nil count for the partner's bid.
 */
export function scoreRound (bids, taken, bags, options = {}) {
  return sides(bids.length).map((seats, t) => {
    const bid = seats.reduce((n, s) => n + bids[s].tricks, 0)
    const tricks = seats.reduce((n, s) => n + taken[s], 0)
    const made = tricks >= bid
    const over = made ? tricks - bid : 0
    const contract = bid ? (made ? 1 : -1) * contractWorth(bid, options) : 0
    const nils = seats.filter(s => bids[s].nil).map(seat =>
      ({ seat, made: taken[seat] === 0, points: (taken[seat] === 0 ? 1 : -1) * nilWorth(bids[seat]) }))
    const all = bags[t] + over
    const penalty = Math.floor(all / SCORE.bagLimit) * -SCORE.bagPenalty
    const points = contract + over * SCORE.bag + penalty + nils.reduce((n, x) => n + x.points, 0)
    return { bid, tricks, made, contract, over, nils, penalty, points, bags: all % SCORE.bagLimit, boston: tricks === handSize(bids.length) }
  })
}

/**
 * A round that ends because `seat` was caught reneging: that side loses all it
 * bid, everyone else gets all they bid. Overtricks do not count.
 */
export function scoreCaught (bids, seat, bags, options = {}) {
  const guilty = sideOf(seat, bids.length)
  return sides(bids.length).map((seats, t) => {
    const sign = t === guilty ? -1 : 1
    const bid = seats.reduce((n, s) => n + bids[s].tricks, 0)
    const nils = seats.filter(s => bids[s].nil).map(s => ({ seat: s, made: sign > 0, points: sign * nilWorth(bids[s]) }))
    const contract = bid ? sign * contractWorth(bid, options) : 0
    return { bid, tricks: 0, made: sign > 0, contract, over: 0, nils, penalty: 0, points: contract + nils.reduce((n, x) => n + x.points, 0), bags: bags[t], boston: false }
  })
}

/**
 * Winning side, or null while the game goes on. A tie is played on.
 * Taking every trick of a round (Boston) wins the game at once.
 */
export function winner (options, totals, roundsPlayed, score = []) {
  const boston = score.findIndex(s => s.boston)
  if (boston >= 0) return boston
  const top = Math.max(...totals)
  const over = options.end === 'rounds' ? roundsPlayed >= options.rounds : top >= options.points
  return over && totals.filter(n => n === top).length === 1 ? totals.indexOf(top) : null
}
