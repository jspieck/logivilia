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
          <p class="hud-rules" aria-label="Regeln"></p>
          <div class="hud-buttons" role="group" aria-label="Spiel">
            ${[['auto', 'Automatisch'], ['new', 'Neues Spiel'], ['history', 'Verlauf'], ['call', 'Melden'], ['chat', 'Chat'], ['settings', 'Grafik'], ['exit', 'Verlassen']].map(([what, text]) => `
              <button type="button" data-do="${what}" ${['auto', 'history', 'chat'].includes(what) ? 'aria-pressed="false"' : ''}>${icon(what)}<span>${text}</span></button>`).join('')}
          </div>
        </header>
        ${seats.map(seat => `
          <div class="plate plate-${seat}">
            <span class="plate-name"></span>
            <span class="plate-count"></span>
            <span class="plate-badge" hidden></span>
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

    this.onReport = o.onReport
    // Another click or key anywhere puts the small menu of a player away.
    const away = e => { if (this.menu && !this.menu.contains(e.target)) this.closeMenu() }
    root.addEventListener('pointerdown', away)
    root.addEventListener('keydown', e => { if (e.key === 'Escape') this.closeMenu() })
    this.hud.addEventListener('keydown', e => {
      if (!e.target.classList.contains('is-callable') || (e.key !== 'Enter' && e.key !== ' ')) return
      e.preventDefault()
      this.openMenu(e.target)
    })
    this.hud.addEventListener('click', e => {
      const b = e.target.closest('button')
      if (b?.dataset.report) {
        const seat = Number(b.dataset.report)
        this.closeMenu()
        return this.onReport(seat)
      }
      const plate = !b && e.target.closest('.is-callable')
      if (plate) return this.menu?.parentElement === plate ? this.closeMenu() : this.openMenu(plate)
      if (!b) return
      const what = b.dataset.do
      if (what === 'new') o.onNewGame()
      if (what === 'exit') o.onExit()
      if (what === 'history') o.onHistory()
      if (what === 'call') o.onCall()
      if (what === 'chat') o.onChat()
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

  /** The seats whose name opens a menu to report them. */
  setCallable (seats) {
    this.closeMenu()
    this.plates.forEach((el, seat) => {
      const on = seats.includes(seat)
      el.classList.toggle('is-callable', on)
      for (const [name, value] of [['role', 'button'], ['tabindex', '0'], ['aria-haspopup', 'true']]) on ? el.setAttribute(name, value) : el.removeAttribute(name)
    })
  }

  openMenu (plate) {
    this.closeMenu()
    plate.insertAdjacentHTML('beforeend', `<span class="plate-menu"><button type="button" data-report="${this.plates.indexOf(plate)}">Falschspiel melden</button></span>`)
    this.menu = plate.lastElementChild
    this.menu.firstElementChild.focus({ preventScroll: true })
  }

  closeMenu () { this.menu?.remove(); this.menu = null }

  /** Shows what someone wrote next to their name for a moment. */
  bubble (seat, text) {
    const plate = this.plates[seat]
    if (!plate) return
    plate.querySelector('.bubble')?.remove()
    const el = document.createElement('span')
    el.className = 'bubble'
    el.textContent = text
    plate.append(el)
    setTimeout(() => el.remove(), 4000 + Math.min(4000, text.length * 50))
  }

  clearBubbles () { this.root.querySelectorAll('.bubble').forEach(b => b.remove()) }

  setRules (text) { this.hud.querySelector('.hud-rules').textContent = text }

  /** A number on a button, for example of unread messages. */
  setCount (what, n) {
    const b = this.hud.querySelector(`[data-do=${what}]`)
    b.querySelector('i')?.remove()
    if (n) b.insertAdjacentHTML('beforeend', `<i class="count">${n > 9 ? '9+' : n}<span class="sr-only"> neu</span></i>`)
  }

  /** badge: { text, bad } stands out next to the number; short: name and number share a line.
   * marks: [{ suit, text }] shows cards that count instead of the diamonds for tricks. */
  setPlates (list) {
    list.forEach(({ text, goal, taken, active, badge, short, marks = [] }, i) => {
      const el = this.plates[i]
      el.classList.toggle('is-active', active)
      el.classList.toggle('is-short', Boolean(short))
      el.querySelector('.plate-count').textContent = text
      const tag = el.querySelector('.plate-badge')
      tag.hidden = !badge
      tag.textContent = badge?.text || ''
      tag.classList.toggle('is-bad', Boolean(badge?.bad))
      // One diamond per trick that was bid, filled once taken; extra tricks follow.
      el.querySelector('.plate-pips').innerHTML = goal === null ? marks.map(m => `<b>${suitSvg(m.suit)}${m.text}</b>`).join('') : Array.from({ length: Math.max(goal, taken) }, (_, k) =>
        `<i class="${k < taken ? 'is-taken' : ''} ${k >= goal ? 'is-extra' : ''}"></i>`).join('')
    })
    this.fitPlates()
  }

  /** points: the lower edge of each plate, for every seat. */
  place (points, tall) {
    this.root.classList.toggle('is-tall', tall)
    // On tall screens the messages stand above your own plate.
    this.root.style.setProperty('--own-plate', `${this.root.clientHeight - points[0].y}px`)
    points.forEach(({ x, y }, i) => {
      const el = this.plates[i]
      el.dataset.x = x
      el.style.top = `${y}px`
    })
    this.fitPlates()
  }

  /** Plates grow with what they say; none may leave the screen. */
  fitPlates () {
    const w = this.root.clientWidth
    const halves = this.plates.map(el => el.offsetWidth / 2)
    this.plates.forEach((el, i) => {
      if (el.dataset.x) el.style.left = `${Math.min(w - halves[i] - 6, Math.max(halves[i] + 6, Number(el.dataset.x)))}px`
    })
  }

  setFps (fps) {
    if (this.fpsEl.hidden || performance.now() - (this.fpsAt || 0) < 400) return
    this.fpsAt = performance.now()
    this.fpsEl.textContent = `${this.levelName}, ${Math.round(fps)} Bilder/s in Bewegung`
  }

  /** extras: a small line below each total. */
  setScore (names, totals, note, extras = []) {
    this.root.querySelector('.hud-score dl').innerHTML = names.map((name, i) =>
      `<div><dt>${name}</dt><dd>${String(totals[i]).replace('-', '−')}${extras[i] ? `<small>${extras[i]}</small>` : ''}</dd></div>`).join('')
    this.root.querySelector('.hud-score p').textContent = note
  }

  setPressed (what, on) { this.hud.querySelector(`[data-do=${what}]`).setAttribute('aria-pressed', on) }
  say (text) { this.sayEl.textContent = text }
  announce (text) { this.live.textContent = text }
}
