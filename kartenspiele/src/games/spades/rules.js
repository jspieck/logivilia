// The rules of Spades. Pure functions: no screen, no randomness, so a server
// can use the same file later.
//
// Seats run clockwise from 0. With four players, partners sit opposite (seat
// and seat + 2); with three, everyone plays alone. The number of players is
// the length of the bids. A "side" is a team or a single player.
// A bid is { tricks, nil: boolean, blind: boolean } or null.
import { handSize, oneOf, pointTarget } from '../shared/tricks.js'
export { handSize, isRenege, reneged } from '../shared/tricks.js'

export const MODES = {
  acehigh: { name: 'Ace High', text: 'Das normale Spades. Jeder sagt an, was er sich zutraut.' },
  suicide: { name: 'Suicide', text: 'In jedem Team muss genau einer Nil ansagen.' }
}

export const DEFAULTS = {
  players: 4,
  mode: 'acehigh',
  nil: true,
  nilPoints: 100, // a blind nil counts twice as much
  failedNil: 'both', // what the tricks of a failed nil are good for, see FAILED_NIL
  pass: 1, // cards partners exchange when one of them bid nil
  blindNil: true,
  blindBehind: false, // true: blind nil only for a side that is BLIND_GAP points behind
  lowClub: true, // whoever holds the lowest club leads it to the first trick
  noSpadesFirst: true, // no spades on the first trick, unless one holds nothing else
  leadSpades: 'broken', // when spades may be led, see LEAD_CHOICES
  bags: 10, // so many overtricks cost ten points each; 0: they never do
  failedBid: 'all', // a missed bid costs 10 for each trick bid, or for each one 'short'
  boston: true, // taking every trick of a round wins the game
  mercy: 'none', // an early end, see MERCY_CHOICES
  double: true, // a side that bids 10 or more plays for twice the points
  exact: false, // a bonus for taking exactly what was bid
  minBid: 0, // the least a team has to bid together; 0: no limit
  reneging: false, // any card can be played, and breaking the rules can be called out
  end: 'points', // or 'rounds'
  points: 500,
  rounds: 8
}
export const PLAYER_CHOICES = [4, 3]
export const PASS_CHOICES = [0, 1, 2, 3, 4]
export const NIL_CHOICES = [50, 100]
/** Do the tricks of a failed nil help the partner's bid, and can they become bags? */
export const FAILED_NIL = {
  both: { help: true, bags: true },
  bags: { help: false, bags: true },
  help: { help: true, bags: false },
  none: { help: false, bags: false }
}
export const LEAD_CHOICES = ['broken', 'second', 'anytime'] // second: from the second trick on
export const BAG_CHOICES = [10, 7, 5, 3, 0]
export const FAILED_BID_CHOICES = ['all', 'short']
export const MERCY_CHOICES = ['none', 'lead550', 'minus200', 'minus500']
export const MIN_BID_CHOICES = [0, 4, 5]
export const POINT_CHOICES = [200, 300, 500] // suggestions, any other number works too
export const ROUND_CHOICES = [4, 8, 12]

export const SCORE = { trick: 10, bag: 1, bagPenalty: 10, doubleFrom: 10, exact: 20 }
export const BLIND_GAP = 100

export const partner = (seat, players) => (players === 4 ? (seat + 2) % 4 : null)
export const sides = players => (players === 4 ? [[0, 2], [1, 3]] : [[0], [1], [2]])
export const sideOf = (seat, players) => (players === 4 ? seat % 2 : seat)
/** Three players get 17 cards each, so one stays out: the lowest club. */
export const inPlay = (card, players) => players === 4 || card.suit !== 'clubs' || card.rank !== 2

