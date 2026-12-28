// A running game of Hearts: who holds what, whose turn it is, what is allowed.
// The general course of a round is in ../shared/engine.js.
import { TrickGame, createView, CHEAT } from '../shared/engine.js'
import { isRenege } from '../shared/tricks.js'
import {
  normalize, inPlay, passOffset, legalCards, discards, winningCard, isStarter, isJack, cardPoints,
  shooter, scoreRound, scoreCaught, winner
} from './rules.js'
import { choosePass, chooseCard, chooseMoon, temptation } from './bots.js'

export { ActionError, fromView } from '../shared/engine.js'

/** The event as `seat` may see it, with the table turned so that this is seat 0. */
export const view = createView({ perSeat: ['points', 'haul'] })

export class Game extends TrickGame {
  constructor ({ options, ...rest }) { super({ options: normalize(options), ...rest }) }

  get view () { return view }
  get actions () { return { ...super.actions, pass: 'pass', moon: 'moon' } }
  /** haul: the cards that count, as each seat has taken them. */
  get extras () { return { haul: this.won.map(cards => cards.filter(c => cardPoints(c) || (this.options.jack && isJack(c))).map(c => c.key)) } }
  /** All cards each seat has taken in this round. */
  get won () { return this.each(seat => this.tricks.filter(t => t.winner === seat).flatMap(t => t.cards)) }

  inPlay (card) { return inPlay(card, this.n) }
  winningCard (trick) { return winningCard(trick) }
  firstLeader () { return this.hands.findIndex(hand => hand.some(isStarter)) }

  legalCards (seat) {
    const { trick, options, played } = this
    // With reneging, following suit is up to the player. Everything else is checked.
    return (options.reneging && trick.length ? discards : legalCards)(this.hands[seat], trick, options, played)
  }

  afterDeal () {
    const all = this.each(seat => seat)
    this.rounds.at(-1).points = null
    this.pickUp(all)
    if (passOffset(this.options, this.round)) this.wait('pass', all)
    else this.play()
  }

  finish (moon) {
    const { won, options, caught } = this
    const shot = caught ? null : shooter(won)
    if (shot !== null && options.moon === 'choose' && !moon) return this.wait('moon', [shot])
    const score = caught ? scoreCaught(this.n, caught.seat) : scoreRound(won, options, moon)
    this.totals = this.totals.map((n, seat) => n + score[seat].points)
    this.rounds.at(-1).points = score.map(s => s.points)
    this.endRound({ score, won: winner(options, this.totals, this.round) })
  }

  // ---- What people do ------------------------------------------------------

  answer_pass (seat, action) {
    const { pass } = this.options
    this.gifts[seat] = this.chosen(seat, action.cards, pass)
    const offset = passOffset(this.options, this.round)
    this.answered(seat, () => this.handOver(s => (s + offset) % this.n, pass))
  }

  answer_moon (seat, action) { this.finish(action.self === true ? 'self' : 'others') }

  // ---- What the computer does ----------------------------------------------

  botAnswer (seat, phase) {
    const { options, trick, tricks } = this
    const hand = this.hands[seat]
    if (phase === 'pass') return { cards: choosePass(hand, options.pass, options).map(c => c.key) }
    if (phase === 'moon') return { self: chooseMoon(this.won, options, this.totals, seat, this.round) === 'self' }
    if (phase !== 'play') return {}
    const state = { hand, trick, tricks, options, seat }
    const mayCheat = options.reneging && this.isBot(seat) && this.random() < CHEAT
    const card = (mayCheat && temptation(state)) || chooseCard(state)
    if (isRenege(hand, trick, card) && !options.reneging) throw new Error('a computer player broke the rules')
    return { card: card.key }
  }
}
