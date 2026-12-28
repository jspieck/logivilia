// Computer players for Hearts. They only use what a person in their seat
// could know: their hand, the tricks so far and the scores.
import { SUITS, isRenege } from '../shared/tricks.js'
import { SCORE, cardPoints, discards, inPlay, isJack, isQueen, legalCards, pointsOf, scoreRound, winner, winningCard } from './rules.js'

const lowest = cards => cards.reduce((a, b) => (b.rank < a.rank ? b : a))
const highest = cards => cards.reduce((a, b) => (b.rank > a.rank ? b : a))
const most = (cards, value) => cards.reduce((a, b) => (value(b) > value(a) ? b : a))
const bySuit = cards => Object.fromEntries(SUITS.map(s => [s, cards.filter(c => c.suit === s).sort((a, b) => b.rank - a.rank)]))
const DECK = SUITS.flatMap(suit => Array.from({ length: 13 }, (_, i) => ({ suit, rank: i + 2 })))

/** Cards the others still hold. */
function unseenCards (hand, played, players) {
  const seen = new Set([...hand, ...played].map(c => `${c.suit}-${c.rank}`))
  return DECK.filter(c => inPlay(c, players) && !seen.has(`${c.suit}-${c.rank}`))
}

/** Cards of a hand that will probably lose a trick when everything is led from the top. */
function losers (hand, unseen, players) {
  const mine = bySuit(hand), theirs = bySuit(unseen)
  return SUITS.reduce((n, s) => n + mine[s].filter((c, k) =>
    theirs[s].some(x => x.rank > c.rank) && theirs[s].length > k * (players - 1) * 0.6).length, 0)
}

// ---- Passing ---------------------------------------------------------------

export function choosePass (hand, n, options) {
  const { players } = options
  const suits = bySuit(hand)
  // A hand that could take everything keeps its high cards.
  if (losers(hand, unseenCards(hand, [], players), players) <= n) {
    return [...hand].sort((a, b) => a.rank - b.rank || (a.suit === 'hearts') - (b.suit === 'hearts')).slice(0, n)
  }
  const guards = suits.spades.filter(c => c.rank < 12).length // low spades protect the high ones
  const need = players === 4 ? 4 : 5
  const danger = c => {
    if (c.suit === 'spades') {
      if (c.rank < 12) return -20
      return guards >= need ? 0 : isQueen(c) ? 60 : 45
    }
    if (c.suit === 'hearts') return c.rank * 2.4 + (c.rank > 10 ? 6 : 0) - suits.hearts.filter(x => x.rank < 7).length * 2
    if (options.jack && c.suit === 'diamonds' && c.rank > 10) return 5 // may win the jack
    // Short suits are worth getting rid of, low cards are worth keeping.
    return c.rank * 1.9 + Math.max(0, n + 1 - suits[c.suit].length) * 3 - suits[c.suit].filter(x => x.rank < 6).length * 2
  }
  return [...hand].sort((a, b) => danger(b) - danger(a)).slice(0, n)
}

// ---- Playing ---------------------------------------------------------------

/** state: { hand, trick, tricks: [{ cards, winner }], options, seat } */
function look ({ hand, trick, tricks, options, seat }) {
  const { players } = options
  const played = [...tricks.flatMap(t => t.cards), ...trick]
  const unseen = unseenCards(hand, played, players)
  const points = Array.from({ length: players }, (_, s) => pointsOf(tricks.filter(t => t.winner === s).flatMap(t => t.cards)))
  const sum = points.reduce((a, b) => a + b)
  // Someone who alone has points, and many of them, may be after the moon.
  const heap = points.findIndex(p => p && p === sum)
  const queenGone = tricks.some(t => t.cards.some(isQueen))
  const threat = heap >= 0 && heap !== seat && sum >= (queenGone ? 17 : 5) ? heap : null
  const alone = points[seat] === sum
  const shoot = alone && losers(hand, unseen, players) <= (sum > 15 ? 1 : 0) && hand.length > 1
  return { played, unseen, threat, shoot, queenOut: unseen.some(isQueen), left: SCORE.moon - sum }
}

export function chooseCard (state) {
  const { hand, trick, options } = state
  const see = look(state)
  const legal = legalCards(hand, trick, options, see.played)
  if (legal.length === 1) return legal[0]
  if (!trick.length) return lead(legal, state, see)
  return legal[0].suit === trick[0].suit ? follow(legal, state, see) : discard(legal, state, see)
}

