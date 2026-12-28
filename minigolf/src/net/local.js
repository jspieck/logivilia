// Alone against the computer: the same match as on the server, in the page.
import { Match } from '../core/match.js'

export class LocalGame {
  /** seat: the animal you play. */
  constructor ({ options, seat, name, onEvent }) {
    this.seat = seat
    let bots = options.bots
    // The free animals after yours play first, so it is not always the same ones.
    const seats = [null, null, null, null]
    seats[seat] = { name, bot: false }
    for (let k = 1; k < 4; k++) if (bots-- > 0) seats[(seat + k) % 4] = { name: null, bot: true }
    this.match = new Match({ options, seats, emit: event => { const seen = structuredClone(event); queueMicrotask(() => onEvent(seen)) } })
    onEvent({ type: 'begin', seat, options: this.match.options, tour: this.match.tour, seats: this.match.seatList() })
    this.match.start()
    this.hidden = () => this.match.pause(document.hidden || this.held)
    document.addEventListener('visibilitychange', this.hidden)
  }

  async send (action) { this.match.act(this.seat, structuredClone(action)) }
  pause (on) { this.held = on; this.match.pause(on || document.hidden) }
  close () { document.removeEventListener('visibilitychange', this.hidden); this.match.close() }
}
