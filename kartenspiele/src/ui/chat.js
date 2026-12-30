// Chat of a private room, only while a game is running. The server keeps the
// messages of the running game; with its end they are gone for everyone.
import './chat.css'
import { icon } from './suits.js'
import { CHAT_LENGTH } from '../net/names.js'

export class Chat {
  /** onSend(text) may reject with an error; onToggle(open); onUnread(number) */
  constructor (root, { onSend, onToggle, onUnread, errorText }) {
    Object.assign(this, { onToggle, onUnread })
    this.unread = 0
    root.insertAdjacentHTML('beforeend', `
      <aside class="chat" aria-label="Chat" hidden>
        <header>
          <h2>Chat</h2>
          <button type="button" class="icon-button" aria-label="Chat schließen">${icon('close')}</button>
        </header>
        <div class="chat-list" role="log" tabindex="0"></div>
        <p class="chat-error" role="alert" hidden></p>
        <form>
          <input name="text" maxlength="${CHAT_LENGTH}" autocomplete="off" aria-label="Nachricht" placeholder="Nachricht">
          <button aria-label="Senden">${icon('send')}</button>
        </form>
      </aside>`)
    this.el = root.querySelector('.chat')
    this.list = this.el.querySelector('.chat-list')
    this.error = this.el.querySelector('.chat-error')
    const input = this.el.querySelector('input')
    this.el.querySelector('header button').onclick = () => this.toggle(false)
    this.el.addEventListener('keydown', e => { if (e.key === 'Escape') this.toggle(false) })
    this.el.querySelector('form').onsubmit = async e => {
      e.preventDefault()
      const text = input.value.trim()
      if (!text) return
      input.value = ''
      this.fail('')
      try { await onSend(text) } catch (error) {
        this.fail(errorText(error.message))
        input.value ||= text // nothing that was written gets lost
      }
    }
    this.clear()
  }

  get open () { return !this.el.hidden }
  fail (text) { this.error.textContent = text; this.error.hidden = !text }

  toggle (on = !this.open) {
    if (on === this.open) return
    this.el.hidden = !on
    if (on) {
      this.setUnread(0)
      this.list.scrollTop = this.list.scrollHeight
      this.el.querySelector('input').focus()
    }
    this.onToggle(on)
  }

  setUnread (n) { this.unread = n; this.onUnread(n) }

  clear () {
    this.list.innerHTML = '<p class="chat-empty">Noch keine Nachrichten. Nach dem Spiel ist der Chat wieder leer.</p>'
    this.last = null
    this.fail('')
    this.setUnread(0)
  }

  /** { name, text, mine }; the text comes from other people and never becomes HTML. */
  add ({ name, text, mine }, isNew = true) {
    this.list.querySelector('.chat-empty')?.remove()
    const p = document.createElement('p')
    p.className = mine ? 'is-mine' : ''
    if (this.last !== name && !mine) {
      const b = document.createElement('b')
      b.textContent = name
      p.append(b)
    }
    this.last = mine ? null : name
    p.append(text)
    this.list.append(p)
    this.list.scrollTop = this.list.scrollHeight
    if (isNew && !mine && !this.open) this.setUnread(this.unread + 1)
  }
}
