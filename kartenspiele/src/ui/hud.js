// Everything flat on top of the 3D table: name plates, score, buttons, settings.
import './hud.css'
import { icon, suitSvg } from './suits.js'

const LEVEL_NAMES = { low: 'Niedrig', medium: 'Mittel', high: 'Hoch' }
const LEVEL_TEXT = {
  auto: 'Passt sich deinem Gerät an',
  low: 'Für Handys und ältere Laptops',
  medium: 'Weiche Schatten, Kaminfeuer',
  high: 'Dazu Umgebungsverdeckung, Lichthof, Lampenschatten'
}

export class Hud {
  constructor (root, o) {
    this.root = root
    const seats = ['du', 'links', 'oben', 'rechts']
    root.insertAdjacentHTML('beforeend', `
      <div class="hud">
        <header class="hud-top">
          <div class="hud-score">
            <dl></dl>
            <p></p>
          </div>
          <div class="hud-buttons" role="group" aria-label="Spiel">
            ${[['auto', 'Automatisch'], ['new', 'Neues Spiel'], ['history', 'Verlauf'], ['call', 'Melden'], ['settings', 'Grafik'], ['exit', 'Verlassen']].map(([what, text]) => `
              <button type="button" data-do="${what}" ${what === 'auto' || what === 'history' ? 'aria-pressed="false"' : ''}>${icon(what)}<span>${text}</span></button>`).join('')}
          </div>
        </header>
        ${seats.map(seat => `
          <div class="plate plate-${seat}">
            <span class="plate-name"></span>
            <span class="plate-count"></span>
            <span class="plate-pips" aria-hidden="true"></span>
          </div>`).join('')}
        <p class="hud-say" role="status"></p>
        <p class="hud-notice" role="alert" hidden></p>
        <p class="hud-fps" hidden></p>
        <p class="sr-only" aria-live="polite"></p>
      </div>
      <dialog class="settings" aria-labelledby="settings-title">
        <form method="dialog">
          <h2 id="settings-title">Grafik</h2>
          <fieldset>
            <legend class="sr-only">Grafikstufe</legend>
            ${['auto', 'low', 'medium', 'high'].map(q => `
              <label>
                <input type="radio" name="quality" value="${q}" ${q === o.quality ? 'checked' : ''}>
                <span><b>${q === 'auto' ? 'Automatisch' : LEVEL_NAMES[q]}</b><small data-level="${q}">${LEVEL_TEXT[q]}</small></span>
              </label>`).join('')}
          </fieldset>
          <fieldset class="settings-row">
            <legend>Buchstaben auf den Karten</legend>
            ${[['de', 'B D K A'], ['en', 'J Q K A']].map(([v, text]) => `
              <label><input type="radio" name="index" value="${v}" ${v === o.indexStyle ? 'checked' : ''}><span>${text}</span></label>`).join('')}
          </fieldset>
          <label class="settings-check"><input type="checkbox" name="fps"><span>Bildrate anzeigen</span></label>
          <button class="settings-close">Fertig</button>
        </form>
      </dialog>`)
    this.hud = root.querySelector('.hud')
    this.allPlates = [...root.querySelectorAll('.plate')]
    this.setPlayers(o.names, o.places)
    this.sayEl = root.querySelector('.hud-say')
    this.notice = root.querySelector('.hud-notice')
    this.fpsEl = root.querySelector('.hud-fps')
    this.live = root.querySelector('[aria-live]')
    this.dialog = root.querySelector('dialog')

    this.hud.addEventListener('click', e => {
      const b = e.target.closest('button')
      if (!b) return
      const what = b.dataset.do
      if (what === 'new') o.onNewGame()
      if (what === 'exit') o.onExit()
      if (what === 'history') o.onHistory()
      if (what === 'call') o.onCall()
      if (what === 'settings') this.dialog.showModal()
      if (what === 'auto') {
        const on = b.getAttribute('aria-pressed') !== 'true'
        b.setAttribute('aria-pressed', on)
        o.onAuto(on)
      }
      b.blur()
    })
    this.dialog.addEventListener('click', e => { if (e.target === this.dialog) this.dialog.close() })
    this.dialog.addEventListener('change', e => {
      const { name, value, checked } = e.target
      if (name === 'quality') o.onQuality(value)
      if (name === 'index') o.onIndexStyle(value)
      if (name === 'fps') this.fpsEl.hidden = !checked
    })
  }

