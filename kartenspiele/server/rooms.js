// Private rooms: people with the code of a room play at the same table.
//
// roomsHandler() returns (req, res, next), which fits plain Node, Vite's
// development server and Express alike. It answers these addresses (at any
// base path) and passes on everything else:
//
//   POST …/api/rooms                { name, game, options } -> { code, token }
//   POST …/api/rooms/CODE/join      { name }           -> { code, token }
//   GET  …/api/rooms/CODE/events    server-sent events for the holder of the token
//   POST …/api/rooms/CODE/act       { type, … }        what a person does
//
// The token goes into the Authorization header, never into an address.
// Rooms live in memory: they end when the server restarts, and all requests
// of a room have to reach the same process.
import { randomBytes, randomInt } from 'node:crypto'
import { ActionError, fromView } from '../src/games/shared/engine.js'
import * as spades from '../src/games/spades/engine.js'
import * as hearts from '../src/games/hearts/engine.js'
import { normalize as spadesOptions } from '../src/games/spades/rules.js'
import { normalize as heartsOptions } from '../src/games/hearts/rules.js'
import { cleanName, cleanChat, CODE_LETTERS, CODE_LENGTH } from '../src/net/names.js'

/** The rules a room can be played by. */
const GAMES = new Map([
  ['spades', { Game: spades.Game, view: spades.view, normalize: spadesOptions }],
  ['hearts', { Game: hearts.Game, view: hearts.view, normalize: heartsOptions }]
])
const COMPUTERS = ['Emil', 'Nora', 'Ida', 'Oskar', 'Frieda']
const MINUTE = 60_000
const CHAT = { keep: 100, burst: 6, per: 10_000 } // messages per game; how many one person may send in how many ms
// About how long the table takes to show something (ms), so that computer
// players do not run ahead of what people see.
const PACE = { deal: 3900, pickup: 900, bid: 1100, passed: 3300, play: 850, trick: 2100, caught: 1500, accused: 1500, score: 1200 }

const fail = (status, code) => { throw Object.assign(new Error(code), { status, code }) }
const secureRandom = () => randomInt(2 ** 40) / 2 ** 40

export class Rooms {
  /** pace: 0 lets computer players act at once (tests). */
  constructor ({ pace = 1, maxRooms = 300, awayAfter = 20_000, idle = 30 * MINUTE, random = secureRandom, now = Date.now } = {}) {
    Object.assign(this, { pace, maxRooms, awayAfter, idle, random, now })
    this.rooms = new Map()
    this.sweeper = setInterval(() => this.sweep(), MINUTE)
    this.sweeper.unref()
  }

  close () {
    clearInterval(this.sweeper)
    for (const room of [...this.rooms.values()]) this.drop(room)
  }

  // ---- Coming and going ----------------------------------------------------

  /** `game`: which game the room is for; it stays the same as long as the room exists. */
  create ({ name, game = 'spades', options }) {
    const rules = GAMES.get(game) || fail(400, 'invalid')
    if (this.rooms.size >= this.maxRooms) fail(503, 'full')
    let code
    do code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('')
    while (this.rooms.has(code))
    const room = { code, gameId: game, rules, options: rules.normalize(options), members: [], chat: [], host: null, game: null, playing: false, timer: null, nextAt: 0, usedAt: this.now() }
    const member = this.addMember(room, name)
    room.host = member.id
    this.rooms.set(code, room)
    return { code, token: member.token }
  }

  join (code, { name }) {
    const room = this.find(code)
    const member = this.addMember(room, name)
    room.usedAt = this.now()
    // Someone who comes later takes over from a computer player.
    if (room.playing) room.game.setSeat(member.seat, { name: member.name, bot: false, auto: false, away: true })
    this.tellRoom(room)
    return { code, token: member.token }
  }

  addMember (room, given) {
    const name = cleanName(given) || fail(400, 'name')
    if (room.members.some(m => m.name.toLowerCase() === name.toLowerCase())) fail(409, 'name-taken')
    const seat = Array.from({ length: room.options.players }, (_, s) => s).find(s => !room.members.some(m => m.seat === s))
    if (seat === undefined) fail(409, 'room-full')
    const member = { id: randomBytes(6).toString('hex'), token: randomBytes(24).toString('base64url'), name, seat, streams: new Set(), said: [], awayTimer: null, leftAt: this.now() }
    room.members.push(member)
    return member
  }

  find (code) { return this.rooms.get(code) || fail(404, 'no-room') }
  member (room, token) { return room.members.find(m => m.token === token) || fail(401, 'not-a-member') }

