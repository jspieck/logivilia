// The dialog of a private room: open or enter one, who sits where, start.
import './room.css'
import { cleanCode, cleanName, CODE_LENGTH } from '../net/names.js'
import { errorText } from '../net/room.js'

export class RoomDialog {
  /** describe(options): the rules in one sentence; partners(players): are there teams? */
  constructor (root, { onAct, onOptions, onLeave, describe, partners }) {
    Object.assign(this, { onAct, onOptions, onLeave, describe, partners })
    root.insertAdjacentHTML('beforeend', '<dialog class="settings room"></dialog>')
    this.el = root.querySelector('.room')
    // Escape only closes it while there is a game to go back to.
    this.el.addEventListener('cancel', e => { if (!this.room?.playing) e.preventDefault() })
    this.el.addEventListener('click', e => this.click(e))
  }

  hide () { if (this.el.open) this.el.close() }
  open () { if (!this.el.open) this.el.showModal() }
  setError (text) {
    const p = this.el.querySelector('.room-error')
    if (p) { p.textContent = text; p.hidden = !text }
  }

  // ---- Before one is in a room ---------------------------------------------

  /** onGo(name, code) may reject with an error code; code is '' for a new room. */
  ask ({ code = '', name = '', error = '', onGo, onCancel }) {
    this.room = null
    this.el.setAttribute('aria-label', 'Mit anderen spielen')
    this.el.innerHTML = `
      <form>
        <h2>${code ? `Raum ${cleanCode(code)}` : 'Mit anderen spielen'}</h2>
        <label class="field"><span>Dein Name</span><input name="name" maxlength="14" autocomplete="nickname" value="${cleanName(name)}"></label>
        <p class="room-error" role="alert" ${error ? '' : 'hidden'}>${error}</p>
        ${code
          ? `<button class="settings-close" value="join">Beitreten</button>`
          : `<button class="settings-close" value="new">Raum eröffnen</button>
             <p class="room-or">oder mit dem Code von jemand anderem</p>
             <div class="room-join">
               <input name="code" maxlength="${CODE_LENGTH + 2}" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Code des Raums" placeholder="Code">
               <button class="plain" value="join">Beitreten</button>
             </div>`}
        <button type="button" class="room-back" data-r="cancel">Zurück</button>
      </form>`
    const form = this.el.querySelector('form')
    this.onCancel = onCancel
    form.onkeydown = e => {
      if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return
      e.preventDefault()
      const join = form.querySelector('[value=join]'), open = form.querySelector('[value=new]')
      ;(form.elements.code?.value ? join : open || join).click()
    }
    form.onsubmit = async e => {
      e.preventDefault()
      const wanted = e.submitter?.value === 'new' ? '' : cleanCode(code || form.elements.code?.value)
      const name = cleanName(form.elements.name.value)
      if (!name) { this.setError(errorText('name')); return form.elements.name.focus() }
      if (e.submitter?.value !== 'new' && wanted.length !== CODE_LENGTH) { this.setError(`Ein Code hat ${CODE_LENGTH} Zeichen.`); return form.elements.code?.focus() }
      const buttons = [...form.querySelectorAll('button')]
      buttons.forEach(b => { b.disabled = true })
      this.setError('')
      try {
        await onGo(name, wanted)
      } catch (error) {
        this.setError(errorText(error.message))
        buttons.forEach(b => { b.disabled = false })
      }
    }
    this.open()
    form.elements.name.focus()
  }

  // ---- In the room ---------------------------------------------------------

  show (room) {
    this.render(room)
    this.open()
  }

  update (room) {
    if (this.el.open) this.render(room)
    else this.room = room
  }

  render (room) {
    this.room = room
    const { members, options, playing } = room
    const isHost = room.host === room.you
    const host = members.find(m => m.id === room.host)
    const seat = place => {
      const m = members.find(m => m.place === place)
      const name = m ? cleanName(m.name) : ''
      const notes = m ? [m.id === room.you && 'du', m.id === room.host && 'Gastgeber', !m.online && 'nicht da'].filter(Boolean).join(', ') : ''
      const can = !playing && m?.id !== room.you && (!m || isHost)
      return `
        <li><button type="button" data-seat="${place}" class="room-seat ${m ? '' : 'is-free'} ${m?.id === room.you ? 'is-me' : ''}" ${can ? '' : 'disabled'}>
          <span>${m ? name : 'Computer'}</span><small>${m ? notes || (can ? 'Platz tauschen' : '') : can ? 'Hier sitzen' : ''}</small>
        </button></li>`
    }
    const places = Array.from({ length: options.players }, (_, i) => i)
    const focus = document.activeElement?.closest?.('[data-seat], [data-r]')
    const key = focus && this.el.contains(focus) ? (focus.dataset.seat ? `[data-seat="${focus.dataset.seat}"]` : `[data-r="${focus.dataset.r}"]`) : null
    this.el.setAttribute('aria-label', `Raum ${room.code}`)
    this.el.innerHTML = `
      <h2 class="sr-only">Raum ${room.code}</h2>
      <div class="room-code">
        <p>Code des Raums<b>${room.code}</b></p>
        <button type="button" class="plain" data-r="copy">Link kopieren</button>
      </div>
      <div class="room-teams ${this.partners(options.players) ? 'has-teams' : ''}">
        ${this.partners(options.players)
          ? [0, 1].map(t => `<section><h3>Team ${t + 1}</h3><ul>${seat(t)}${seat(t + 2)}</ul></section>`).join('')
          : `<section><h3>Jeder für sich</h3><ul>${places.map(seat).join('')}</ul></section>`}
      </div>
      <div class="room-rules">
        <p>${this.describe(options)}</p>
        ${isHost && !playing ? '<button type="button" class="plain" data-r="options">Regeln ändern</button>' : ''}
      </div>
      <p class="room-error" role="alert" hidden></p>
      ${playing
        ? `<button type="button" class="settings-close" data-r="back">Weiterspielen</button>${isHost ? '<button type="button" class="room-back" data-r="stop">Spiel für alle beenden</button>' : ''}`
        : `${isHost ? '<button type="button" class="settings-close" data-r="start">Karten geben</button>' : `<p class="room-wait" role="status">${cleanName(host?.name)} startet das Spiel.</p>`}
           <button type="button" class="room-back" data-r="cancel">Raum verlassen</button>`}`
    this.onCancel = this.onLeave
    const again = this.el.querySelector(key || '.settings-close')
    if (this.el.open && again && !again.disabled) again.focus()
  }

  async click (e) {
    const button = e.target.closest('button')
    if (!button) return
    if (button.dataset.seat) return this.onAct({ type: 'sit', seat: Number(button.dataset.seat) })
    const { r } = button.dataset
    if (r === 'cancel') this.onCancel()
    if (r === 'options') this.onOptions()
    if (r === 'start') this.onAct({ type: 'start' })
    if (r === 'back') this.hide()
    if (r === 'stop') { this.hide(); this.onAct({ type: 'stop' }) }
    if (r === 'copy') {
      const link = location.origin + location.pathname + location.hash
      try {
        await navigator.clipboard.writeText(link)
        button.textContent = 'Link kopiert'
      } catch { this.setError(`Kopieren ging nicht. Der Link: ${link}`) }
    }
  }
}