function lead (legal, { hand, options }, see) {
  const others = options.players - 1
  const theirs = bySuit(see.unseen)
  if (see.shoot) {
    const sure = legal.filter(c => !theirs[c.suit].some(x => x.rank > c.rank))
    if (sure.length) return most(sure, c => theirs[c.suit].length + (c.suit === 'hearts' ? 0.5 : 0))
  }
  const spades = hand.filter(c => c.suit === 'spades')
  const highSpade = spades.some(c => c.rank > 11)
  /** What leading this card will probably cost. */
  const cost = c => {
    const rest = theirs[c.suit]
    const higher = rest.filter(x => x.rank > c.rank).length, lower = rest.length - higher
    const wins = !higher ? 1 : (lower / rest.length) ** 1.3
    if (isQueen(c)) return higher && rest.length > others * 2 ? 9 : 12
    // Someone who has none of the suit throws points.
    const empty = Math.max(0, 1 - rest.length / (others * 2.6))
    let points = (c.suit === 'hearts' ? others * Math.min(1, rest.length / others) + 0.4 : 0) + empty * (3 + (see.queenOut ? 7 : 0)) * Math.min(1, see.left / 8)
    if (c.suit === 'spades' && see.queenOut) {
      if (c.rank > 12) points += 7
      // Low spades force the queen out, which is good unless one holds the high ones.
      else return highSpade ? 2.5 - spades.length * 0.3 : -0.6 - c.rank * 0.01
    }
    // The jack of diamonds should not be given away.
    if (options.jack && isJack(c)) points += higher ? 8 : -9
    return wins * points - (points < 1 ? c.rank * 0.04 : 0) - (hand.filter(x => x.suit === c.suit).length === 1 ? 0.3 : 0)
  }
  return most(legal, c => -cost(c))
}

function follow (legal, { hand, trick, options }, see) {
  const best = winningCard(trick)
  const over = legal.filter(c => c.rank > best.rank), under = legal.filter(c => c.rank < best.rank)
  const noQueen = over.filter(c => !isQueen(c)) // nobody wants to win a trick with the queen
  const last = trick.length === options.players - 1
  const points = pointsOf(trick)
  const first = see.played.length === trick.length
  if (see.shoot && over.length) return last ? lowest(over) : highest(over)
  // Take a few points now, so that nobody else gets them all.
  const threatToCome = see.threat !== null && !trick.some(c => c.seat === see.threat)
  if (see.threat !== null && noQueen.length && (points || trick[0].suit === 'hearts') && (best.seat === see.threat || threatToCome)) {
    return last ? lowest(noQueen) : highest(noQueen)
  }
  if (options.jack && trick.concat(over).some(isJack) && points < 5 && noQueen.length) {
    if (last) return over.find(isJack) || highest(noQueen)
    const top = highest(noQueen)
    if (trick.some(isJack) && !see.unseen.some(x => x.suit === top.suit && x.rank > top.rank)) return top
  }
  if (under.length) {
    const queen = under.find(isQueen)
    if (queen) return queen
    // Nothing in it and nobody left: a good moment to lose a high card.
    const big = noQueen.filter(c => c.rank > 10)
    if (last && !points && big.length && !under.some(c => c.rank > 9) && hand.some(c => c.rank < 7 && !under.includes(c))) return highest(big)
    if (first && over.length && !(options.firstPoints && !last)) return highest(legal)
    const keep = options.jack ? under.filter(c => !isJack(c)) : under
    return highest(keep.length ? keep : under)
  }
  // Every card is higher so far.
  if (!noQueen.length) return over[0]
  if (last || (first && !options.firstPoints)) return highest(noQueen)
  if (trick[0].suit === 'spades' && see.queenOut) return lowest(noQueen)
  return lowest(noQueen)
}

function discard (legal, { hand, trick, options }, see) {
  const best = winningCard(trick)
  const theirs = bySuit(see.unseen)
  const last = trick.length === options.players - 1
  const spades = hand.filter(c => c.suit === 'spades')
  if (see.shoot) return most(legal, c => -c.rank - (cardPoints(c) ? 50 : 0) - (theirs[c.suit].some(x => x.rank > c.rank) ? 0 : 30))
  const feeds = see.threat !== null && (best.seat === see.threat || (!last && !trick.some(c => c.seat === see.threat)))
  const worth = c => {
    if (see.threat !== null && cardPoints(c)) {
      // Nothing for someone who wants it all; a small heart for anyone else ends that.
      if (feeds) return -100 + c.rank * -1
      if (!isQueen(c)) return 80 - c.rank
    }
    if (isQueen(c)) return 100
    if (options.jack && isJack(c)) return -60
    if (c.suit === 'spades' && c.rank > 12 && see.queenOut) return spades.length < 5 ? 70 + c.rank : 20
    const rest = theirs[c.suit]
    const lower = rest.filter(x => x.rank < c.rank).length
    const risk = rest.length ? lower / rest.length : 0 // nobody can lead this suit to me any more
    return risk * 22 + (c.suit === 'hearts' ? 9 : 0) + c.rank * 0.3 - hand.filter(x => x.suit === c.suit).length * 0.8
  }
  return most(legal, worth)
}

/** All 26 points taken: give them to the others, or take them off one's own total? */
export function chooseMoon (won, options, totals, seat, round) {
  const after = scoreRound(won, options, 'others').map((s, i) => s.points + totals[i])
  const wins = winner(options, after, round)
  return wins === null || wins === seat ? 'others' : 'self'
}

/** A wrong card that would help now, or null: throwing the queen or a high heart although one could follow. */
export function temptation (state) {
  const { hand, trick, options } = state
  if (!trick.length) return null
  const see = look(state)
  if (see.threat !== null || see.shoot) return null
  const same = hand.filter(c => c.suit === trick[0].suit)
  const thrown = discards(hand, trick, options, see.played).filter(c => isRenege(hand, trick, c) && (isQueen(c) || (c.suit === 'hearts' && c.rank > 11)))
  // Only worth it if nobody makes the cheat take the trick.
  return same.length && thrown.length ? thrown.find(isQueen) || highest(thrown) : null
}
