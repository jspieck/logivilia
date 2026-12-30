// Everyone at once: one course on which each player strikes whenever their own
// ball lies still. Belongs to a Match (match.js), which has the clock, the
// scores and the way out.
//
// The physics runs ahead: a stroke is calculated to its end at once and goes
// out as a recording ('go'). If somebody strikes while other balls still roll,
// and balls may knock each other, all of them are calculated anew from that
// moment, and the new recording replaces the old one. What a recording says is
// only counted when its moment has come ('ball').
import { GUIDES } from '../courses/guides.js'
import { height } from './course.js'
import { DT, makeBall } from './sim.js'
import { think, roughGuide } from './bots.js'
import { recordOn, rollOn, tidy } from './track.js'

const END = 1.9 // pause when everybody is done, seconds
const SLICE = 5 // milliseconds a computer player thinks at a stretch

export class Race {
  constructor (match, balls = null) {
    this.m = match
    this.runs = []
    this.seen = 0 // course time up to which everything is settled
    this.up = false // time is up
    this.out = [] // who did not make it
    this.balls = balls || match.seats.map(s => (s ? { on: false, done: false, strokes: 0, x: match.C.tee.x, y: match.C.tee.y, keys: [], n: 0, moving: false, own: false } : null))
  }

  start () {
    const { m } = this
    m.emit({ type: 'race', balls: this.shown(), time: m.time(), left: m.timeLeft() })
    for (const i of m.order) this.callBot(i, 3)
    this.check()
  }

  /** null, or [x, y, keys, strokes, done, on the course, number of the next stroke, moving]. */
  shown () { return this.balls.map(b => b && [b.x, b.y, b.keys, b.strokes, b.done, b.on, b.n, b.moving]) }

  act (seat, { no, angle, power, at }) {
    const b = this.balls[seat], { m } = this
    if (no === b.n - 1) return true // sent twice, because the answer got lost
    if (no !== b.n || b.done || b.moving || this.up) return false
    const now = m.time()
    this.strike(seat, { angle, power, at: Number.isFinite(at) && at >= 0 && Math.abs(at - now) < 1.5 ? Math.min(at, now) : now })
    return true
  }

  strike (seat, wanted) {
    const { m } = this, { C } = m, { bump } = m.options, me = this.balls[seat]
    let at = Math.max(wanted.at, this.seen)
    this.settle(at)
    if (me.moving || me.done) return // somebody was faster and pushed it
    const run = bump ? this.runs[0] : null
    let rolling = []
    if (run) { // onto the steps of the run that goes on
      const k = Math.max(0, Math.round((at - run.at) / DT))
      at = run.at + k * DT
      rolling = rollOn(C, run, k).filter(o => this.balls[o.seat].moving && o.b.state === 'move')
    }
    const list = m.order.flatMap(i => {
      const b = this.balls[i], r = rolling.find(o => o.seat === i)
      if (r) return [r]
      if (i !== seat && (!bump || !b.on || b.done || b.moving)) return []
      return [{ seat: i, b: Object.assign(makeBall(b.x, b.y, b.keys), { z: height(C, b.x, b.y), apart: null }) }]
    })
    // The ball that others pushed onto its spot counts from where it lies now
    const stroke = tidy({ ...wanted, at })
    const next = recordOn(C, list, seat, stroke, at, bump)
    Object.assign(me, { on: true, moving: true, own: true, strokes: me.strokes + 1, n: me.n + 1 })
    // Everything that would have come from the replaced run is void
    this.runs = [...(bump ? [] : this.runs), { ...next, at, bump, done: 0 }]
    const event = { type: 'go', seat, stroke, at, seats: next.seats, track: next.track, hits: next.hits, balls: this.shown() }
    this.runs.at(-1).event = event
    m.stopTimer(`bot${seat}`)
    m.emit(event)
    this.plan()
  }

  // ---- Counting ------------------------------------------------------------------------

  /** Wakes up when the next ball starts to roll or comes to an end. */
  plan () {
    const next = Math.min(...this.runs.map(r => (r.turns[r.done] ? r.at + r.turns[r.done][0] : Infinity)))
    if (next === Infinity) return this.m.stopTimer('race')
    this.m.after('race', Math.max(0, next - this.m.time()) * 1000 + 1, () => { this.settle(this.m.time()); this.plan() })
  }