  setLevel (quality, level) {
    this.levelName = LEVEL_NAMES[level]
    this.dialog.querySelector('[data-level=auto]').textContent =
      quality === 'auto' ? `Passt sich deinem Gerät an, gerade: ${LEVEL_NAMES[level]}` : LEVEL_TEXT.auto
  }

  /** `places`: which side of the table each seat is on. */
  setPlayers (names, places) {
    this.plates = places.map(p => this.allPlates[p])
    for (const el of this.allPlates) el.hidden = !this.plates.includes(el)
    this.setNames(names)
  }

  /** `standIns`: seats where the computer plays for someone who is away. */
  setNames (names, standIns = []) {
    this.plates.forEach((el, i) => {
      el.querySelector('.plate-name').textContent = names[i]
      el.classList.toggle('is-away', Boolean(standIns[i]))
      el.title = standIns[i] ? 'Gerade nicht da, der Computer spielt' : ''
    })
  }

  setLabel (what, text) { this.hud.querySelector(`[data-do=${what}] span`).textContent = text }
  setNotice (text) { this.notice.textContent = text; this.notice.hidden = !text }

  show (what, on) { this.hud.querySelector(`[data-do=${what}]`).hidden = !on }

  /** marks: [{ suit, text }] shows cards that count instead of the diamonds for tricks. */
  setPlates (list) {
    list.forEach(({ text, goal, taken, active, marks = [] }, i) => {
      const el = this.plates[i]
      el.classList.toggle('is-active', active)
      el.querySelector('.plate-count').textContent = text
      // One diamond per trick that was bid, filled once taken; extra tricks follow.
      el.querySelector('.plate-pips').innerHTML = goal === null ? marks.map(m => `<b>${suitSvg(m.suit)}${m.text}</b>`).join('') : Array.from({ length: Math.max(goal, taken) }, (_, k) =>
        `<i class="${k < taken ? 'is-taken' : ''} ${k >= goal ? 'is-extra' : ''}"></i>`).join('')
    })
  }

  /** points: the lower edge of each plate, for every seat. */
  place (points, tall) {
    this.root.classList.toggle('is-tall', tall)
    // On tall screens the messages stand above your own plate.
    this.root.style.setProperty('--own-plate', `${this.root.clientHeight - points[0].y}px`)
    points.forEach(({ x, y }, i) => {
      const el = this.plates[i]
      const w = this.root.clientWidth, half = 58
      el.style.left = `${Math.min(w - half - 6, Math.max(half + 6, x))}px`
      el.style.top = `${y}px`
    })
  }

  setFps (fps) {
    if (this.fpsEl.hidden || performance.now() - (this.fpsAt || 0) < 400) return
    this.fpsAt = performance.now()
    this.fpsEl.textContent = `${this.levelName}, ${Math.round(fps)} Bilder/s in Bewegung`
  }

  setScore (names, totals, note) {
    this.root.querySelector('.hud-score dl').innerHTML = names.map((name, i) =>
      `<div><dt>${name}</dt><dd>${String(totals[i]).replace('-', '−')}</dd></div>`).join('')
    this.root.querySelector('.hud-score p').textContent = note
  }

  setPressed (what, on) { this.hud.querySelector(`[data-do=${what}]`).setAttribute('aria-pressed', on) }
  say (text) { this.sayEl.textContent = text }
  announce (text) { this.live.textContent = text }
}
