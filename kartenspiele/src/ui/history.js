// "Verlauf": every trick of this visit, round by round. One column per
// player; the winner's card is framed, the card that was led has a dot.
import { suitSvg, icon } from './suits.js'

export class History {
  constructor (root, { names, label, empty, onToggle }) {
    this.names = names
    this.label = label // rank -> text on the card
    this.empty = empty // shown before the first trick
    this.onToggle = onToggle
    this.rounds = []
    this.shown = 0
    root.insertAdjacentHTML('beforeend', `
      <aside class="history" aria-label="Verlauf" hidden>
        <header>
          <h2>Verlauf</h2>
          <button type="button" class="icon-button" data-h="close" aria-label="Verlauf schließen">${icon('close')}</button>
        </header>
        <div class="history-round">
          <button type="button" class="icon-button" data-h="prev" aria-label="Vorige Runde">${icon('prev')}</button>
          <span></span>
          <button type="button" class="icon-button" data-h="next" aria-label="Nächste Runde">${icon('next')}</button>
        </div>
        <div class="history-list" tabindex="0"></div>
        <p class="history-key"><i class="led"></i> ausgespielt <i class="won"></i> Stich gemacht</p>
      </aside>`)
    this.el = root.querySelector('.history')
    this.list = this.el.querySelector('.history-list')
    this.el.addEventListener('click', e => {
      const what = e.target.closest('button')?.dataset.h
      if (what === 'close') this.toggle(false)
      if (what === 'prev') this.show(this.shown - 1)
      if (what === 'next') this.show(this.shown + 1)
    })
    this.el.addEventListener('keydown', e => { if (e.key === 'Escape') this.toggle(false) })
  }

  get open () { return !this.el.hidden }

  toggle (on = !this.open) {
    this.el.hidden = !on
    if (on) this.show(this.rounds.length - 1)
    this.onToggle(on)
  }

  reset (names = this.names) {
    this.names = names
    this.rounds = []
    this.shown = 0
  }

  /** Without any rounds (reneging keeps them secret), the running one starts empty. */
  restore (rounds) {
    this.rounds = rounds.length ? rounds : [Object.assign([], { heads: null })]
    this.show(this.rounds.length - 1)
  }

  newRound () {
    // A round that was dealt again before its first trick leaves no empty page.
    if (this.rounds.at(-1)?.length === 0) this.rounds.pop()
    const following = this.shown === this.rounds.length - 1
    this.rounds.push(Object.assign([], { heads: null }))
    if (following || this.rounds.length === 1) this.shown = this.rounds.length - 1
    this.show(Math.min(this.shown, this.rounds.length - 1))
  }

  /** One line below each name for the running round. */
  setHeads (heads) {
    this.rounds.at(-1).heads = heads
    this.show(this.shown)
  }

  /** cards: [{ seat, suit, rank }] in the order they were played. */
  add (cards, winner) {
    this.rounds.at(-1).push({ cards, winner })
    if (this.shown !== this.rounds.length - 1) return
    this.show(this.shown)
    this.list.scrollTop = this.list.scrollHeight
  }

  show (n) {
    this.shown = Math.max(0, Math.min(this.rounds.length - 1, n))
    const [prev, next] = this.el.querySelectorAll('[data-h=prev], [data-h=next]')
    prev.disabled = this.shown === 0
    next.disabled = this.shown === this.rounds.length - 1
    this.el.querySelector('.history-round span').textContent = `Runde ${this.shown + 1}`
    const tricks = this.rounds[this.shown] || []
    if (!tricks.length && !tricks.heads) {
      this.list.innerHTML = `<p class="history-empty">${this.empty}</p>`
      return
    }
    this.list.innerHTML = `
      <table>
        <thead><tr><th scope="col"><span class="sr-only">Stich</span></th>${this.names.map((n, i) => `<th scope="col">${n}${tricks.heads ? `<small>${tricks.heads[i]}</small>` : ''}</th>`).join('')}</tr></thead>
        <tbody>${tricks.map(({ cards, winner }, i) => `
          <tr><th scope="row">${i + 1}</th>${this.names.map((_, seat) => {
            const c = cards.find(c => c.seat === seat)
            const led = cards[0] === c, won = seat === winner
            return `<td><span class="mini ${led ? 'is-led' : ''} ${won ? 'is-won' : ''}">${this.label(c.rank)}${suitSvg(c.suit)}${led ? '<span class="sr-only">ausgespielt</span>' : ''}${won ? '<span class="sr-only">Stich</span>' : ''}</span></td>`
          }).join('')}</tr>`).join('')}</tbody>
      </table>`
  }
}
