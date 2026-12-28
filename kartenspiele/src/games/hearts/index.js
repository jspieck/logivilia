// Hearts at the shared table: what is special about it on the screen.
import { CardTable, mountTable, cardName } from '../shared/table.js'
import { cardCount, minus } from '../shared/panels.js'
import { INDEX_STYLES } from '../../table3d/cardFaces.js'
import { HeartsPanels, describe } from './panels.js'
import { Game, view } from './engine.js'
import { normalize, inPlay, isJack, isQueen, isStarter, passOffset, pointsOf, cardPoints } from './rules.js'

export const mount = (container, options) => mountTable(HeartsTable, container, options)

const points = n => (n === 1 ? '1 Punkt' : `${n} Punkte`)

class HeartsTable extends CardTable {
  static rules = {
    id: 'hearts',
    Game,
    view,
    normalize,
    inPlay,
    describe,
    teams: () => false,
    Panels: HeartsPanels,
    emptyHistory: 'Hier stehen gleich die Stiche.'
  }

  clearTable () {
    super.clearTable()
    this.haul = this.hands.map(() => []) // cards that count, for each seat
  }

  /** Where this round's cards go, in seats clockwise from the giver. */
  get offset () { return passOffset(this.options, this.round) }

  // ---- What happens --------------------------------------------------------

  restore (e) { this.haul = e.haul.map(keys => keys.map(key => this.byKey.get(key))) }
  roundHeads (round) { return round.points && round.points.map(minus) }

  async on_pickup (e, step) {
    await super.on_pickup(e, step)
    if (!this.options.pass || this.offset) return
    this.hud.say('Diese Runde behält jeder seine Karten')
    await step(this.anim.wait(1.4))
  }

  on_passed (e, step) { return this.showPassing(e, seat => (seat + this.offset) % this.players, 'Karten werden weitergegeben', step) }

  tookTrick (seat, cards) { this.haul[seat].push(...cards.filter(c => cardPoints(c) || (this.options.jack && isJack(c)))) }

  trickText (seat, cards) {
    const n = pointsOf(cards)
    return super.trickText(seat, cards) + (n ? `: ${points(n)}` : '')
  }

  scored (e) { this.history.setHeads(e.score.map(s => minus(s.points))) }

  // ---- Questions to the player ---------------------------------------------

  waitText (phase, names) { return phase === 'moon' ? `Durchmarsch für ${names}` : '' }

  ask_pass (answer) {
    const { pass } = this.options, { offset, players, names } = this
    const way = offset === 1 ? 'links' : offset === players - 1 ? 'rechts' : 'gegenüber'
    this.hud.say('Karten weitergeben')
    this.selectCards(pass, `${cardCount(pass)} für ${names[offset]}`, `Es geht nach ${way}. Von ${names[players - offset]} bekommst du ${pass === 1 ? 'eine' : pass}.`)
      .then(cards => answer({ type: 'pass', cards: cards.map(c => c.key) }))
  }

  ask_moon (answer) {
    this.hud.say('Durchmarsch!')
    this.panels.moon().then(self => answer({ type: 'moon', self }))
  }

  leadText (legal, hand) {
    if (!this.tricksDone && legal.length === 1 && isStarter(legal[0])) return `${cardName(legal[0])} eröffnet`
    return legal.length === hand.length ? 'Du spielst aus' : 'Du spielst aus, Herz ist noch gesperrt'
  }

  // ---- Display -------------------------------------------------------------

  /** The points of this round, and the cards they come from. */
  plate (seat) {
    if (!this.playing) return { text: '' }
    const cards = this.haul[seat]
    const hearts = cards.filter(c => c.suit === 'hearts').length
    const label = rank => INDEX_STYLES[this.stage.indexStyle][rank]
    return {
      text: points(pointsOf(cards)),
      marks: [
        hearts && { suit: 'hearts', text: hearts },
        cards.some(isQueen) && { suit: 'spades', text: label(12) },
        cards.some(isJack) && { suit: 'diamonds', text: label(11) }
      ].filter(Boolean)
    }
  }
}
