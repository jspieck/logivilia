// The flat panels of Hearts: its rules in the setup, the moon, results.
import { Panels, cardCount, check, choice, endFields, minus, signed } from '../shared/panels.js'
import { MOON_CHOICES, PASS_CHOICES, PLAYER_CHOICES, POINT_CHOICES, ROUND_CHOICES, SCORE, normalize } from './rules.js'

const MOON = { others: `Andere +${SCORE.moon}`, self: `Selbst −${SCORE.moon}`, choose: 'Freie Wahl' }

/** The rules of a game in one sentence, for people who did not choose them. */
export const describe = o => [
  o.pass ? `${cardCount(o.pass)} weitergeben${o.hold ? '' : ', jede Runde'}` : 'ohne Weitergeben',
  { others: `Durchmarsch: andere +${SCORE.moon}`, self: `Durchmarsch: selbst −${SCORE.moon}`, choose: 'Durchmarsch nach Wahl' }[o.moon],
  o.jack && `Karo-Bube −${-SCORE.jack}`,
  o.firstPoints && 'Punkte im ersten Stich',
  o.queenBreaks && 'Pik-Dame öffnet Herz',
  o.reneging && 'Falschspielen möglich',
  o.end === 'rounds' ? `${o.rounds} Runden` : `bis ${o.points} Punkte`
].filter(Boolean).join(', ')

export class HeartsPanels extends Panels {
  normalize (options) { return normalize(options) }

  setupFields (options) {
    return `
        <fieldset class="chips pair">
          <legend>Am Tisch</legend>
          ${PLAYER_CHOICES.map(n => choice('players', n, n === 4 ? '4 Spieler' : '3 Spieler', n === options.players)).join('')}
        </fieldset>
        <fieldset class="chips">
          <legend>Karten weitergeben</legend>
          ${PASS_CHOICES.map(n => choice('pass', n, n || 'Keine', n === options.pass)).join('')}
        </fieldset>
        <fieldset data-needs="pass">
          ${check('hold', options.hold, 'Runde ohne Weitergeben', '')}
        </fieldset>
        <fieldset class="chips">
          <legend>Durchmarsch: alle Herzen und die Pik-Dame</legend>
          ${MOON_CHOICES.map(id => choice('moon', id, MOON[id], id === options.moon)).join('')}
        </fieldset>
        <fieldset>
          ${check('jack', options.jack, 'Karo-Bube zählt', `Wer ihn bekommt, zieht ${-SCORE.jack} Punkte ab`)}
          ${check('firstPoints', options.firstPoints, 'Punkte im ersten Stich', 'Sonst sind Herz und Pik-Dame dort tabu, solange man etwas anderes hat')}
          ${check('queenBreaks', options.queenBreaks, 'Pik-Dame öffnet Herz', 'Sonst darf Herz erst ausgespielt werden, wenn eins abgeworfen wurde')}
          ${check('reneging', options.reneging, 'Falschspielen möglich', `Man muss nicht mehr bedienen. Wer erwischt wird, bekommt alle ${SCORE.moon} Punkte. Ohne Verlauf`)}
        </fieldset>
        ${endFields(options, POINT_CHOICES, ROUND_CHOICES)}`
  }

  setupChanged (form, o) {
    form.querySelector('[data-needs]').hidden = !o.pass
    form.querySelector('[data-needs] small').textContent = o.players === 4
      ? 'Nach links, rechts und gegenüber: In der vierten Runde behält jeder seine Karten'
      : 'Nach links und rechts: In der dritten Runde behält jeder seine Karten'
  }

  /** Whoever took everything decides. Resolves with true to take 26 off the own total. */
  async moon () {
    return await this.question(`
      <h2>Durchmarsch!</h2>
      <p>Du hast alle Herzen und die Pik-Dame.</p>
      <div class="ask-row">
        <button type="button" data-v="others" class="gold">Alle anderen +${SCORE.moon}</button>
        <button type="button" data-v="self" class="gold">Du −${SCORE.moon}</button>
      </div>`) === 'self'
  }

  result ({ round, score, totals, won, caught, options, online }) {
    const { names } = this
    const shot = score.findIndex(s => s.moon)
    const self = shot >= 0 && score[(shot + 1) % score.length].points <= 0
    const news = shot < 0 ? [] : [`Durchmarsch! ${shot ? `${names[shot]} hat` : 'Du hast'} alle Herzen und die Pik-Dame. ${self
      ? `Das zieht ${shot ? '' : 'dir '}${SCORE.moon} Punkte ab.`
      : `Alle anderen bekommen ${SCORE.moon} Punkte.`}`]
    return this.showResult({
      title: won === null ? `Runde ${round}` : won === 0 ? 'Du hast gewonnen' : `${names[won]} hat gewonnen`,
      news,
      columns: names,
      rows: [
        ['Herzen', s => score[s].hearts, !caught],
        ['Pik-Dame', s => (score[s].queen ? SCORE.queen : '–'), !caught],
        ['Karo-Bube', s => (score[s].jack ? minus(score[s].jack) : '–'), options.jack && !caught],
        ['Diese Runde', s => signed(score[s].points)],
        ['Gesamt', s => minus(totals[s]), true, 'total']
      ],
      note: 'Die wenigsten Punkte gewinnen.',
      won,
      caught,
      online
    })
  }
}
