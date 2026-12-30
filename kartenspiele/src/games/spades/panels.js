// The flat panels of Spades: its rules in the setup, bidding, results.
import { Panels, cardCount, check, choice, endFields, minus, signed } from '../shared/panels.js'
import './panels.css'
import {
  MODES, PLAYER_CHOICES, PASS_CHOICES, NIL_CHOICES, LEAD_CHOICES, BAG_CHOICES, FAILED_BID_CHOICES, MERCY_CHOICES,
  MIN_BID_CHOICES, POINT_CHOICES, ROUND_CHOICES, SCORE, BLIND_GAP, normalize, sides, handSize, mercy, nilWorth
} from './rules.js'

const LEAD = { broken: 'Erst wenn gestochen wurde', second: 'Ab dem zweiten Stich', anytime: 'Jederzeit' }
const FAILED_NIL_TEXT = { both: 'Helfen dem Team, geben Bags', bags: 'Geben nur Bags', help: 'Helfen dem Team, keine Bags', none: 'Zählen gar nicht' }
const FAILED_BID = { all: '−10 je angesagtem Stich', short: '−10 je fehlendem Stich' }
const MERCY = { none: 'Aus', lead550: 'Bei 550 Vorsprung', minus200: 'Bei −200', minus500: 'Bei −500' }
const lowClub = players => `Kreuz ${players === 3 ? 3 : 2}`
const bagRule = n => (n ? `${n}: −${n * SCORE.bagPenalty}` : 'Keine Strafe')

export const bags = n => (n === 1 ? '1 Bag' : `${n} Bags`)
export const bidText = b => (b.nil ? (b.blind ? 'Blind Nil' : 'Nil') : String(b.tricks))
/** The rules of a game in one sentence, for people who did not choose them. */
export const describe = o => [
  `${MODES[o.mode].name} ${o.end === 'rounds' ? `über ${o.rounds} Runden` : `bis ${o.points} Punkte`}`,
  o.nil ? `Nil ±${o.nilPoints}` : 'ohne Nil',
  o.blindNil && `Blind Nil ±${o.nilPoints * 2}${o.blindBehind ? ' im Rückstand' : ''}`,
  o.nil && o.players === 4 && `${o.pass ? cardCount(o.pass) : 'nichts'} tauschen`,
  o.nil && { bags: 'gescheitertes Nil gibt nur Bags', help: 'gescheitertes Nil ohne Bags', none: 'gescheitertes Nil zählt nicht' }[o.failedNil],
  o.lowClub && `${lowClub(o.players)} beginnt`,
  o.noSpadesFirst && 'kein Pik im ersten Stich',
  { broken: 'Pik ausspielen erst nach dem Stechen', second: 'Pik ausspielen ab dem zweiten Stich', anytime: 'Pik ausspielen jederzeit' }[o.leadSpades],
  o.bags ? `${o.bags} Bags kosten ${o.bags * SCORE.bagPenalty}` : 'Bags ohne Strafe',
  o.failedBid === 'short' && 'verfehlt: −10 je fehlendem Stich',
  o.double && `ab ${SCORE.doubleFrom} doppelt`,
  o.exact && `Punktlandung +${SCORE.exact}`,
  o.minBid && `Team sagt mindestens ${o.minBid} an`,
  o.boston && 'Boston gewinnt',
  { lead550: 'Schluss bei 550 Vorsprung', minus200: 'Schluss bei −200', minus500: 'Schluss bei −500' }[o.mercy],
  o.reneging && 'Falschspielen möglich'
].filter(Boolean).join(', ')

export class SpadesPanels extends Panels {
  normalize (options) { return normalize(options) }
  get passLabel () { return 'Tauschen' }

