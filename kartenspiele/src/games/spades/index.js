// Spades at the shared table: what is special about it on the screen.
import { CardTable, mountTable } from '../shared/table.js'
import { cardCount } from '../shared/panels.js'
import { SpadesPanels, bidText, describe } from './panels.js'
import { Game, view } from './engine.js'
import { normalize, allowedBids, partner, inPlay } from './rules.js'

export const mount = (container, options) => mountTable(SpadesTable, container, options)

class SpadesTable extends CardTable {
  static rules = {
    id: 'spades',
    Game,
    view,
    normalize,
    inPlay,
    describe,
    teams: players => players === 4,
    Panels: SpadesPanels,
    emptyHistory: 'Hier stehen gleich die Ansagen und Stiche.'
  }

  clearTable () {
    super.clearTable()
    this.bids = this.hands.map(() => null)
  }

  // ---- What happens --------------------------------------------------------

  restore (e) { this.bids = e.bids }
  roundHeads (round) { return round.bids && round.bids.map(bidText) }

  async on_bid ({ seat, bid }, step) {
    if (seat && !bid.blind) await step(this.anim.wait(this.online ? 0.35 : 0.7))
    this.bids[seat] = bid
    this.updatePlates([seat])
    this.hud.announce(`${this.names[seat]}: ${bidText(bid)}`)
    if (bid.blind) this.hud.say(seat ? `${this.names[seat]} sagt Blind Nil an` : 'Blind Nil angesagt')
    await step(this.anim.wait(bid.blind ? 1 : 0.45))
    if (this.bids.every(Boolean)) this.history.setHeads(this.bids.map(bidText))
  }

  /** Partners of a nil have exchanged cards. */
  on_passed (e, step) { return this.showPassing(e, seat => partner(seat, this.players), 'Karten werden getauscht', step) }

  // ---- Questions to the player ---------------------------------------------

  waitText (phase, names) { return phase === 'bid' ? `${names} sagt an` : '' }

  ask_blind (answer) {
    this.hud.say('Blind Nil?')
    this.panels.blind().then(yes => answer({ type: 'blind', yes }))
  }

  ask_bid (answer) {
    this.hud.say('Deine Ansage')
    this.panels.bid(allowedBids(this.options, this.bids, 0), this.bids, this.options).then(bid => answer({ type: 'bid', ...bid }))
  }

  ask_pass (answer) {
    const { pass } = this.options, mate = this.names[2]
    this.hud.say(`Karten für ${mate}`)
    this.selectCards(pass, `${cardCount(pass)} für ${mate}`, `${mate} gibt dir dafür auch ${pass === 1 ? 'eine' : pass}.`)
      .then(cards => answer({ type: 'pass', cards: cards.map(c => c.key) }))
  }

  leadText (legal, hand) {
    if (legal.length === hand.length) return 'Du spielst aus'
    return !this.tricksDone && legal[0].suit === 'diamonds' ? 'Du spielst aus, erst Karo' : 'Du spielst aus, Pik ist noch gesperrt'
  }

  get opponents () { return super.opponents.filter(seat => seat !== partner(0, this.players)) }

  // ---- Display -------------------------------------------------------------

  plate (seat) {
    const bid = this.bids[seat], taken = this.piles[seat].length
    const text = !bid ? (this.playing ? 'Ansage offen' : '') : bid.nil ? `${bidText(bid)}${taken ? `, ${taken}` : ''}` : `${taken} von ${bid.tricks}`
    return { text, goal: bid ? bid.tricks : null, taken }
  }

  scoreNames () { return this.players === 4 ? ['Wir', 'Gegner'] : this.names }
}