/** Fills gaps and drops combinations that do not exist. */
export function normalize (options) {
  const o = Object.fromEntries(Object.entries(DEFAULTS).map(([key, value]) => [key, options?.[key] ?? value]))
  if (!Object.hasOwn(MODES, o.mode)) o.mode = DEFAULTS.mode
  if (o.leadSpades === true) o.leadSpades = 'anytime' // saved by an earlier version
  for (const [key, choices] of Object.entries({
    players: PLAYER_CHOICES,
    pass: PASS_CHOICES,
    nilPoints: NIL_CHOICES,
    failedNil: Object.keys(FAILED_NIL),
    leadSpades: LEAD_CHOICES,
    bags: BAG_CHOICES,
    failedBid: FAILED_BID_CHOICES,
    mercy: MERCY_CHOICES,
    minBid: MIN_BID_CHOICES,
    rounds: ROUND_CHOICES
  })) o[key] = oneOf(o[key], choices, DEFAULTS[key])
  for (const [key, value] of Object.entries(DEFAULTS)) if (typeof value === 'boolean') o[key] = Boolean(o[key])
  if (o.players === 3) { o.mode = 'acehigh'; o.minBid = 0 } // both need a partner
  if (o.mode === 'suicide') { o.nil = true; o.blindNil = false; o.minBid = 0 }
  if (!o.nil) o.blindNil = false
  o.points = pointTarget(o.points, DEFAULTS.points)
  if (o.end !== 'rounds') o.end = 'points'
  return o
}

/** What a seat may bid now: { nil, numbers, min }; min is the lowest number. */
export function allowedBids (options, bids, seat) {
  const mate = bids[partner(seat, bids.length)]
  const min = mate && !mate.nil ? Math.max(1, options.minBid - mate.tricks) : 1
  if (options.mode === 'suicide' && mate) return { nil: !mate.nil, numbers: mate.nil, min }
  return { nil: options.nil, numbers: true, min }
}

/** Seats that are asked about a blind nil. */
export const blindSeats = (options, totals) => {
  if (!options.blindNil) return []
  const seats = Array.from({ length: options.players }, (_, s) => s)
  return options.blindBehind ? seats.filter(s => Math.max(...totals) - totals[sideOf(s, options.players)] >= BLIND_GAP) : seats
}

/** Teams that exchange cards: those with a nil bid. */
export const passingTeams = (options, bids) =>
  options.pass && bids.length === 4 ? [0, 1].filter(t => bids[t].nil || bids[t + 2].nil) : []

/** May spades be led? `played` are all cards played in this round so far. */
export const spadesOpen = (options, played) =>
  options.leadSpades === 'anytime' || (options.leadSpades === 'second' ? played.length > 0 : played.some(c => c.suit === 'spades'))

/** The card that opens a round, if that option is on. */
export const isLowClub = (card, players) => card.suit === 'clubs' && card.rank === (players === 3 ? 3 : 2)

/** Cards the rules allow a seat; `played` are all cards of the round so far. Nobody is ever left without one. */
export function legalCards (hand, trick, options, played) {
  const only = test => { const some = hand.filter(test); return some.length ? some : null }
  const plain = () => only(c => c.suit !== 'spades')
  const first = played.length <= trick.length // the first trick, whether or not `played` includes it
  const closed = first && options.noSpadesFirst
  if (trick.length) return only(c => c.suit === trick[0].suit) || (closed && plain()) || [...hand]
  return (first && options.lowClub && only(c => isLowClub(c, options.players))) ||
    ((closed || !spadesOpen(options, played)) && plain()) || [...hand]
}

/**
 * Did this seat break a rule in this round? Not following suit, leading
 * spades too early, a wrong card on the first trick. `tricks` are lists of
 * played cards with their seat. Pass the hand too to know for sure; without
 * it, this is what an attentive player at the table can see.
 */
export function offended (options, tricks, seat, hand = []) {
  const later = [...hand]
  for (let k = tricks.length - 1; k >= 0; k--) {
    const at = tricks[k].findIndex(c => c.seat === seat)
    if (at < 0) continue
    const card = tricks[k][at]
    later.push(card)
    // Everyone knows who holds the card that opens the round.
    if (!k && !at && options.lowClub && !isLowClub(card, options.players)) return true
    if (!legalCards(later, tricks[k].slice(0, at), options, tricks.slice(0, k).flat()).includes(card)) return true
  }
  return false
}

/** Does card a win against b when `led` was led? */
export function beats (a, b, led) {
  const value = c => c.rank + (c.suit === 'spades' ? 100 : c.suit === led ? 50 : 0)
  return value(a) > value(b)
}

