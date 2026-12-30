// Simple computer players, so that the table can be tried alone.
import { allowedBids, beats, legalCards, partner, winningCard } from './rules.js'

// With three players each hand is longer and suits run out sooner.
const THREE = { factor: 1.25, add: 1.1, nil: 0.25 }
const SUITS = ['clubs', 'diamonds', 'hearts', 'spades']
const low = cards => cards.reduce((a, b) => (b.rank < a.rank ? b : a))
const high = cards => cards.reduce((a, b) => (b.rank > a.rank ? b : a))
const bySuit = hand => Object.fromEntries(SUITS.map(s => [s, hand.filter(c => c.suit === s).sort((a, b) => a.rank - b.rank)]))

/** Tricks this hand will probably take. */
export function estimate (hand) {
  const suits = bySuit(hand)
  const trumps = suits.spades.length
  let n = Math.max(0, trumps - 3) * 0.8
  for (const c of suits.spades) n += c.rank === 14 ? 1 : c.rank === 13 && trumps > 1 ? 0.9 : c.rank === 12 && trumps > 2 ? 0.6 : 0
  for (const s of ['clubs', 'diamonds', 'hearts']) {
    const cards = suits[s]
    for (const c of cards) n += c.rank === 14 ? 0.95 : c.rank === 13 && cards.length > 1 ? 0.6 : c.rank === 12 && cards.length > 2 ? 0.25 : 0
    if (cards.length < 2 && trumps > 1) n += 0.4
  }
  return n
}

/** How likely a nil goes wrong: below 1 is worth a try. */
export function nilRisk (hand) {
  const suits = bySuit(hand)
  let risk = 0
  for (const c of suits.spades) risk += c.rank === 14 ? 9 : c.rank === 13 ? 1.6 : c.rank === 12 ? 0.8 : c.rank === 11 ? 0.4 : 0.08
  risk += Math.max(0, suits.spades.length - 3) * 0.6
  for (const s of ['clubs', 'diamonds', 'hearts']) {
    // The k-th lowest card should stay below what others can still play.
    suits[s].slice(0, 3).forEach((c, k) => { risk += Math.max(0, c.rank - (6 + k * 3)) * 0.13 })
  }
  return risk
}

export function chooseBid (hand, options, bids, seat) {
  const may = allowedBids(options, bids, seat)
  const tricks = Math.min(hand.length, Math.max(may.min, Math.floor(estimate(hand) * (bids.length === 4 ? 1.2 : THREE.factor) + (bids.length === 4 ? 0.9 : THREE.add))))
  const suicide = options.mode === 'suicide'
  const nil = may.nil && (!may.numbers || nilRisk(hand) < (suicide ? 1.5 : bids.length === 4 ? 0.8 : THREE.nil))
  return nil ? { tricks: 0, nil: true, blind: false } : { tricks, nil: false, blind: false }
}

function tricksNeeded (bids, taken, seat) {
  const mate = partner(seat, bids.length)
  return bids[seat].tricks - taken[seat] + (mate === null ? 0 : bids[mate].tricks - taken[mate])
}

/**
 * A wrong card that would help this player now, or null: trumping although
 * they could follow, or getting rid of a card that would spoil a nil.
 */
export function temptation ({ hand, trick, bids, taken, seat }) {
  if (!trick.length) return null
  const led = trick[0].suit
  const same = hand.filter(c => c.suit === led)
  const others = hand.filter(c => c.suit !== led)
  if (!same.length || !others.length) return null
  const best = winningCard(trick)
  const mustWin = same.every(c => beats(c, best, led))
  if (bids[seat].nil && taken[seat] === 0) {
    const plain = others.filter(c => c.suit !== 'spades')
    return mustWin && plain.length ? high(plain) : null
  }
  if (tricksNeeded(bids, taken, seat) <= 0 || best.seat === partner(seat, bids.length)) return null
  if (same.some(c => beats(c, best, led))) return null
  const trumps = others.filter(c => c.suit === 'spades' && beats(c, best, led))
  return trumps.length ? low(trumps) : null
}

export function choosePass (hand, n, isNil) {
  const danger = c => c.rank + (c.suit === 'spades' ? (c.rank > 10 ? 30 : 3) : 0) - hand.filter(x => x.suit === c.suit).length * 0.4
  const useless = c => -c.rank - (c.suit === 'spades' ? 20 : 0)
  const rate = isNil ? danger : useless
  return [...hand].sort((a, b) => rate(b) - rate(a)).slice(0, n)
}

export function chooseCard ({ hand, trick, options, played, bids, taken, seat }) {
  const legal = legalCards(hand, trick, options, played)
  const mate = partner(seat, bids.length)
  const plain = legal.filter(c => c.suit !== 'spades')
  const ducking = bids[seat].nil && taken[seat] === 0
  const need = tricksNeeded(bids, taken, seat)

  if (!trick.length) {
    const from = plain.length ? plain : legal
    if (ducking || need <= 0) return low(from)
    const sure = legal.filter(c => c.rank === 14)
    return sure[0] || low(from)
  }
  const led = trick[0].suit
  const best = winningCard(trick)
  const winners = legal.filter(c => beats(c, best, led))
  const losers = legal.filter(c => !winners.includes(c))
  if (ducking) return losers.length ? high(losers) : low(winners)

  const mateDucks = mate !== null && bids[mate].nil && taken[mate] === 0
  if (best.seat === mate && !mateDucks) return low(losers.length ? losers : legal)
  const mateInDanger = mateDucks && best.seat === mate
  if (winners.length && (need > 0 || mateInDanger)) {
    // Last to play: as cheap as possible. Otherwise with a card that holds.
    if (trick.length === bids.length - 1) return cheapest(winners)
    const strong = winners.filter(c => c.rank >= 13 || c.suit === 'spades')
    if (strong.length) return cheapest(strong)
  }
  return losers.length ? (need > 0 ? cheapest(losers) : high(losers)) : low(winners)
}

const cheapest = cards => {
  const plain = cards.filter(c => c.suit !== 'spades')
  return low(plain.length ? plain : cards)
}