  /** send(event) is called with everything this member may see; returns a function that ends it. */
  connect (room, member, send) {
    if (member.streams.size >= 4) fail(429, 'too-many')
    member.streams.add(send)
    clearTimeout(member.awayTimer)
    room.usedAt = this.now()
    this.tellRoom(room)
    if (room.playing) {
      send({ type: 'chats', messages: room.chat })
      send(room.game.snapshot(member.seat))
      this.setAway(room, member, false)
    }
    this.drive(room)
    return () => {
      if (!member.streams.delete(send) || member.streams.size) return
      member.leftAt = room.usedAt = this.now()
      this.tellRoom(room)
      // A short interruption (reload, tunnel) should not cost anyone a turn.
      member.awayTimer = setTimeout(() => { this.setAway(room, member, true); this.drive(room) }, this.awayAfter)
      member.awayTimer.unref?.()
    }
  }

  setAway (room, member, away) {
    if (!room.playing || Boolean(room.game.seats[member.seat].away) === away) return
    room.game.setSeat(member.seat, { away })
  }

  removeMember (room, member) {
    clearTimeout(member.awayTimer)
    room.members = room.members.filter(m => m !== member)
    if (!room.members.length) return this.drop(room)
    if (room.host === member.id) room.host = (room.members.find(m => m.streams.size) || room.members[0]).id
    this.tellRoom(room)
  }

  drop (room) {
    clearTimeout(room.timer)
    for (const m of room.members) clearTimeout(m.awayTimer)
    this.rooms.delete(room.code)
  }

  sweep () {
    const t = this.now()
    for (const room of [...this.rooms.values()]) {
      if (room.members.some(m => m.streams.size)) {
        // In the lobby, someone who is gone should not keep a seat.
        if (!room.playing) for (const m of room.members) if (!m.streams.size && t - m.leftAt > 3 * MINUTE) this.removeMember(room, m)
      } else if (t - room.usedAt > this.idle) this.drop(room)
    }
  }

  // ---- What people do ------------------------------------------------------

  act (room, member, action) {
    if (!action || typeof action !== 'object') fail(400, 'invalid')
    room.usedAt = this.now()
    const hostOnly = () => { if (room.host !== member.id) fail(403, 'host-only') }
    const inLobby = () => { if (room.playing) fail(409, 'not-now') }
    switch (action.type) {
      case 'options': {
        hostOnly(); inLobby()
        const options = room.rules.normalize(action.options)
        if (room.members.length > options.players) fail(409, 'too-many-people')
        room.options = options
        for (const m of room.members) {
          if (m.seat >= options.players) m.seat = Array.from({ length: options.players }, (_, s) => s).find(s => !room.members.some(x => x.seat === s))
        }
        return this.tellRoom(room)
      }
      case 'sit': {
        inLobby()
        const { seat } = action
        if (!Number.isInteger(seat) || seat < 0 || seat >= room.options.players) fail(400, 'invalid')
        const other = room.members.find(m => m.seat === seat)
        if (other === member) return
        if (other) { hostOnly(); other.seat = member.seat } // the host may swap places
        member.seat = seat
        return this.tellRoom(room)
      }
      case 'start': hostOnly(); inLobby(); return this.start(room)
      case 'stop':
        hostOnly()
        if (room.playing) this.endGame(room)
        return
      case 'leave':
        if (!room.playing) return this.removeMember(room, member)
        clearTimeout(member.awayTimer)
        this.setAway(room, member, true)
        return this.drive(room)
    }
    if (!room.playing) fail(409, 'not-now')
    const { game } = room
    if (action.type === 'chat') return this.say(room, member, action.text)
    if (action.type === 'auto') game.setSeat(member.seat, { auto: action.on === true })
    else game.act(member.seat, fromView(action, member.seat, game.n))
    this.drive(room)
  }

  /** A message to everyone in the room. It lives as long as the running game. */
  say (room, member, given) {
    const text = cleanChat(given) || fail(400, 'invalid')
    const now = this.now()
    member.said = member.said.filter(t => now - t < CHAT.per)
    if (member.said.length >= CHAT.burst) fail(429, 'chat-fast')
    member.said.push(now)
    const message = { from: member.id, name: member.name, text }
    room.chat = [...room.chat, message].slice(-CHAT.keep)
    for (const m of room.members) for (const send of m.streams) send({ type: 'chat', message })
  }

  start (room) {
    const { Game, view } = room.rules
    const free = COMPUTERS.filter(name => !room.members.some(m => m.name.toLowerCase() === name.toLowerCase()))
    const seats = Array.from({ length: room.options.players }, (_, s) => {
      const m = room.members.find(m => m.seat === s)
      return m ? { name: m.name, bot: false, away: !m.streams.size } : { name: free.shift(), bot: true }
    })
    room.playing = true
    room.nextAt = 0
    const game = room.game = new Game({ options: room.options, seats, random: this.random, emit: event => {
      if (room.game !== game) return
      room.nextAt = Math.max(this.now(), room.nextAt) + (PACE[event.type] || 0) * this.pace
      for (const m of room.members) for (const send of m.streams) send(view(event, m.seat, game.n))
      if (event.type === 'wait' && event.phase === 'over') this.endGame(room)
    } })
    this.tellRoom(room)
    for (const m of room.members) for (const send of m.streams) send(game.snapshot(m.seat))
    game.start()
    this.drive(room)
  }

