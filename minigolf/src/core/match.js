// The course of a game: turns, strokes, penalties, scorecard, the end. It has
// no screen and no network. On the server it belongs to a room, in the page to
// a game alone. Everything goes out as events; everyone may see all of them.
//
// Seats are the four animals (see scene/figures.js); null: nobody plays there.
import { COURSES } from '../courses/courses.js'
import { GUIDES } from '../courses/guides.js'
import { compile } from './course.js'
import { think, roughGuide } from './bots.js'
import { record, tidy, RATE } from './track.js'
import { Race } from './race.js'
import { normalize, tourOf } from './options.js'

export class ActionError extends Error {}

const AFTER = 0.55, AFTER_IN = 1.9 // pause after a stroke, seconds
const CARD = 25 // seconds until the next course starts by itself (with a time limit)
const LAG = 1.5 // seconds a browser's clock may be off
const SLICE = 7 // milliseconds a computer player thinks at a stretch

const realClock = { now: () => Date.now(), set: (fn, ms) => setTimeout(fn, ms), clear: id => clearTimeout(id) }
const compiled = new Map()
const courseOf = i => { if (!compiled.has(i)) compiled.set(i, compile(COURSES[i])); return compiled.get(i) }

export class Match {
  /** seats: four of null or { name, bot, away }; pace 0: no pauses (tests). */
  constructor ({ options, seats, emit, random = Math.random, clock = realClock, pace = 1, room = false, onError = null }) {
    this.onError = onError
    Object.assign(this, { options: normalize(options, { room }), seats: seats.map(s => (s ? { away: false, ...s } : null)), emit, random, clock, pace })
    this.tour = tourOf(this.options, random)
    this.scores = this.seats.map(s => (s ? [] : null))
    this.index = -1
    this.no = 0
    this.phase = 'new'
    this.timers = new Map()
    this.paused = false
    this.epoch = 0
  }

  get order () { return [0, 1, 2, 3].filter(i => this.seats[i]) }
  human (i) { const s = this.seats[i]; return Boolean(s && !s.bot && !s.away) }
  seatList () { return this.seats.map(s => s && { name: s.name, computer: Boolean(s.bot), away: Boolean(s.away) }) }

  setSeat (i, change) {
    if (!this.seats[i]) return
    const before = this.human(i)
    Object.assign(this.seats[i], change)
    this.emit({ type: 'seats', seats: this.seatList() })
    if (this.phase === 'aim' && this.turn === i && this.human(i) !== before) this.beginTurn(this.note, true)
    if (this.phase === 'race' && this.human(i) !== before) this.race.callBot(i)
    if (this.phase === 'card') { this.emit({ type: 'ready', ready: this.shownReady() }); this.nextIfReady() }
  }

  // ---- Time ----------------------------------------------------------------------

  after (name, ms, fn) {
    this.stopTimer(name)
    const t = { fn, at: this.clock.now() + ms, id: null, left: ms }
    this.timers.set(name, t)
    if (!this.paused) this.arm(name, t)
  }
  arm (name, t) {
    t.id = this.clock.set(() => {
      this.timers.delete(name)
      if (!this.onError) return t.fn()
      try { t.fn() } catch (error) { this.onError(error) } // one broken round must not take the server along
    }, t.left)
    t.id?.unref?.()
  }
  stopTimer (name) {
    const t = this.timers.get(name)
    if (t) this.clock.clear(t.id)
    this.timers.delete(name)
  }

  /** Stops everything, for example while nobody is connected. */
  pause (on) {
    if (on === this.paused) return
    if (on) this.frozen = this.time()
    this.paused = on
    if (!on) this.setTime(this.frozen)
    for (const [name, t] of this.timers) {
      if (on) { this.clock.clear(t.id); t.left = Math.max(0, t.at - this.clock.now()) } else { t.at = this.clock.now() + t.left; this.arm(name, t) }
    }
    if (['aim', 'race'].includes(this.phase)) this.emit({ type: 'clock', left: this.timeLeft(), time: this.time(), paused: on })
  }

  timeLeft () {
    const t = this.timers.get(this.phase === 'race' ? 'late' : 'deadline')
    return t ? Math.max(0, this.paused ? t.left : t.at - this.clock.now()) : null
  }

  /** Time of the course's moving parts, in seconds. Every stroke carries it along. */
  time () { return this.paused ? this.frozen : (this.clock.now() - this.epoch) / 1000 }
  setTime (t) { this.epoch = this.clock.now() - t * 1000 }

  close () { this.closed = true; for (const name of [...this.timers.keys()]) this.stopTimer(name) }

  // ---- Courses and turns -------------------------------------------------------------

  start () { this.nextCourse() }

  nextCourse () {
    this.index++
    this.number = this.tour[this.index]
    this.course = COURSES[this.number]
    this.C = courseOf(this.number)
    this.balls = this.seats.map(s => (s ? { on: false, done: false, strokes: 0, x: this.C.tee.x, y: this.C.tee.y, keys: [] } : null))
    this.setTime(0)
    const { order } = this
    this.lead = order[this.index % order.length] // somebody else begins every time
    this.turn = this.lead
    this.emit({ type: 'course', index: this.index, number: this.number, scores: this.scores })
    if (this.options.turns === 'zugleich') { this.phase = 'race'; this.stopTimer('deadline'); this.race = new Race(this); this.balls = this.race.balls; return this.race.start() }
    this.beginTurn('course')
  }

