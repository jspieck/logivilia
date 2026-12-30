// Private rooms: people with the code of a room play the same round.
// Adapted from ../fussball/server/rooms.js, which stays independent.
//
// roomsHandler() returns (req, res, next), which fits plain Node, Vite's
// development server and Express alike. It answers these addresses (at any
// base path) and passes on everything else:
//
//   POST …/api/rooms                { name, options } -> { code, token }
//   POST …/api/rooms/CODE/join      { name }          -> { code, token }
//   GET  …/api/rooms/CODE/events    server-sent events for the holder of the token
//   POST …/api/rooms/CODE/act       { type, … }       what a person does
//
// The token goes into the Authorization header, never into an address.
// Rooms live in memory, and each is also written to a small file (store.js).
// So a round goes on when the server is restarted or put online anew: the new
// process picks the room up from its file as soon as somebody asks for it.
import { randomBytes, randomInt } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { ActionError, Match } from '../src/core/match.js'
import { normalize } from '../src/core/options.js'
import { RoomStore } from './store.js'
import { cleanName, CODE_LETTERS, CODE_LENGTH } from '../src/net/names.js'

const SEATS = [0, 1, 2, 3]
const MINUTE = 60_000

const fail = (status, code) => { throw Object.assign(new Error(code), { status, code }) }
const secureRandom = () => randomInt(2 ** 40) / 2 ** 40

export class Rooms {
  /** pace: 0 leaves out the pauses in which browsers show a stroke (tests). folder: where rooms are kept, or null. */
  constructor ({ pace = 1, maxRooms = 300, awayAfter = 20_000, idle = 30 * MINUTE, random = secureRandom, now = Date.now, folder = null } = {}) {
    Object.assign(this, { pace, maxRooms, awayAfter, idle, random, now })
    this.id = randomBytes(6).toString('hex') // of this process: shows browsers that they talk to another one
    this.store = folder ? new RoomStore(folder, this.id) : null
    this.rooms = new Map()
    this.sweeper = setInterval(() => this.sweep(), MINUTE)
    this.sweeper.unref()
  }

  close () {
    clearInterval(this.sweeper)
    this.store?.flush()
    for (const room of [...this.rooms.values()]) this.drop(room, true)
  }

  // ---- Over a restart ------------------------------------------------------

  /** Writes a room down, in a moment. If another process has taken it over, it is given up here. */
  keep (room) {
    this.store?.save(room.code, () => (this.rooms.get(room.code) === room ? {
      at: this.now(),
      options: room.options,
      host: room.host,
      members: room.members.map(({ id, token, name, seat }) => ({ id, token, name, seat })),
      game: room.playing ? room.game.save() : null
    } : null), () => { if (this.rooms.get(room.code) === room) this.drop(room, true) })
  }

  /** A room that an earlier process has left behind, or null. */
  revive (code) {
    const data = this.store?.load(code)
    if (!data) return null
    if (!(this.now() - data.at < this.idle)) { this.store.remove(code); return null }
    const t = this.now()
    const room = { code, options: normalize(data.options, { room: true }), host: data.host, game: null, playing: false, usedAt: t, members: data.members.map(m => ({ ...m, streams: new Set(), awayTimer: null, leftAt: t })) }
    this.rooms.set(code, room)
    try {
      if (data.game) {
        room.playing = true
        room.game = this.newGame(room, emit => Match.restore(data.game, emit))
        room.game?.pause(true) // until the first one is back
        for (const m of room.members) { m.awayTimer = setTimeout(() => this.setAway(room, m, true), this.awayAfter); m.awayTimer.unref?.() }
      }
    } catch (error) {
      console.error('Minigolf: a saved round cannot go on:', error)
      room.playing = false
      room.game = null
    }
    console.log(`Minigolf: room taken over after a restart${room.playing ? ', round goes on' : ''}`)
    this.keep(room)
    return room
  }

