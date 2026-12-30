// The browser's side of a room (see server/rooms.js).
import { cleanName } from './names.js'

const API = new URL('api/rooms', document.baseURI).href
const store = (() => { try { localStorage.getItem('x'); return localStorage } catch { return null } })()

export const savedName = () => cleanName(store?.getItem('minigolf.name'))
export const saveName = name => { try { store?.setItem('minigolf.name', name) } catch { /* private mode */ } }
/** The seat in a room survives a reload. */
const tokenKey = code => `minigolf.room.${code}`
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
  'host-only': 'Das kann nur, wer den Raum eröffnet hat.',
  'not-now': 'Dafür ist es gerade zu spät.',
  offline: 'Der Server ist nicht erreichbar.'
}
export const errorText = code => ERRORS[code] || 'Das hat nicht geklappt.'

async function post (url, body, token) {
  let response, data
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000)
    })
    data = await response.json()
  } catch { throw new Error('offline') } // also when the site has no room server
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'server')
  return data
}

export const createRoom = (name, options) => post(API, { name, options })
export const joinRoom = (code, name) => post(`${API}/${code}/join`, { name })

const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
/** What may be over in a moment: the network is gone, or the server is just restarting. */
const PASSING = ['offline', 'server', 'no-room', 'not-a-member']
const TRIES = [400, 800, 1500, 2500, 4000, 6000]

/** Holds the connection to a room and opens it again whenever it breaks. */
export class RoomConnection {
  /** onEvent(event); onState('open' | 'lost' | 'gone') */
  constructor ({ code, token, onEvent, onState }) {
    Object.assign(this, { url: `${API}/${code}`, token, onEvent, onState, closed: false, server: null, missing: 0 })
    this.listen()
  }

  /** Tries again for a while. The server counts a stroke only once, however often it comes. */
  async send (action) {
    for (let i = 0; ; i++) {
      try {
        const { at } = await post(`${this.url}/act`, action, this.token)
        // After a restart the old process may still hold this browser's stream.
        if (at && this.server && at !== this.server) this.refresh()
        return
      } catch (error) {
        if (this.closed || action.type === 'leave' || i === TRIES.length || !PASSING.includes(error.message)) throw error
        await pause(TRIES[i])
      }
    }
  }

  /** Connects anew at once, which brings the current state of the game. */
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
        if ([401, 404].includes(response.status)) {
          // Not at once the end: a server that is just starting may not know the room yet.
          if (++this.missing > (this.server ? 6 : 1)) { this.closed = true; return this.onState('gone') }
          wait = Math.min(wait, 3000)
        } else this.missing = 0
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
        for (const part of parts) if (part.startsWith('data: ') && !this.closed) {
          const event = JSON.parse(part.slice(6))
          if (event.type === 'hello') this.server = event.at
          else this.onEvent(event)
        }
      }
    } finally { clearTimeout(alarm) }
  }
}