  /** Balls as the screens need them: null, or [x, y, keys, strokes, done, on the course]. */
  shownBalls () { return this.phase === 'race' ? this.race.shown() : this.balls.map(b => b && [b.x, b.y, b.keys, b.strokes, b.done, b.on]) }

  beginTurn (note = null, again = false) {
    this.phase = 'aim'
    this.note = note
    if (!again) this.no++
    this.stopTimer('bot')
    const person = this.human(this.turn)
    if (person && this.options.time) this.after('deadline', this.options.time * 1000, () => this.botTurn('timeout'))
    else this.stopTimer('deadline')
    this.emit({ type: 'turn', no: this.no, seat: this.turn, balls: this.shownBalls(), left: this.timeLeft(), time: this.time(), note })
    if (!person) this.after('bot', 350 * this.pace, () => this.botTurn())
  }

  /** The computer strikes: for a computer player, or for someone who is gone or too slow. */
  botTurn (note = null) {
    if (this.phase !== 'aim') return
    const { no } = this, on = this.onCourse(), ready = this.time() + (this.pace ? 0.5 : 0)
    const guide = GUIDES[this.course.id]?.guide || (this.C.rough ||= roughGuide(this.C))
    const idea = think(this.C, guide, on, on.findIndex(b => b.seat === this.turn), { level: this.options.level, bump: this.options.bump, now: ready, rnd: this.random })
    this.thinking = no
    const work = () => {
      if (this.no !== no || this.phase !== 'aim' || (note !== 'timeout' && this.human(this.turn))) return
      const until = performance.now() + (this.pace ? SLICE : 1e9)
      let step
      do step = idea.next(); while (!step.done && performance.now() < until)
      if (!step.done) return this.after('bot', 1, work)
      const stroke = step.value, wait = this.C.moving ? stroke.at - this.time() : ready + 0.25 - this.time()
      this.after('bot', Math.max(0, wait) * 1000 * this.pace, () => {
        if (this.no !== no || this.phase !== 'aim') return
        this.strike({ ...stroke, at: this.C.moving && this.pace ? this.time() : stroke.at }, note)
      })
    }
    work()
  }

  /** Balls that take part: all on the course, and the one on the tee whose turn it is. */
  onCourse () { return this.balls.flatMap((b, seat) => (b && !b.done && (b.on || seat === this.turn) ? [{ seat, x: b.x, y: b.y, keys: b.keys }] : [])) }

  act (seat, action) {
    if (!Number.isInteger(seat) || !this.human(seat)) throw new ActionError('not-now')
    if (action.type === 'next') {
      if (this.phase !== 'card') throw new ActionError('not-now')
      this.ready[seat] = true
      this.emit({ type: 'ready', ready: this.shownReady() })
      return this.nextIfReady()
    }
    if (this.phase === 'race') {
      const { angle, power } = action
      if (action.type !== 'stroke' || !Number.isFinite(angle) || !Number.isFinite(power) || power < 0.02 || power > 1) throw new ActionError('invalid')
      if (!this.race.act(seat, action)) throw new ActionError('not-now')
      return
    }
    if (action.type === 'stroke' && this.last?.no === action.no && this.last.seat === seat) return // sent twice, because the answer got lost
    if (this.phase !== 'aim' || this.turn !== seat || action.no !== this.no) throw new ActionError('not-now')
    const { angle, power, at } = action
    if (action.type === 'aim') { // the others see where someone is aiming
      if (power !== 0 && !(Number.isFinite(angle) && Number.isFinite(power))) throw new ActionError('invalid')
      return this.emit({ type: 'aim', no: this.no, seat, angle: angle || 0, power: Math.min(1, Math.max(0, power)) })
    }
    if (action.type !== 'stroke' || !Number.isFinite(angle) || !Number.isFinite(power) || power < 0.02 || power > 1) throw new ActionError('invalid')
    const now = this.time()
    this.strike({ angle, power, at: Number.isFinite(at) && at >= 0 && Math.abs(at - now) < LAG ? at : now })
  }

