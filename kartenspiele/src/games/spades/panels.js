// The flat panels of Spades: its rules in the setup, bidding, results.
import { Panels, cardCount, check, choice, endFields, minus, signed } from '../shared/panels.js'
import './panels.css'
import { MODES, PLAYER_CHOICES, PASS_CHOICES, POINT_CHOICES, ROUND_CHOICES, SCORE, normalize, sides, handSize } from './rules.js'

export const bidText = b => (b.nil ? (b.blind ? 'Blind Nil' : 'Nil') : String(b.tricks))
/** The rules of a game in one sentence, for people who did not choose them. */
export const describe = o => [
  MODES[o.mode].name,
  o.nil ? (o.blindNil ? 'Nil und Blind Nil' : 'Nil') : 'ohne Nil',
  o.nil && o.players === 4 && `${o.pass ? cardCount(o.pass) : 'nichts'} tauschen`,
  o.diamondsFirst && 'erst Karo',
  o.leadSpades && 'Pik sofort',
  o.double && `ab ${SCORE.doubleFrom} doppelt`,
  o.reneging && 'falsch bedienen möglich',
  o.end === 'rounds' ? `${o.rounds} Runden` : `bis ${o.points} Punkte`
].filter(Boolean).join(', ')

export class SpadesPanels extends Panels {
  normalize (options) { return normalize(options) }
  get passLabel () { return 'Tauschen' }

  setupFields (options) {
    return `
        <fieldset class="chips pair">
          <legend>Am Tisch</legend>
          ${PLAYER_CHOICES.map(n => choice('players', n, n === 4 ? '4: zwei gegen zwei' : '3: jeder für sich', n === options.players)).join('')}
        </fieldset>
        <fieldset class="modes" data-players="4">
          <legend class="sr-only">Spielart</legend>
          ${Object.entries(MODES).map(([id, m]) => `
            <label class="mode"><input type="radio" name="mode" value="${id}" ${id === options.mode ? 'checked' : ''}>
              <span><b>${m.name}</b><small>${m.text}</small></span></label>`).join('')}
        </fieldset>
        <fieldset data-only="acehigh">
          ${check('nil', options.nil, 'Nil', `Ansagen, keinen Stich zu machen: ${SCORE.nil} Punkte`)}
          ${check('blindNil', options.blindNil, 'Blind Nil', `Vor dem Aufnehmen der Karten angesagt: ${SCORE.blindNil} Punkte`)}
        </fieldset>
        <fieldset>
          ${check('diamondsFirst', options.diamondsFirst, 'Erst Karo', 'Der erste Stich beginnt mit Karo. Wer keins hat, nimmt eine andere Farbe')}
          ${check('leadSpades', options.leadSpades, 'Pik sofort ausspielen', 'Sonst erst, wenn ein Pik auf eine andere Farbe gefallen ist')}
          ${check('double', options.double, `Ab ${SCORE.doubleFrom} doppelt`, `${SCORE.doubleFrom} oder mehr angesagt: doppelte Punkte, im Plus wie im Minus`)}
          ${check('reneging', options.reneging, 'Falsch bedienen möglich', 'Wer erwischt wird, verliert die Runde. Ohne Verlauf')}
        </fieldset>
        <fieldset class="chips" data-needs="nil">
          <legend>Karten tauschen bei Nil</legend>
          ${PASS_CHOICES.map(n => choice('pass', n, n || 'Keine', n === options.pass)).join('')}
        </fieldset>
        ${endFields(options, POINT_CHOICES, ROUND_CHOICES)}`
  }

  setupChanged (form, o) {
    form.querySelector('[data-players]').hidden = o.players !== 4
    form.querySelector('[data-only]').hidden = o.mode === 'suicide'
    form.elements.blindNil.disabled = !form.elements.nil.checked
    form.querySelector('[data-needs]').hidden = !o.nil || o.players !== 4
  }

  // ---- During the game -----------------------------------------------------