  endGame (room) {
    clearTimeout(room.timer)
    room.playing = false
    room.game = null
    room.chat = []
    this.tellRoom(room)
  }

  /** Lets computer seats act, one step after another, as long as someone is watching. */
  drive (room) {
    clearTimeout(room.timer)
    const { game } = room
    if (!room.playing || !room.members.some(m => m.streams.size) || !game.waiting.some(s => game.isComputer(s))) return
    // With nobody to read the score, the next round still waits a little.
    const pause = game.phase === 'result' && game.waiting.every(s => game.isComputer(s)) ? 2500 * this.pace : 0
    room.timer = setTimeout(() => {
      try {
        game.botStep()
      } catch (error) {
        console.error('Card room stopped:', error)
        if (room.game === game) this.endGame(room)
        return
      }
      this.drive(room)
    }, Math.max(0, room.nextAt - this.now()) + pause)
  }

  tellRoom (room) {
    const members = room.members.map(m => ({ id: m.id, name: m.name, place: m.seat, online: m.streams.size > 0 }))
    for (const m of room.members) {
      const event = { type: 'room', code: room.code, game: room.gameId, you: m.id, host: room.host, playing: room.playing, options: room.options, members }
      for (const send of m.streams) send(event)
    }
  }
}

// ---- HTTP --------------------------------------------------------------------

const ROUTE = /\/api\/rooms(?:\/([A-Z0-9]{1,12})\/(join|events|act))?\/?$/
const MAX_BODY = 4096

async function readBody (req) {
  if (req.body !== undefined) return req.body // Express has read it already
  let text = ''
  for await (const chunk of req) {
    text += chunk
    if (text.length > MAX_BODY) fail(413, 'too-large')
  }
  try { return JSON.parse(text || '{}') } catch { fail(400, 'invalid') }
}

/** At most `max` tries per address in ten minutes. */
function limiter (max) {
  let seen = new Map(), since = Date.now()
  return key => {
    if (Date.now() - since > 10 * MINUTE) { seen = new Map(); since = Date.now() }
    const n = (seen.get(key) || 0) + 1
    seen.set(key, n)
    if (n > max) fail(429, 'too-many')
  }
}

export function roomsHandler (options) {
  const rooms = options instanceof Rooms ? options : new Rooms(options)
  const mayCreate = limiter(40)
  const mayJoin = limiter(120) // also slows down guessing codes

  return async function handle (req, res, next) {
    const path = (req.originalUrl || req.url).split('?')[0]
    const route = ROUTE.exec(path)
    if (!route) return next ? next() : void res.writeHead(404).end()
    const [, code, what] = route
    const reply = (status, body) => {
      if (res.headersSent) return
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(body))
    }
    try {
      if (req.method !== (what === 'events' ? 'GET' : 'POST')) fail(405, 'method')
      const from = req.ip || req.socket.remoteAddress
      if (!code) { mayCreate(from); return reply(201, rooms.create(await readBody(req) || {})) }
      if (what === 'join') { mayJoin(from); return reply(200, rooms.join(code, await readBody(req) || {})) }
      const room = rooms.find(code)
      const member = rooms.member(room, (req.headers.authorization || '').replace(/^Bearer /, ''))
      if (what === 'act') { rooms.act(room, member, await readBody(req)); return reply(200, {}) }

      let end = null
      const send = event => { res.write(`data: ${JSON.stringify(event)}\n\n`) }
      const open = () => res.headersSent || res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-store, no-transform',
        'X-Accel-Buffering': 'no' // nginx and Passenger: pass everything on at once
      })
      if (member.streams.size >= 4) fail(429, 'too-many')
      open()
      res.write(': hello\n\n')
      end = rooms.connect(room, member, send)
      // Keeps proxies from closing a quiet connection.
      const beat = setInterval(() => res.write(': beat\n\n'), 20_000)
      const stop = () => { clearInterval(beat); end?.(); end = null }
      res.on('close', stop)
      res.on('error', stop)
    } catch (error) {
      if (error instanceof ActionError) return reply(409, { error: error.message })
      if (error.status) return reply(error.status, { error: error.code })
      console.error('Card rooms:', error)
      reply(500, { error: 'server' })
    }
  }
}