  newGame (room, make) {
    let game = null
    game = make({
      random: this.random,
      pace: this.pace,
      emit: event => {
        if (!game || room.game !== game) return
        for (const m of room.members) for (const send of m.streams) send(event)
        if (event.type === 'over') this.endGame(room)
        else if (event.type !== 'aim') this.keep(room)
      },
      onError: error => { // the round is broken, but not the room, and least of all the server
        console.error('Minigolf: round ended by an error:', error)
        if (room.game === game) this.endGame(room)
      }
    })
    return game
  }

  // ---- Coming and going ----------------------------------------------------

  create ({ name, options }) {
    if (this.rooms.size >= this.maxRooms) fail(503, 'full')
    let code
    do code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('')
    while (this.rooms.has(code))
    const room = { code, options: normalize(options, { room: true }), members: [], host: null, game: null, playing: false, usedAt: this.now() }
    const member = this.addMember(room, name)
    room.host = member.id
    this.rooms.set(code, room)
    return { code, token: member.token }
  }

  join (code, { name }) {
    const room = this.find(code)
    const member = this.addMember(room, name)
    room.usedAt = this.now()
    // Someone who comes later takes over from a computer player, or watches until the next round.
    if (room.playing) room.game.setSeat(member.seat, { name: member.name, bot: false, away: true })
    this.tellRoom(room)
    return { code, token: member.token }
  }

  addMember (room, given) {
    const name = cleanName(given) || fail(400, 'name')
    if (room.members.some(m => m.name.toLowerCase() === name.toLowerCase())) fail(409, 'name-taken')
    const free = SEATS.filter(s => !room.members.some(m => m.seat === s))
    const seat = (room.playing ? free.find(s => room.game.seats[s]) : undefined) ?? free[0]
    if (seat === undefined) fail(409, 'room-full')
    const member = { id: randomBytes(6).toString('hex'), token: randomBytes(24).toString('base64url'), name, seat, streams: new Set(), awayTimer: null, leftAt: this.now() }
    room.members.push(member)
    return member
  }

  find (code) { return this.rooms.get(code) || this.revive(code) || fail(404, 'no-room') }
  member (room, token) { return room.members.find(m => m.token === token) || fail(401, 'not-a-member') }

  /** send(event) is called with everything this member may see; returns a function that ends it. */
  connect (room, member, send) {
    if (member.streams.size >= 4) fail(429, 'too-many')
    member.streams.add(send)
    clearTimeout(member.awayTimer)
    room.usedAt = this.now()
    this.tellRoom(room)
    if (room.playing) {
      room.game.pause(false)
      this.setAway(room, member, false)
      send(room.game.snapshot(this.seatIn(room, member)))
    }
    return () => {
      if (!member.streams.delete(send) || member.streams.size || !this.rooms.has(room.code) || !room.members.includes(member)) return
      member.leftAt = room.usedAt = this.now()
      this.tellRoom(room)
      if (room.playing && !this.watched(room)) room.game.pause(true)
      // A short interruption (reload, tunnel) should not cost anyone a stroke.
      member.awayTimer = setTimeout(() => this.setAway(room, member, true), this.awayAfter)
      member.awayTimer.unref?.()
    }
  }

  /** -1: only watching, because the round began without them. */
  seatIn (room, member) { return room.game.seats[member.seat] ? member.seat : -1 }

  watched (room) { return room.members.some(m => m.streams.size) }

  setAway (room, member, away) {
    if (!room.playing || !room.game.seats[member.seat] || room.game.seats[member.seat].away === away) return
    room.game.setSeat(member.seat, { away })
  }

  removeMember (room, member) {
    clearTimeout(member.awayTimer)
    room.members = room.members.filter(m => m !== member)
    if (!room.members.length) return this.drop(room)
    if (room.host === member.id) room.host = (room.members.find(m => m.streams.size) || room.members[0]).id
    if (room.playing) room.game.setSeat(member.seat, { name: null, bot: true, away: false })
    this.tellRoom(room)
  }

