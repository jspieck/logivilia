// The browser's side of a room (see server/rooms.js).
import { cleanName } from './names.js'

const API = new URL('api/rooms', document.baseURI).href
const store = (() => { try { localStorage.getItem('x'); return localStorage } catch { return null } })()

export const savedName = () => cleanName(store?.getItem('kartenspiele.name'))
export const saveName = name => { try { store?.setItem('kartenspiele.name', name) } catch { /* private mode */ } }
/** The seat in a room survives a reload. */
const tokenKey = code => `kartenspiele.room.${code}`
export const savedToken = code => store?.getItem(tokenKey(code)) || null
export const saveToken = (code, token) => {
  try { token ? store?.setItem(tokenKey(code), token) : store?.removeItem(tokenKey(code)) } catch { /* private mode */ }
}

const ERRORS = {
  'no-room': 'Diesen Raum gibt es nicht oder nicht mehr.',
  'room-full': 'In diesem Raum sind alle Plätze besetzt.',
  'name-taken': 'So heißt hier schon jemand.',
  name: 'Bitte gib einen Namen ein.',
  full: 'Im Moment sind alle Räume belegt. Versuch es später noch einmal.',
  'too-many': 'Das waren zu viele Versuche. Warte ein paar Minuten.',
  'too-many-people': 'Für drei Plätze sind zu viele Leute im Raum.',
  'already-called': 'Du hast in dieser Runde schon gemeldet.',
  'too-early': 'Melden geht erst nach dem ersten Stich.',
  'chat-fast': 'Das ging etwas schnell. Warte kurz.',
  offline: 'Der Server ist nicht erreichbar.'
}
export const errorText = code => ERRORS[code] || 'Das hat nicht geklappt.'

async function post (url, body, token) {
  let response, data
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body)
    })
    data = await response.json()
  } catch { throw new Error('offline') } // also when the site has no room server
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'server')
  return data
}

export const createRoom = (game, name, options) => post(API, { game, name, options })
export const joinRoom = (code, name) => post(`${API}/${code}/join`, { name })

/** Holds the connection to a room and opens it again whenever it breaks. */
export class RoomConnection {
  /** onEvent(event); onState('open' | 'lost' | 'gone') */
  constructor ({ code, token, onEvent, onState }) {
    Object.assign(this, { url: `${API}/${code}`, token, onEvent, onState, closed: false })
    this.listen()
  }

  send (action) { return post(`${this.url}/act`, action, this.token) }

  /** Connects anew at once, which brings the current state of the table. */
  refresh () {
    this.refreshing = true
    this.abort?.abort()
  }

  close () {
    this.closed = true
    this.abort?.abort()
    clearTimeout(this.retry)
    this.wakeUp?.()
  }

  async listen () {
    let wait = 800
    while (!this.closed) {
      try {
        this.abort = new AbortController()
        const response = await fetch(`${this.url}/events`, { headers: { Authorization: `Bearer ${this.token}` }, signal: this.abort.signal, cache: 'no-store' })
        if ([401, 404].includes(response.status)) { this.closed = true; return this.onState('gone') }
        if (!response.ok) throw new Error('refused')
        wait = 800
        this.refreshing = false
        this.onState('open')
        await this.read(response.body.getReader())
      } catch { /* tries again below */ }
      if (this.closed) return
      if (this.refreshing) { this.refreshing = false; continue }
      this.onState('lost')
      await new Promise(resolve => { this.wakeUp = resolve; this.retry = setTimeout(resolve, wait) })
      wait = Math.min(wait * 1.7, 10_000)
    }
  }

  async read (reader) {
    const decoder = new TextDecoder()
    let text = ''
    // The server says something at least every 20 seconds. Silence means that
    // the connection is dead, even if the browser has not noticed.
    let alarm
    const listenOn = () => { clearTimeout(alarm); alarm = setTimeout(() => this.abort.abort(), 50_000) }
    try {
      for (;;) {
        listenOn()
        const { done, value } = await reader.read()
        if (done) return
        text += decoder.decode(value, { stream: true })
        const parts = text.split('\n\n')
        text = parts.pop()
        for (const part of parts) if (part.startsWith('data: ') && !this.closed) this.onEvent(JSON.parse(part.slice(6)))
      }
    } finally { clearTimeout(alarm) }
  }
}
