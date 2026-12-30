// Spades at the shared table: what is special about it on the screen.
import { CardTable, cardName, mountTable } from '../shared/table.js'
import { cardCount } from '../shared/panels.js'
import { SpadesPanels, bags, bidText, describe } from './panels.js'
import { Game, view } from './engine.js'
import { normalize, allowedBids, partner, inPlay, isLowClub, spadesOpen } from './rules.js'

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

  newGame () {
    super.newGame()
    this.bags = this.totals.map(() => 0)
  }

  restore (e) { this.bids = e.bids; this.bags = e.bags }
  scored (e) { this.bags = e.score.map(s => s.bags) }

  roundHeads (round) { return round.bids && round.bids.map(bidText) }

  async on_bid ({ seat, bid }, step) {
    if (seat && !bid.blind) await step(this.anim.wait(this.online ? 0.35 : 0.7))
    this.bids[seat] = bid
    this.updatePlates([seat])
    this.hud.announce(`${this.names[seat]}: ${bidText(bid)}`)
    if (bid.blind) this.hud.say(seat ? `${this.names[seat]} sagt Blind Nil an` : 'Blind Nil angesagt')
    else if (bid.nil && seat) this.hud.say(`${this.names[seat]} sagt Nil an`)
    await step(this.anim.wait(bid.nil ? 1 : 0.45))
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
    const { options } = this
    const opener = !this.tricksDone && options.lowClub && hand.find(c => isLowClub(c, this.players))
    if (opener) return `${cardName(opener)} beginnt`
    const closed = !spadesOpen(options, this.piles.flat(2)) || (!this.tricksDone && options.noSpadesFirst)
    return closed && hand.some(c => c.suit === 'spades') && hand.some(c => c.suit !== 'spades') ? 'Du spielst aus, Pik ist noch gesperrt' : 'Du spielst aus'
  }

  get showsLast () { return super.showsLast || this.options.mode === 'suicide' }
  get opponents () { return super.opponents.filter(seat => seat !== partner(0, this.players)) }

  // ---- Display -------------------------------------------------------------

  plate (seat) {
    const bid = this.bids[seat], taken = this.piles[seat].length
    if (!bid) return { text: this.playing ? 'Ansage offen' : '' }
    if (!bid.nil) return { short: true, text: `${taken}/${bid.tricks}`, goal: bid.tricks, taken }
    return { short: true, text: taken ? `${taken}/0` : '', badge: { text: bidText(bid), bad: taken > 0 } }
  }

  scoreNames () { return this.players === 4 ? ['Wir', 'Gegner'] : this.names }
  scoreExtras () { return this.bags.map(n => (this.players === 4 ? `(${bags(n)})` : bags(n))) }
}