  /** keep: its file stays, for the next process. */
  drop (room, keep = false) {
    room.game?.close()
    room.playing = false
    for (const m of room.members) clearTimeout(m.awayTimer)
    this.rooms.delete(room.code)
    if (!keep) this.store?.remove(room.code)
    for (const m of room.members) for (const send of m.streams) send(null) // ends the streams
  }

  sweep () {
    const t = this.now()
    this.store?.tidy(this.idle)
    for (const room of [...this.rooms.values()]) {
      if (this.watched(room)) {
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
      case 'options':
        hostOnly(); inLobby()
        room.options = normalize(action.options, { room: true })
        return this.tellRoom(room)
      case 'sit': {
        inLobby()
        const { seat } = action
        if (!SEATS.includes(seat)) fail(400, 'invalid')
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
      case 'leave': return this.removeMember(room, member)
    }
    if (!room.playing) fail(409, 'not-now')
    room.game.pause(false) // after a restart, a stroke may come before its player's stream
    room.game.act(member.seat, action)
  }

  start (room) {
    let bots = room.options.bots
    const seats = SEATS.map(s => {
      const m = room.members.find(m => m.seat === s)
      if (m) return { name: m.name, bot: false, away: !m.streams.size }
      return bots-- > 0 ? { name: null, bot: true } : null
    })
    room.playing = true
    const game = room.game = this.newGame(room, how => new Match({ ...how, options: room.options, seats, room: true }))
    this.tellRoom(room)
    for (const m of room.members) for (const send of m.streams) send({ type: 'begin', seat: this.seatIn(room, m), options: game.options, tour: game.tour, seats: game.seatList() })
    game.start()
  }

  endGame (room) {
    room.game?.close()
    room.playing = false
    room.game = null
    this.tellRoom(room)
  }

  tellRoom (room) {
    this.keep(room)
    const members = room.members.map(m => ({ id: m.id, name: m.name, place: m.seat, online: m.streams.size > 0 }))
    for (const m of room.members) {
      const event = { type: 'room', code: room.code, you: m.id, host: room.host, playing: room.playing, options: room.options, members }
      for (const send of m.streams) send(event)
    }
  }
}

// ---- HTTP --------------------------------------------------------------------

const ROUTE = /\/api\/rooms(?:\/([A-Z0-9]{1,12})\/(join|events|act))?\/?$/
const MAX_BODY = 4096
const FOLDER = fileURLToPath(new URL('../.rooms', import.meta.url)) // not in git and not reachable from the web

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

export function roomsHandler (options = { folder: process.env.MINIGOLF_ROOMS || FOLDER }) {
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
      if (what === 'act') { rooms.act(room, member, await readBody(req)); return reply(200, { at: rooms.id }) }

      let end = null
      const send = event => { if (event) res.write(`data: ${JSON.stringify(event)}\n\n`); else res.end() }
      const open = () => res.headersSent || res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-store, no-transform',
        'X-Accel-Buffering': 'no' // nginx and Passenger: pass everything on at once
      })
      if (member.streams.size >= 4) fail(429, 'too-many')
      open()
      res.write(`data: ${JSON.stringify({ type: 'hello', at: rooms.id })}\n\n`)
      end = rooms.connect(room, member, send)
      // Keeps proxies from closing a quiet connection.
      const beat = setInterval(() => res.write(': beat\n\n'), 20_000)
      const stop = () => { clearInterval(beat); end?.(); end = null }
      res.on('close', stop)
      res.on('error', stop)
    } catch (error) {
      if (error instanceof ActionError) return reply(409, { error: error.message })
      if (error.status) return reply(error.status, { error: error.code })
      console.error('Minigolf rooms:', error)
      reply(500, { error: 'server' })
    }
  }
}
