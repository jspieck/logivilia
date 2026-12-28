// Alone against the computer: the same match as on the server, in the page.
import { Match, view } from '../core/match.js'

export class LocalGame {
  /** seat: the figure you lead. */
  constructor ({ options, seat, name, onEvent }) {
    this.seat = seat
    this.match = new Match({
      options,
      seats: [0, 1, 2, 3].map(i => (i === seat ? { name, bot: false } : { name: null, bot: true })),
      emit: event => { const seen = view(event, seat); if (seen) queueMicrotask(() => onEvent(structuredClone(seen))) }
    })
    onEvent(this.match.snapshot(seat))
    this.match.start()
    this.hidden = () => this.match.pause(document.hidden)
    document.addEventListener('visibilitychange', this.hidden)
  }

  async send (action) { this.match.act(this.seat, structuredClone(action)) }
  pause (on) { this.match.pause(on || document.hidden) }
  close () { document.removeEventListener('visibilitychange', this.hidden); this.match.close() }
}
