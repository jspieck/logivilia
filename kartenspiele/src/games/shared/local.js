// Alone against the computer: the same engine as on the server, in the page.
// The computer plays whenever the table has shown everything so far.
export class LocalGame {
  /** Game and view: the engine of the game that is played. */
  constructor ({ Game, view, options, names, auto = false, onEvent }) {
    this.game = new Game({
      options,
      seats: names.map((name, seat) => ({ name, bot: seat > 0, auto: seat === 0 && auto })),
      emit: event => onEvent(view(event, 0, names.length))
    })
    onEvent(this.game.snapshot(0))
  }

  start () { this.game.start() }
  async send (action) {
    if (action.type === 'auto') this.game.setSeat(0, { auto: action.on })
    else this.game.act(0, action)
  }

  /** Nothing left to show: true if the computer did something. */
  idle () { return this.game.botStep() }
  close () {}
}
