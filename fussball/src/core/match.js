// The course of a game: planning, running, goals, the end. It has no screen
// and no network. On the server it belongs to a room, in the page to a game
// against the computer. Everything goes out as events; view() decides what of
// an event a seat may see.
//
// Seats are the four figures: 0 Fuchs, 1 Hase (team 0), 2 Dachs, 3 Frosch (team 1).
import { kickoff, cleanPlan, teamOf, mate } from './sim.js'
import { choose } from './bots.js'
import { record, fold } from './track.js'
import { normalize } from './options.js'

export class ActionError extends Error {}

export const WIND = 0.9 // seconds the keys turn before everyone runs
const AFTER = 0.45, AFTER_GOAL = 2.6 // pause after a move
const DRY = 10 // moves without a goal until there is a new kick-off
const STUCK = 4 // moves in which the ball hardly moves, likewise
const EXTRA = 12 // moves of "next goal wins" before it is a draw
export const moveLimit = options => 10 + options.goals * 10

/** What a seat may see of an event; null: nothing. */
export function view (event, seat) {
  if (event.type === 'draft' && teamOf(event.figure) !== teamOf(seat)) return null
  return event
}

const realClock = { now: () => Date.now(), set: (fn, ms) => setTimeout(fn, ms), clear: id => clearTimeout(id) }

export class Match {
  /** seats: four of { name, bot, away }; pace 0: no pauses (tests). */
  constructor ({ options, seats, emit, random = Math.random, clock = realClock, pace = 1 }) {
    Object.assign(this, { options: normalize(options), seats: seats.map(s => ({ away: false, ...s })), emit, random, clock, pace })
    this.score = [0, 0]
    this.state = kickoff()
    this.plans = [null, null, null, null]
    this.ready = [false, false, false, false]
    this.phase = 'new'
    this.no = 0
    this.dry = this.still = this.extra = 0
    this.timers = new Map()
    this.paused = false
  }

  // ---- Who leads whom --------------------------------------------------------

  human (i) { return !this.seats[i].bot && !this.seats[i].away }
  /** Seat of the person who plans for this figure, or -1 for the computer. */
  leader (i) {
    if (this.human(i)) return i
    return this.options.both && this.human(mate(i)) ? mate(i) : -1
  }
  people () { return [0, 1, 2, 3].filter(i => this.human(i)) }
  seatList () { return this.seats.map((s, i) => ({ name: s.name, computer: Boolean(s.bot), away: Boolean(s.away), leader: this.leader(i) })) }

  setSeat (i, change) {
    const before = this.human(i)
    Object.assign(this.seats[i], change)
    if (this.human(i) !== before) this.ready[i] = false
    this.emit({ type: 'seats', seats: this.seatList() })
    if (this.phase !== 'plan') return
    this.emit({ type: 'ready', ready: this.shownReady() })
    this.thinkSoon()
    this.goIfReady()
  }

  // ---- Time --------------------------------------------------------------------

  after (name, ms, fn) {
    this.stopTimer(name)
    const t = { fn, at: this.clock.now() + ms, id: null, left: ms }
    this.timers.set(name, t)
    if (!this.paused) this.arm(name, t)
  }
  arm (name, t) {
    t.id = this.clock.set(() => { this.timers.delete(name); t.fn() }, t.left)
    t.id?.unref?.()
  }
  stopTimer (name) {
    const t = this.timers.get(name)
    if (t) this.clock.clear(t.id)
    this.timers.delete(name)
  }

  /** Stops all clocks, for example while nobody is connected. */
  pause (on) {
    if (on === this.paused) return
    this.paused = on
    for (const [name, t] of this.timers) {
      if (on) { this.clock.clear(t.id); t.left = Math.max(0, t.at - this.clock.now()) } else { t.at = this.clock.now() + t.left; this.arm(name, t) }
    }
    if (this.phase === 'plan') this.emit({ type: 'clock', left: this.timeLeft(), paused: on })
  }

  timeLeft () {
    const t = this.timers.get('deadline')
    return t ? Math.max(0, this.paused ? t.left : t.at - this.clock.now()) : null
  }

  close () { for (const name of [...this.timers.keys()]) this.stopTimer(name) }

  // ---- Planning ------------------------------------------------------------------

  start () { this.nextMove('kickoff') }

  nextMove (note = null) {
    this.no++
    this.phase = 'plan'
    this.plans = [null, null, null, null]
    this.ready = [false, false, false, false]
    this.note = note
    if (this.options.time) this.after('deadline', this.options.time * 1000, () => this.go())
    this.emit({ type: 'plan', no: this.no, state: fold(this.state), score: [...this.score], left: this.timeLeft(), ready: this.shownReady(), note })
    this.thinkSoon(700)
  }

  shownReady () { return this.ready.map((r, i) => (this.leader(i) < 0 ? true : this.ready[this.leader(i)])) }