  setupFields (options) {
    return `
      <div class="setup-columns"><div>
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
        ${endFields(options, POINT_CHOICES, ROUND_CHOICES)}

        <h3>Nil</h3>
        <fieldset data-only="acehigh">
          ${check('nil', options.nil, 'Nil', 'Man darf ansagen, keinen einzigen Stich zu machen')}
          ${check('blindNil', options.blindNil, 'Blind Nil', 'Angesagt, bevor man seine Karten sieht. Zählt doppelt')}
          ${check('blindBehind', options.blindBehind, 'Blind Nil nur im Rückstand', `Erst ab ${BLIND_GAP} Punkten hinter der Spitze`)}
        </fieldset>
        <div data-needs="nil">
          <fieldset class="chips">
            <legend>Punkte für Nil</legend>
            ${NIL_CHOICES.map(n => choice('nilPoints', n, `±${n}`, n === options.nilPoints)).join('')}
          </fieldset>
          <fieldset class="chips" data-players="4">
            <legend>Karten tauschen bei Nil</legend>
            ${PASS_CHOICES.map(n => choice('pass', n, n || 'Keine', n === options.pass)).join('')}
          </fieldset>
          <fieldset class="chips" data-players="4">
            <legend>Stiche eines gescheiterten Nil</legend>
            ${Object.entries(FAILED_NIL_TEXT).map(([id, text]) => choice('failedNil', id, text, id === options.failedNil)).join('')}
          </fieldset>
        </div>
      </div><div>
        <h3>Ausspielen</h3>
        <fieldset>
          ${check('lowClub', options.lowClub, 'Das kleinste Kreuz beginnt', 'Wer es hat, spielt es im ersten Stich aus')}
          ${check('noSpadesFirst', options.noSpadesFirst, 'Kein Pik im ersten Stich', 'Außer man hat nichts anderes')}
        </fieldset>
        <fieldset class="chips">
          <legend>Pik ausspielen</legend>
          ${LEAD_CHOICES.map(id => choice('leadSpades', id, LEAD[id], id === options.leadSpades)).join('')}
        </fieldset>
        <fieldset>
          ${check('reneging', options.reneging, 'Falschspielen möglich', 'Jede Karte geht. Wer beim Regelbruch erwischt wird, verliert die Runde. Ohne Verlauf')}
        </fieldset>

        <h3>Wertung</h3>
        <fieldset class="chips">
          <legend>Strafe für Bags (Überstiche)</legend>
          ${BAG_CHOICES.map(n => choice('bags', n, bagRule(n), n === options.bags)).join('')}
        </fieldset>
        <fieldset class="chips">
          <legend>Ansage verfehlt</legend>
          ${FAILED_BID_CHOICES.map(id => choice('failedBid', id, FAILED_BID[id], id === options.failedBid)).join('')}
        </fieldset>
        <fieldset class="chips" data-min>
          <legend>Mindestansage im Team</legend>
          ${MIN_BID_CHOICES.map(n => choice('minBid', n, n || 'Keine', n === options.minBid)).join('')}
        </fieldset>
        <fieldset>
          ${check('double', options.double, `Ab ${SCORE.doubleFrom} doppelt`, `${SCORE.doubleFrom} oder mehr angesagt: doppelte Punkte, im Plus wie im Minus`)}
          ${check('exact', options.exact, 'Punktlandung', `Genau so viele Stiche wie angesagt: ${SCORE.exact} Punkte extra`)}
          ${check('boston', options.boston, 'Boston', 'Wer alle Stiche einer Runde macht, gewinnt das Spiel')}
        </fieldset>
        <fieldset class="chips">
          <legend>Gnadenregel: Das Spiel endet vorzeitig</legend>
          ${MERCY_CHOICES.map(id => choice('mercy', id, MERCY[id], id === options.mercy)).join('')}
        </fieldset>
      </div></div>`
  }

  setupChanged (form, o) {
    for (const el of form.querySelectorAll('[data-players]')) el.hidden = o.players !== 4
    form.querySelector('[data-only]').hidden = o.mode === 'suicide'
    form.querySelector('[data-min]').hidden = o.players !== 4 || o.mode === 'suicide'
    form.elements.blindNil.disabled = !form.elements.nil.checked
    form.elements.blindBehind.disabled = !o.blindNil
    form.querySelector('[data-needs]').hidden = !o.nil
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
    const nil = nilWorth({}, options)
    const note = bids.length !== 4 ? 'Du spielst allein.' : mate
      ? `${this.names[2]} hat ${bidText(mate)} angesagt.${options.mode === 'suicide' ? (mate.nil ? '' : ' Du musst Nil spielen.') : ''}`
      : options.mode === 'suicide' ? `Einer von euch muss Nil ansagen. ${this.names[2]} ist nach dir dran.` : `${this.names[2]} ist nach dir dran.`
    this.open(`
      <h2>Deine Ansage</h2>
      <p>${note}</p>
      <div class="bids" role="group" aria-label="Ansage">
        ${may.nil ? `<button type="button" class="bid-nil" data-v="nil" aria-pressed="false"><b>Nil</b><span>Kein einziger Stich: +${nil}, sonst −${nil}</span></button>` : ''}
        ${may.numbers ? Array.from({ length: handSize(bids.length) }, (_, i) => `<button type="button" data-v="${i + 1}" aria-pressed="false" ${i + 1 < may.min ? 'disabled' : ''}>${i + 1}</button>`).join('') : ''}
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
    const boston = options.boston ? score.findIndex(s => s.boston) : -1
    const who = sides(bids.length)
    const names = who.map(seats => seats.map(s => this.names[s]).join(' und '))
    const rows = [
      ['Angesagt', t => who[t].map(s => bidText(bids[s])).join(' + ')],
      ['Gemacht', t => who[t].map(s => taken[s]).join(' + '), !caught],
      ['Punkte dafür', t => `${signed(score[t].contract)}${options.double && score[t].bid >= SCORE.doubleFrom ? ' <small>doppelt</small>' : ''}`],
      ['Nil', t => score[t].nils.map(n => signed(n.points)).join(' ') || '–', score.some(s => s.nils.length)],
      ['Punktlandung', t => signed(score[t].exact), score.some(s => s.exact)],
      ['Überstiche (Bags)', t => signed(score[t].over), !caught],
      [`Strafe für ${bags(options.bags)}`, t => signed(score[t].penalty), score.some(s => s.penalty)],
      ['Diese Runde', t => signed(score[t].points)],
      ['Gesamt', t => `${minus(totals[t])} <small>${bags(score[t].bags)}</small>`, true, 'total']
    ]
    const title = won === null ? `Runde ${round}` : won === 0 ? (bids.length === 4 ? 'Ihr habt gewonnen' : 'Du hast gewonnen') : bids.length === 4 ? 'Die Gegner haben gewonnen' : `${names[won]} hat gewonnen`
    const news = boston < 0 ? [] : [`Boston! ${names[boston]} ${boston ? (who[boston].length > 1 ? 'machen' : 'macht') : who[0].length > 1 ? 'macht' : 'machst'} alle ${handSize(bids.length)} Stiche und damit das Spiel.`]
    if (won !== null && boston < 0 && mercy(options, totals)) news.push('Die Gnadenregel beendet das Spiel.')
    return this.showResult({ title, news, columns: names, rows, note: '', won, caught, online })
  }
}
