// The flat panels all games have: setup, passing, accusing, results. A game
// extends Panels with its own questions.
import './panels.css'

export const cardCount = n => (n === 1 ? '1 Karte' : `${n} Karten`)
export const minus = n => String(n).replace('-', '−')
export const signed = n => (n > 0 ? `+${n}` : minus(n))

// ---- Parts of the setup form -----------------------------------------------

export const choice = (name, value, text, on) => `<label class="chip"><input type="radio" name="${name}" value="${value}" ${on ? 'checked' : ''}><span>${text}</span></label>`
export const check = (name, on, title, text) => `<label><input type="checkbox" name="${name}" ${on ? 'checked' : ''}><span><b>${title}</b><small>${text}</small></span></label>`
export const endFields = (options, points, rounds) => `
  <fieldset class="chips pair">
    <legend>Gespielt wird</legend>
    ${choice('end', 'points', 'bis zu einer Punktzahl', options.end === 'points')}
    ${choice('end', 'rounds', 'feste Rundenzahl', options.end === 'rounds')}
  </fieldset>
  <fieldset class="chips" data-end="points"><legend class="sr-only">Punkte</legend>${points.map(n => choice('points', n, n, n === options.points)).join('')}</fieldset>
  <fieldset class="chips" data-end="rounds"><legend class="sr-only">Runden</legend>${rounds.map(n => choice('rounds', n, n, n === options.rounds)).join('')}</fieldset>`

export class Panels {
  constructor (root, names) {
    this.names = names
    root.insertAdjacentHTML('beforeend', '<div class="ask" hidden></div><dialog class="settings setup"></dialog><dialog class="settings result"></dialog>')
    this.ask = root.querySelector('.ask')
    this.setupEl = root.querySelector('.setup')
    this.resultEl = root.querySelector('.result')
    // Closing with Escape would leave the table without a game.
    this.resultEl.addEventListener('cancel', e => e.preventDefault())
  }

  // ---- Before the game -----------------------------------------------------

  /**
   * A game defines setupFields(options), the form as HTML, and
   * setupChanged(form, options), which hides what does not apply.
   * Every field has the name of an option. Resolves with the options, or null
   * if the player leaves the dialog.
   */
  setup (options, { title = 'Neues Spiel', ok = 'Karten geben', cancel = 'Verlassen' } = {}) {
    const el = this.setupEl
    el.setAttribute('aria-label', title)
    el.innerHTML = `
      <form method="dialog">
        <h2>${title}</h2>
        ${this.setupFields(options)}
        <div class="setup-buttons">
          <button value="" class="plain" formnovalidate>${cancel}</button>
          <button value="start" class="settings-close">${ok}</button>
        </div>
      </form>`
    const form = el.querySelector('form')
    const read = () => {
      const values = {}
      for (const { type, name, value, checked } of form.elements) {
        if (type === 'checkbox') values[name] = checked
        else if (type === 'radio' && checked) values[name] = typeof options[name] === 'number' ? Number(value) : value
      }
      return this.normalize(values)
    }
    const update = () => {
      const o = read()
      this.setupChanged(form, o)
      for (const f of form.querySelectorAll('[data-end]')) f.hidden = f.dataset.end !== o.end
    }
    form.onchange = update
    update()
    el.returnValue = ''
    el.showModal()
    el.querySelector('.settings-close').focus()
    return new Promise(resolve => {
      el.onclose = () => resolve(el.returnValue === 'start' ? read() : null)
    })
  }

  // ---- During the game -----------------------------------------------------

  open (html, wide = false) {
    this.ask.innerHTML = html
    this.ask.classList.toggle('is-wide', wide)
    this.ask.hidden = false
  }

  close () { this.ask.hidden = true; this.ask.innerHTML = '' }

  /** Asks with buttons that have a data-v. Resolves with the value of the one that was pressed. */
  question (html) {
    this.open(html)
    return new Promise(resolve => {
      this.ask.onclick = e => {
        const b = e.target.closest('button')
        if (b) { this.close(); resolve(b.dataset.v) }
      }
    })
  }

  /** Bar above the hand while cards are picked to be passed on. */
  pass (n, title, text, onOk) {
    this.open(`
      <h2>${title}</h2>
      <p>${text}</p>
      <button type="button" class="gold" disabled></button>`)
    const ok = this.ask.querySelector('button')
    this.ask.onclick = e => { if (e.target.closest('button') === ok) onOk() }
    return count => {
      ok.disabled = count !== n
      ok.textContent = count === n ? this.passLabel : `${count} von ${n} gewählt`
    }
  }

  get passLabel () { return 'Weitergeben' }

  /** Someone may have reneged. Resolves with a seat, or null. */
  async accuse (seats, last) {
    const v = await this.question(`
      <h2>Wer hat falsch bedient?</h2>
      <p>${last ? 'Letzte Gelegenheit in dieser Runde.' : 'Du kannst nur einmal pro Runde melden.'}</p>
      <div class="ask-row">
        ${seats.map(s => `<button type="button" data-v="${s}">${this.names[s]}</button>`).join('')}
        <button type="button" data-v="" class="${last ? 'gold' : 'plain'}">${last ? 'Niemand, Runde werten' : 'Abbrechen'}</button>
      </div>`)
    return v ? Number(v) : null
  }

  // ---- After a round -------------------------------------------------------

  /**
   * columns: heads of the table; rows: [label, column => text, shown?, class?];
   * news: lines above the table. Resolves when the player goes on.
   */
  showResult ({ title, news = [], columns, rows, note = '', won, caught, online }) {
    const el = this.resultEl
    if (caught) news = [...news, `${this.names[caught.seat]} ${caught.seat ? 'hat' : 'hast'} falsch bedient, ${caught.by ? this.names[caught.by] : 'du'} ${caught.by ? 'hat' : 'hast'} es gemerkt.`]
    el.setAttribute('aria-label', title)
    el.innerHTML = `
      <form method="dialog">
        <h2>${title}</h2>
        ${news.map(text => `<p class="news">${text}</p>`).join('')}
        <table>
          <thead><tr><td></td>${columns.map(n => `<th scope="col">${n}</th>`).join('')}</tr></thead>
          <tbody>${rows.filter(r => r[2] !== false).map(([label, cell, , cls]) => `
            <tr class="${cls || ''}"><th scope="row">${label}</th>${columns.map((_, t) => `<td>${cell(t)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>
        <p class="note">${note}</p>
        <button class="settings-close">${won === null ? 'Nächste Runde' : online ? 'Zurück zum Raum' : 'Neues Spiel'}</button>
      </form>`
    el.showModal()
    return new Promise(resolve => { el.onclose = resolve })
  }

  /** Takes away whatever is open, without an answer. */
  clear () {
    this.close()
    for (const d of [this.setupEl, this.resultEl]) { d.onclose = null; if (d.open) d.close() }
  }
}