  act (seat, action) {
    if (!Number.isInteger(seat) || !this.human(seat)) throw new ActionError('not-now')
    if (this.phase !== 'plan' || action.no !== this.no) throw new ActionError('not-now')
    if (action.type === 'draft') {
      if (this.ready[seat]) throw new ActionError('not-now')
      return this.draft(seat, action.figure, action.plan)
    }
    if (action.type !== 'ready') throw new ActionError('invalid')
    // The last arrows come along, so none is lost on the way.
    if (!this.ready[seat] && Array.isArray(action.plans)) action.plans.slice(0, 4).forEach((p, i) => { if (this.leader(i) === seat) this.draft(seat, i, p) })
    const on = action.on !== false
    if (this.ready[seat] === on) return
    this.ready[seat] = on
    this.emit({ type: 'ready', ready: this.shownReady() })
    this.goIfReady()
  }

  draft (seat, figure, given) {
    if (![0, 1, 2, 3].includes(figure) || this.leader(figure) !== seat) throw new ActionError('invalid')
    const plan = cleanPlan(given)
    if (JSON.stringify(plan) === JSON.stringify(this.plans[figure])) return
    this.plans[figure] = plan
    this.emit({ type: 'draft', figure, plan })
    if (this.leader(mate(figure)) < 0) this.thinkSoon()
  }

  goIfReady () {
    const people = this.people()
    if (people.length && people.every(i => this.ready[i])) this.go()
  }

  // ---- Computer players -------------------------------------------------------------

  /** A computer partner shows its arrow and reacts to the arrow of its person. */
  thinkSoon (ms = 550) {
    for (const i of [0, 1, 2, 3]) {
      if (this.leader(i) >= 0 || this.leader(mate(i)) < 0) { this.stopTimer(`think${i}`); continue }
      if (this.ready[this.leader(mate(i))]) continue // agreed: nothing changes any more
      this.after(`think${i}`, ms * this.pace, () => this.think(i))
    }
  }

  think (i) {
    if (this.phase !== 'plan' || this.leader(i) >= 0) return
    const keep = [null, null, null, null]
    keep[i] = this.plans[i]
    const plan = choose(this.state, [i], { level: this.options.level, partner: this.plans[mate(i)], keep: this.plans[i] ? keep : null, rnd: this.random })[i]
    if (JSON.stringify(plan) === JSON.stringify(this.plans[i])) return
    this.plans[i] = plan
    this.emit({ type: 'draft', figure: i, plan })
  }

  /** Computer players without a person at their side decide at the last moment. */
  computersDecide () {
    for (const pair of [[0, 1], [2, 3]]) {
      const free = pair.filter(i => this.leader(i) < 0)
      if (free.length === 2) {
        const p = choose(this.state, pair, { level: this.options.level, rnd: this.random })
        for (const i of pair) this.plans[i] = p[i]
      } else if (free.length && this.timers.has(`think${free[0]}`) && !this.plans[free[0]]) this.think(free[0])
    }
  }

  // ---- Running -------------------------------------------------------------------------

  go () {
    if (this.phase !== 'plan') return
    this.stopTimer('deadline')
    this.computersDecide()
    for (let i = 0; i < 4; i++) this.stopTimer(`think${i}`)
    this.phase = 'run'
    const { track, hits, goal, state } = record(this.state, this.plans)
    const from = this.state.ball
    this.still = Math.hypot(state.ball.x - from.x, state.ball.y - from.y) < 1 ? this.still + 1 : 0
    this.dry++
    this.state = state
    if (goal !== null) this.score[goal]++
    this.lastRun = { type: 'run', no: this.no, plans: this.plans, track, hits, goal, score: [...this.score] }
    this.ranAt = this.clock.now()
    this.emit(this.lastRun)
    const seconds = WIND + (track.n - 1) / 60 + (goal === null ? AFTER : AFTER_GOAL)
    this.after('next', seconds * 1000 * this.pace, () => this.settle(goal))
  }

  settle (goal) {
    const { goals } = this.options, [a, b] = this.score
    if (goal !== null) { this.state = kickoff(); this.dry = this.still = 0 }
    if (Math.max(a, b) >= goals) return this.finish(a > b ? 0 : 1, 'goals')
    // A game always ends: after many moves the lead decides, at a tie the next goal.
    if (this.no >= moveLimit(this.options)) {
      if (a !== b) return this.finish(a > b ? 0 : 1, 'limit')
      if (this.extra++ >= EXTRA) return this.finish(null, 'limit')
      if (this.extra === 1) return this.nextMove('golden')
    }
    if (goal !== null) return this.nextMove('kickoff')
    if (this.dry >= DRY || this.still >= STUCK) {
      const note = this.still >= STUCK ? 'stuck' : 'dry'
      this.state = kickoff()
      this.dry = this.still = 0
      return this.nextMove(note)
    }
    this.nextMove()
  }

  finish (winner, reason) {
    this.phase = 'over'
    this.close()
    this.winner = winner
    this.emit({ type: 'over', winner, reason, score: [...this.score], moves: this.no })
  }

  /** Everything a seat may know right now, for joining in and after a reload. */
  snapshot (seat) {
    const own = this.plans.map((p, i) => (this.phase === 'plan' && teamOf(i) === teamOf(seat) ? p : null))
    return {
      type: 'snapshot', seat, options: this.options, phase: this.phase, no: this.no, seats: this.seatList(),
      state: fold(this.state), score: [...this.score], plans: own, ready: this.shownReady(), left: this.phase === 'plan' ? this.timeLeft() : null, note: this.note,
      run: this.phase === 'run' ? { ...this.lastRun, at: (this.clock.now() - this.ranAt) / 1000 } : null
    }
  }
}