  /** Before the cards are picked up. */
  async blind () {
    return Boolean(await this.question(`
      <h2>Blind Nil?</h2>
      <p>Du hast deine Karten noch nicht gesehen.</p>
      <div class="ask-row">
        <button type="button" data-v="yes" class="plain">Blind Nil ansagen</button>
        <button type="button" data-v="" class="gold">Karten aufnehmen</button>
      </div>`))
  }

  bid (may, bids, options) {
    const mate = bids.length === 4 && bids[2]
    const note = bids.length !== 4 ? 'Du spielst allein.' : mate
      ? `${this.names[2]} hat ${bidText(mate)} angesagt.${options.mode === 'suicide' ? (mate.nil ? '' : ' Du musst Nil spielen.') : ''}`
      : options.mode === 'suicide' ? `Einer von euch muss Nil ansagen. ${this.names[2]} ist nach dir dran.` : `${this.names[2]} ist nach dir dran.`
    this.open(`
      <h2>Deine Ansage</h2>
      <p>${note}</p>
      <div class="bids" role="group" aria-label="Ansage">
        ${may.nil ? '<button type="button" class="bid-nil" data-v="nil" aria-pressed="false">Nil</button>' : ''}
        ${may.numbers ? Array.from({ length: handSize(bids.length) }, (_, i) => `<button type="button" data-v="${i + 1}" aria-pressed="false">${i + 1}</button>`).join('') : ''}
      </div>
      <button type="button" class="gold" data-v="ok" disabled>Ansage wählen</button>`, true)
    const ok = this.ask.querySelector('[data-v=ok]')
    let value = null
    return new Promise(resolve => {
      this.ask.onclick = e => {
        const b = e.target.closest('button')
        if (!b) return
        if (b !== ok) {
          value = b.dataset.v
          for (const x of this.ask.querySelectorAll('.bids button')) x.setAttribute('aria-pressed', x === b)
          ok.disabled = false
          ok.textContent = value === 'nil' ? 'Nil ansagen' : `${value} ansagen`
          return
        }
        this.close()
        resolve(value === 'nil' ? { tricks: 0, nil: true, blind: false } : { tricks: Number(value), nil: false, blind: false })
      }
    })
  }

  // ---- After a round -------------------------------------------------------

  result ({ round, bids, taken, score, totals, won, caught, options, online }) {
    const who = sides(bids.length)
    const names = who.map(seats => seats.map(s => this.names[s]).join(' und '))
    const rows = [
      ['Angesagt', t => who[t].map(s => bidText(bids[s])).join(' + ')],
      ['Gemacht', t => who[t].map(s => taken[s]).join(' + '), !caught],
      ['Punkte dafür', t => `${signed(score[t].contract)}${options.double && score[t].bid >= SCORE.doubleFrom ? ' <small>doppelt</small>' : ''}`],
      ['Nil', t => score[t].nils.map(n => signed(n.points)).join(' ') || '–', score.some(s => s.nils.length)],
      ['Überstiche (Bags)', t => signed(score[t].over), !caught],
      [`Strafe für ${SCORE.bagLimit} Bags`, t => signed(score[t].penalty), score.some(s => s.penalty)],
      ['Diese Runde', t => signed(score[t].points)],
      ['Gesamt', t => minus(totals[t]), true, 'total']
    ]
    const boston = score.findIndex(s => s.boston)
    const title = won === null ? `Runde ${round}` : won === 0 ? (bids.length === 4 ? 'Ihr habt gewonnen' : 'Du hast gewonnen') : bids.length === 4 ? 'Die Gegner haben gewonnen' : `${names[won]} hat gewonnen`
    const news = boston < 0 ? [] : [`Boston! ${names[boston]} ${boston ? (who[boston].length > 1 ? 'machen' : 'macht') : who[0].length > 1 ? 'macht' : 'machst'} alle ${handSize(bids.length)} Stiche und damit das Spiel.`]
    return this.showResult({ title, news, columns: names, rows, note: `Bags auf dem Konto: ${score.map(s => s.bags).join(' / ')}`, won, caught, online })
  }
}