export const winningCard = trick => trick.reduce((best, c) => (beats(c, best, trick[0].suit) ? c : best))

const contractWorth = (bid, options, tricks = bid) => tricks * SCORE.trick * (options.double && bid >= SCORE.doubleFrom ? 2 : 1)
export const nilWorth = (bid, options) => options.nilPoints * (bid.blind ? 2 : 1)
const sum = (seats, value) => seats.reduce((n, s) => n + value(s), 0)

/** Points of one round for every side. `bags` are the overtricks each side carries into the round. */
export function scoreRound (bids, taken, bags, options = DEFAULTS) {
  const { help, bags: count } = FAILED_NIL[options.failedNil]
  return sides(bids.length).map((seats, t) => {
    const bid = sum(seats, s => bids[s].tricks)
    const tricks = sum(seats, s => taken[s])
    const spoilt = sum(seats, s => (bids[s].nil ? taken[s] : 0)) // tricks of failed nils
    const own = tricks - spoilt
    const towards = own + (help ? spoilt : 0)
    const made = towards >= bid
    // Without help, all tricks of a failed nil are over; with it, those the bid did not need.
    const over = Math.max(0, own - bid) + (!count ? 0 : help ? Math.max(0, towards - Math.max(bid, own)) : spoilt)
    const contract = made ? contractWorth(bid, options) : -contractWorth(bid, options, options.failedBid === 'short' ? bid - towards : bid)
    const exact = options.exact && bid && tricks === bid ? SCORE.exact : 0
    const nils = seats.filter(s => bids[s].nil).map(seat =>
      ({ seat, made: taken[seat] === 0, points: (taken[seat] === 0 ? 1 : -1) * nilWorth(bids[seat], options) }))
    const all = bags[t] + over
    const full = options.bags ? Math.floor(all / options.bags) * options.bags : 0
    const penalty = full ? -full * SCORE.bagPenalty : 0
    const points = contract + exact + over * SCORE.bag + penalty + nils.reduce((n, x) => n + x.points, 0)
    return { bid, tricks, made, contract, exact, over, nils, penalty, points, bags: all - full, boston: tricks === handSize(bids.length) }
  })
}

/**
 * A round that ends because `seat` was caught breaking the rules: that side loses all it
 * bid, everyone else gets all they bid. Overtricks do not count.
 */
export function scoreCaught (bids, seat, bags, options = DEFAULTS) {
  const guilty = sideOf(seat, bids.length)
  return sides(bids.length).map((seats, t) => {
    const sign = t === guilty ? -1 : 1
    const bid = seats.reduce((n, s) => n + bids[s].tricks, 0)
    const nils = seats.filter(s => bids[s].nil).map(s => ({ seat: s, made: sign > 0, points: sign * nilWorth(bids[s], options) }))
    const contract = bid ? sign * contractWorth(bid, options) : 0
    return { bid, tricks: 0, made: sign > 0, contract, exact: 0, over: 0, nils, penalty: 0, points: contract + nils.reduce((n, x) => n + x.points, 0), bags: bags[t], boston: false }
  })
}

/** Does the mercy rule end the game now? */
export function mercy (options, totals) {
  const [first, second] = [...totals].sort((a, b) => b - a)
  if (options.mercy === 'lead550') return first - second >= 550
  if (options.mercy === 'none') return false
  return Math.min(...totals) <= (options.mercy === 'minus200' ? -200 : -500)
}

/**
 * Winning side, or null while the game goes on. A tie is played on.
 * Taking every trick of a round (Boston) wins the game at once, if that option is on.
 */
export function winner (options, totals, roundsPlayed, score = []) {
  const boston = options.boston ? score.findIndex(s => s.boston) : -1
  if (boston >= 0) return boston
  const top = Math.max(...totals)
  const over = mercy(options, totals) || (options.end === 'rounds' ? roundsPlayed >= options.rounds : top >= options.points)
  return over && totals.filter(n => n === top).length === 1 ? totals.indexOf(top) : null
}
