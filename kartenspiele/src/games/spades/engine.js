// A running game of Spades: who holds what, whose turn it is, what is allowed.
// The general course of a round is in ../shared/engine.js.
import { TrickGame, createView, refuse, CHEAT } from '../shared/engine.js'
import {
  normalize, handSize, inPlay, partner, sides, sideOf, allowedBids, blindSeats, passingTeams, legalCards,
  isLowClub, isRenege, offended, winningCard, scoreRound, scoreCaught, winner
} from './rules.js'
import { chooseBid, choosePass, chooseCard, temptation } from './bots.js'

export { ActionError, fromView } from '../shared/engine.js'

/** The event as `seat` may see it, with the table turned so that this is seat 0. */
export const view = createView({ perSeat: ['bids'], perSide: ['bags'], sideOf, sideCount: n => sides(n).length })

export class Game extends TrickGame {
  constructor ({ options, ...rest }) {
    super({ options: normalize(options), ...rest })
    this.totals = sides(this.n).map(() => 0)
    this.bags = [...this.totals]
  }

  get view () { return view }
  get actions () { return { ...super.actions, blind: 'blind', bid: 'bid', pass: 'pass' } }
  get extras () { return { bids: this.bids, bags: this.bags } }

  clear () {
    super.clear()
    this.bids = this.each(() => null)
  }

  inPlay (card) { return inPlay(card, this.n) }
  winningCard (trick) { return winningCard(trick) }
  firstLeader () {
    return this.options.lowClub ? this.hands.findIndex(hand => hand.some(c => isLowClub(c, this.n))) : (this.dealer + 1) % this.n
  }

  /** In Suicide the last trick can always be looked at. */
  get showsLast () { return super.showsLast || this.options.mode === 'suicide' }
  offended (tricks, seat, hand) { return offended(this.options, tricks, seat, hand) }
  opponents (seat) { return this.each(s => s).filter(s => sideOf(s, this.n) !== sideOf(seat, this.n)) }

  legalCards (seat) {
    const hand = this.hands[seat]
    // With reneging, sticking to the rules is up to the player.
    return this.options.reneging ? hand : legalCards(hand, this.trick, this.options, this.played)
  }

  // ---- The course of a round -----------------------------------------------

  afterDeal () {
    this.rounds.at(-1).bids = null
    // Nobody is sent their cards before the question about blind nil is answered.
    const asked = blindSeats(this.options, this.totals)
    const others = this.each(seat => seat).filter(seat => !asked.includes(seat))
    if (others.length) this.pickUp(others)
    if (asked.length) this.wait('blind', asked)
    else this.nextBid()
  }

  nextBid () {
    for (let i = 1; i <= this.n; i++) {
      const seat = (this.dealer + i) % this.n
      if (!this.bids[seat]) return this.wait('bid', [seat])
    }
    this.rounds.at(-1).bids = this.bids
    const seats = passingTeams(this.options, this.bids).flatMap(t => [t, t + 2])
    if (seats.length) return this.wait('pass', seats)
    this.play()
  }

  finish () {
    const { bids, taken, options, caught } = this
    const score = caught ? scoreCaught(bids, caught.seat, this.bags, options) : scoreRound(bids, taken, this.bags, options)
    this.totals = this.totals.map((n, t) => n + score[t].points)
    this.bags = score.map(s => s.bags)
    this.endRound({ bids, taken, score, won: winner(options, this.totals, this.round, score) })
  }

  // ---- What people do ------------------------------------------------------

  answer_blind (seat, action) {
    if (action.yes === true) {
      this.bids[seat] = { tricks: 0, nil: true, blind: true }
      this.emit({ type: 'bid', seat, bid: this.bids[seat] })
    }
    this.pickUp([seat])
    this.answered(seat, () => this.nextBid())
  }

  answer_bid (seat, action) {
    const may = allowedBids(this.options, this.bids, seat)
    const nil = action.nil === true
    if (nil ? !may.nil : !(may.numbers && Number.isInteger(action.tricks) && action.tricks >= may.min && action.tricks <= handSize(this.n))) refuse('invalid')
    this.bids[seat] = { tricks: nil ? 0 : action.tricks, nil, blind: false }
    this.emit({ type: 'bid', seat, bid: this.bids[seat] })
    this.nextBid()
  }

  answer_pass (seat, action) {
    const { pass } = this.options
    this.gifts[seat] = this.chosen(seat, action.cards, pass)
    this.answered(seat, () => this.handOver(s => partner(s, this.n), pass))
  }

  // ---- What the computer does ----------------------------------------------

  botAnswer (seat, phase) {
    const { options, bids, trick, taken, played } = this
    const hand = this.hands[seat]
    if (phase === 'blind') return { yes: false }
    if (phase === 'bid') return chooseBid(hand, options, bids, seat)
    if (phase === 'pass') return { cards: choosePass(hand, options.pass, bids[seat].nil).map(c => c.key) }
    if (phase !== 'play') return {}
    const state = { hand, trick, options, played, bids, taken, seat }
    // Only real computer players cheat, and never at the cost of a person on their side.
    const mate = partner(seat, this.n)
    const mayCheat = options.reneging && this.isBot(seat) && (mate === null || this.isBot(mate)) && this.random() < CHEAT
    const card = (mayCheat && temptation(state)) || chooseCard(state)
    if (isRenege(hand, trick, card) && !options.reneging) throw new Error('a computer player broke the rules')
    return { card: card.key }
  }
}
