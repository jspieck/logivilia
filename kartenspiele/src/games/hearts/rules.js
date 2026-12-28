// The rules of Hearts (pagat.com/reverse/hearts.html). Pure functions: no
// screen, no randomness, so a server can use the same file.
//
// Seats run clockwise from 0, everyone plays alone. Points are bad: the
// lowest total wins.
import { oneOf, pointTarget } from '../shared/tricks.js'

export const DEFAULTS = {
  players: 4,
  pass: 3, // cards everyone passes on; 0: no passing
  hold: true, // the last round of each cycle is played without passing
  firstPoints: false, // true: hearts and the queen may be thrown on the first trick
  queenBreaks: false, // true: the queen of spades opens hearts too
  jack: false, // the jack of diamonds takes 10 points off
  moon: 'others', // who all 26 points count for: 'others' get them, 'self' loses them, 'choose'
  reneging: false, // wrong cards are possible, and can be called out
  end: 'points', // or 'rounds'
  points: 100,
  rounds: 8
}
export const PLAYER_CHOICES = [4, 3]
export const PASS_CHOICES = [0, 1, 2, 3, 4]
export const MOON_CHOICES = ['others', 'self', 'choose']
export const POINT_CHOICES = [50, 75, 100] // suggestions, any other number works too
export const ROUND_CHOICES = [4, 8, 12]

export const SCORE = { heart: 1, queen: 13, moon: 26, jack: -10 }

const is = (suit, rank) => c => c.suit === suit && c.rank === rank
export const isQueen = is('spades', 12)
export const isJack = is('diamonds', 11)
export const isStarter = is('clubs', 2)
export const cardPoints = c => (c.suit === 'hearts' ? SCORE.heart : isQueen(c) ? SCORE.queen : 0)
export const pointsOf = cards => cards.reduce((n, c) => n + cardPoints(c), 0)

/** Three players get 17 cards each, so one stays out: the 2 of diamonds. */
export const inPlay = (card, players) => players === 4 || !is('diamonds', 2)(card)

/** Fills gaps and drops values that do not exist. */
export function normalize (options) {
  const o = Object.fromEntries(Object.entries(DEFAULTS).map(([key, value]) => [key, options?.[key] ?? value]))
  for (const [key, choices] of Object.entries({ players: PLAYER_CHOICES, pass: PASS_CHOICES, moon: MOON_CHOICES, rounds: ROUND_CHOICES })) {
    o[key] = oneOf(o[key], choices, DEFAULTS[key])
  }
  o.points = pointTarget(o.points, DEFAULTS.points)
  for (const key of ['hold', 'firstPoints', 'queenBreaks', 'jack', 'reneging']) o[key] = Boolean(o[key])
  if (o.end !== 'rounds') o.end = 'points'
  return o
}

/**
 * How many seats further on (clockwise) the cards go in this round; 0: nobody
 * passes. Four players: left, right, across, none. Three: left, right, none.
 */
export function passOffset (options, round) {
  if (!options.pass) return 0
  const cycle = options.players === 4 ? [1, 3, 2] : [1, 2]
  if (options.hold) cycle.push(0)
  return cycle[(round - 1) % cycle.length]
}

/** May hearts be led? `played` are all cards of the round so far. */
export const heartsOpen = (options, played) => played.some(c => c.suit === 'hearts' || (options.queenBreaks && isQueen(c)))

/** Cards a seat may play; `played` includes the current trick. Nobody is ever left without one. */
export function legalCards (hand, trick, options, played) {
  const only = test => { const some = hand.filter(test); return some.length ? some : null }
  if (!played.length) return only(isStarter) || [...hand]
  if (!trick.length) return (!heartsOpen(options, played) && only(c => c.suit !== 'hearts')) || [...hand]
  return only(c => c.suit === trick[0].suit) || discards(hand, trick, options, played)
}

/** What may be thrown on a trick without following: no points on the first one, if that can be avoided. */
export function discards (hand, trick, options, played) {
  const clean = !options.firstPoints && played.length === trick.length ? hand.filter(c => !cardPoints(c)) : []
  return clean.length ? clean : [...hand]
}

/** No trumps: the highest card of the suit that was led. */
export const winningCard = trick => trick.reduce((best, c) => (c.suit === trick[0].suit && c.rank > best.rank ? c : best))

/** The seat that took all hearts and the queen, or null. `won`: the cards each seat took. */
export function shooter (won) {
  const seat = won.findIndex(cards => pointsOf(cards) === SCORE.moon)
  return seat < 0 ? null : seat
}

/**
 * Points of one round for every seat. `moon` says how a moon counts if the
 * option leaves that to the player: 'others' or 'self'.
 */
export function scoreRound (won, options, moon = options.moon) {
  const shot = shooter(won)
  return won.map((cards, seat) => {
    const hearts = cards.filter(c => c.suit === 'hearts').length
    const queen = cards.some(isQueen)
    const jack = options.jack && cards.some(isJack) ? SCORE.jack : 0
    const penalty = shot === null ? pointsOf(cards) : moon === 'self' ? (seat === shot ? -SCORE.moon : 0) : seat === shot ? 0 : SCORE.moon
    return { hearts, queen, jack, moon: seat === shot, points: penalty + jack }
  })
}

/** A round that ends because `seat` was caught reneging: all points of the round go there, nobody else gets any. */
export const scoreCaught = (players, seat) => Array.from({ length: players }, (_, s) =>
  ({ hearts: 0, queen: false, jack: 0, moon: false, points: s === seat ? SCORE.moon : 0 }))

/** The winning seat (fewest points), or null while the game goes on. A tie for first place is played on. */
export function winner (options, totals, roundsPlayed) {
  const over = options.end === 'rounds' ? roundsPlayed >= options.rounds : Math.max(...totals) >= options.points
  const best = Math.min(...totals)
  return over && totals.filter(n => n === best).length === 1 ? totals.indexOf(best) : null
}