  strike ({ angle, power, at }, note = null) {
    const stroke = tidy({ angle, power, at })
    this.stopTimer('deadline')
    this.stopTimer('bot')
    this.phase = 'run'
    this.setTime(stroke.at)
    const me = this.balls[this.turn], { limit } = this.course
    const { track, hits, ends } = record(this.C, this.onCourse(), this.turn, stroke, { bump: this.options.bump })
    me.on = true
    me.strokes++
    let what = 'rest'
    const others = [] // balls of others that fell into the hole or came back
    for (const e of ends) {
      const b = this.balls[e.seat], own = e.seat === this.turn
      if (e.state === 'rest') Object.assign(b, { x: e.x, y: e.y, keys: e.keys })
      else if (e.state === 'in') { b.done = true; if (!own) others.push([e.seat, 'in']) } else if (own && e.state !== 'lost') me.strokes++ // a penalty stroke, and back
      else if (!own) others.push([e.seat, 'back'])
      if (own) what = e.state
    }
    if (what === 'in') me.done = true
    else if (me.strokes >= limit) { me.done = true; me.strokes = limit + 1; me.on = false; what = what === 'rest' || what === 'lost' ? 'limit' : `${what}-limit` }
    this.last = { type: 'stroke', no: this.no, seat: this.turn, stroke, track, hits, what, others, note, balls: this.shownBalls() }
    this.ranAt = this.clock.now()
    this.emit(this.last)
    const seconds = (track.n - 1) / RATE + (what === 'rest' && !others.length ? AFTER : AFTER_IN)
    this.after('next', seconds * 1000 * this.pace, () => this.settle())
  }

  settle () {
    const { order } = this, open = order.filter(i => !this.balls[i].done)
    if (!open.length) return this.finishCourse()
    if (this.options.turns === 'reihum' || this.balls[this.turn].done) {
      const from = order.indexOf(this.turn)
      this.turn = [...order.slice(from + 1), ...order.slice(0, from + 1)].find(i => !this.balls[i].done)
    }
    this.beginTurn()
  }

  // ---- Scorecard ------------------------------------------------------------------------

  finishCourse () {
    for (const i of this.order) this.scores[i].push(this.balls[i].strokes)
    const late = this.options.turns === 'zugleich' ? { late: this.race.out, extra: this.options.late } : {}
    if (this.index === this.tour.length - 1) return this.finish(late)
    this.phase = 'card'
    this.ready = [false, false, false, false]
    if (this.options.time) this.after('deadline', CARD * 1000, () => this.nextCourse())
    this.emit({ type: 'card', index: this.index, scores: this.scores, ready: this.shownReady(), left: this.timeLeft(), ...late })
    this.nextIfReady()
  }
  shownReady () { return this.seats.map((s, i) => Boolean(s) && (!this.human(i) || this.ready[i])) }
  nextIfReady () {
    const people = this.order.filter(i => this.human(i))
    // Without anybody watching (tests, or everyone is gone for a moment) it goes on by itself.
    if (people.every(i => this.ready[i])) { this.stopTimer('deadline'); this.after('card', people.length ? 0 : 1500 * this.pace, () => this.nextCourse()) } else this.stopTimer('card')
  }

  finish (more = {}) {
    this.phase = 'over'
    this.close()
    this.emit({ type: 'over', index: this.index, ...this.result(), ...more })
  }
  /** Fewest strokes win; equal ones share the place. */
  result () {
    const total = this.scores.map(l => l && l.reduce((a, b) => a + b, 0)), best = Math.min(...total.filter(v => v !== null))
    return { scores: this.scores, total, winners: this.order.filter(i => total[i] === best) }
  }

  /** Everything there is to know right now, for joining in and after a reload. seat -1: only watching. */
  snapshot (seat) {
    return {
      type: 'snapshot', seat, options: this.options, tour: this.tour, seats: this.seatList(), phase: this.phase,
      index: this.index, number: this.number, no: this.no, turn: this.turn, balls: this.balls ? this.shownBalls() : null, scores: this.scores,
      left: this.timeLeft(), time: this.index >= 0 ? this.time() : 0, note: this.note, ready: this.phase === 'card' ? this.shownReady() : null,
      race: this.phase === 'race' ? this.race.snapshot() : null,
      stroke: this.phase === 'run' ? { ...this.last, since: (this.clock.now() - this.ranAt) / 1000 } : null
    }
  }

  // ---- Over a restart of the server ----------------------------------------------------------

  save () {
    const { options, seats, tour, scores, index, no, phase, turn, lead, note, ready } = this
    return { options, seats, tour, scores, index, no, phase, turn, lead, note, ready, last: this.last && { no: this.last.no, seat: this.last.seat }, balls: phase === 'race' ? this.race.save() : this.balls, time: this.time(), left: this.timeLeft() }
  }

  /** Goes on with what save() gave. A stroke that was under way has already been counted. */
  static restore (data, how) {
    const m = new Match({ ...how, options: data.options, seats: data.seats, room: true })
    const { tour, scores, index, no, turn, lead, note, ready, balls, last } = data
    Object.assign(m, { tour, scores, index, no, turn, lead, note, ready, balls, last, number: tour[index] })
    m.course = COURSES[m.number]
    m.C = courseOf(m.number)
    m.setTime(data.time)
    m.phase = data.phase
    if (data.phase === 'aim') m.beginTurn(note, true)
    else if (data.phase === 'run') m.settle()
    else if (data.phase === 'card') {
      if (m.options.time) m.after('deadline', data.left ?? CARD * 1000, () => m.nextCourse())
      m.nextIfReady()
    } else if (data.phase === 'race') {
      m.race = new Race(m, balls)
      if (data.left !== null) m.after('late', data.left, () => { m.race.up = true; m.race.check() })
      m.race.start()
    }
    return m
  }
}