  settle (now) {
    for (;;) {
      const run = this.runs.reduce((a, r) => (r.turns[r.done] && r.at + r.turns[r.done][0] <= now && (!a || r.at + r.turns[r.done][0] < a.at + a.turns[a.done][0]) ? r : a), null)
      if (!run) break
      const [t, ...turn] = run.turns[run.done++]
      this.seen = Math.max(this.seen, run.at + t)
      this.count(...turn, run.at + t)
    }
    this.runs = this.runs.filter(r => r.done < r.turns.length)
    this.check()
  }

  count (seat, state, x, y, keys, time) {
    const b = this.balls[seat], { m } = this
    const say = (what, limit = false) => m.emit({ type: 'ball', seat, state: what, limit, own: b.own, time, ball: this.shown()[seat] })
    if (state === 'move') { // pushed by another ball
      if (!b.moving) { b.moving = true; b.own = false; m.stopTimer(`bot${seat}`); say('move') }
      return
    }
    b.moving = false
    if (state === 'rest') Object.assign(b, { x, y, keys })
    else if (state === 'in') b.done = true
    else if (b.own && state !== 'lost') b.strokes++ // a penalty stroke, and back
    const { limit } = m.course, over = !b.done && b.strokes >= limit
    if (over) Object.assign(b, { done: true, strokes: limit + 1, on: false })
    say(state, over)
    if (b.done) this.finished(seat)
    else this.callBot(seat)
  }

  /** The first person who is done starts the clock for the others; computers do not. */
  finished (seat) {
    const { m } = this
    if (m.human(seat) && !this.up && !m.timers.has('late') && m.order.some(i => !this.balls[i].done)) {
      m.after('late', m.options.finish * 1000, () => { this.up = true; this.check() })
      m.emit({ type: 'late', seat, left: m.timeLeft() })
    }
  }

  check () {
    const { m } = this, open = m.order.filter(i => !this.balls[i].done)
    if (this.over || (open.length && !this.up) || m.order.some(i => this.balls[i].moving)) return
    this.over = true
    m.stopTimer('late')
    if (open.length) { // too late: worse than the worst who made it
      const worst = Math.max(0, ...m.order.filter(i => this.balls[i].done).map(i => this.balls[i].strokes))
      for (const i of open) { m.stopTimer(`bot${i}`); Object.assign(this.balls[i], { done: true, strokes: Math.max(worst + m.options.late, this.balls[i].strokes) }) }
      this.out = open
    }
    m.after('next', (open.length ? 0.6 : END) * 1000 * m.pace, () => m.finishCourse())
  }

  // ---- Computer players --------------------------------------------------------------------

  /** Strikes after a moment, for a computer player or for someone who is gone. */
  callBot (seat, extra = 0) {
    const { m } = this, b = this.balls[seat], name = `bot${seat}`
    m.stopTimer(name)
    if (m.human(seat) || b.done || b.moving || this.up) return
    const hurry = !m.order.some(i => m.human(i) && !this.balls[i].done)
    m.after(name, (hurry ? 0.3 : extra + 1.4 + m.random() * 2.4) * 1000, () => {
      const ready = m.time() + 0.4, { C } = m
      const guide = GUIDES[m.course.id]?.guide || (C.rough ||= roughGuide(C))
      const idea = think(C, guide, [{ seat, x: b.x, y: b.y, keys: b.keys }], 0, { level: m.options.level, now: ready, rnd: m.random })
      const work = () => {
        const until = performance.now() + (m.pace ? SLICE : 1e9)
        let step
        do step = idea.next(); while (!step.done && performance.now() < until)
        if (!step.done) return m.after(name, 2, work)
        const wait = C.moving ? step.value.at - m.time() : 0
        m.after(name, Math.max(0, wait) * 1000, () => { if (!this.up) this.strike(seat, { ...step.value, at: m.time() }) })
      }
      work()
    })
  }

  // ---- For joining in, and for a restart of the server --------------------------------------

  snapshot () { return { balls: this.shown(), runs: this.runs.map(r => r.event) } }
  /** A stroke under way when the server stops does not count. */
  save () { return this.balls.map(b => b && { ...b, moving: false, own: false, strokes: b.strokes - (b.moving && b.own ? 1 : 0), n: b.n - (b.moving && b.own ? 1 : 0) }) }
}
