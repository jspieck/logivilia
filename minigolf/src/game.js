// Shows a round and takes the player's strokes. It gets the same events from a
// room on the server as from a game in the page (net/room.js, net/local.js).
import { COURSES } from './courses/courses.js'
import { makeBall, strike, step, DT } from './core/sim.js'
import { compile, height } from './core/course.js'
import { player as playback, RATE } from './core/track.js'
import { FIGURES, FIELDS, esc, fieldsOf, verdict } from './ui/words.js'
import { picture, fieldPicture } from './ui/sheets.js'
import { calm } from './scene/stage.js'

const OWN = '#fff0b8', INK = '#1f2733'
const WEAK = [255, 236, 170], STRONG = [226, 62, 38]
const PREVIEW = 17 // so far (in units) the dots go beyond the arrow
const LEAST = 0.04 // weaker is no stroke, the drag is taken back
const TURN = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 13a7.5 6 0 1 0 3-5.6"/><path d="M8.6 3 7.2 7.6l4.7 1"/></svg>'
const CATCH_UP = 0.5 // seconds in which a ball makes up for the way of its stroke to the server
const mix = k => `rgb(${WEAK.map((v, i) => Math.round(v + (STRONG[i] - v) * k)).join()})`

export class Game {
  /** send(action) hands in what the player does; fade(fn) changes the view; onCard, onOver show the sheets. */
  constructor ({ stage, root, send, fade, onCard, onReady, onOver, onMenu, seen, settings }) {
    Object.assign(this, { stage, root, send, fade, onCard, onReady, onOver, onMenu, seen, settings })
    this.queue = []
    this.phase = 'wait'
    this.seat = -1
    this.aim = null
    this.last = performance.now()
    this.build()
    this.listen()
    stage.onFrame(this.frame = this.frame.bind(this))
  }

  // ---- Parts of the screen ---------------------------------------------------

  build () {
    this.root.innerHTML = `
      <div class="hud">
        <div class="top"><div class="players"></div><div class="where"><b></b><small></small></div><button class="menu">Menü</button></div>
        <p class="lost" role="status" hidden>Verbindung unterbrochen, wird wieder aufgebaut …</p>
        <div class="title" hidden></div>
        <aside class="news" hidden></aside>
        <span class="strong" hidden></span>
        <div class="bottom"><p class="says" role="status"></p></div>
        <div class="views"><button class="spin" data-way="1" aria-label="Bahn nach links drehen" title="Bahn drehen (Q)">${TURN}</button><button class="spin flip" data-way="-1" aria-label="Bahn nach rechts drehen" title="Bahn drehen (E)">${TURN}</button><button class="near" aria-pressed="false">Näher</button></div>
        <div class="clock" aria-hidden="true" hidden></div>
        <p class="sr" aria-live="polite"></p>
      </div>`
    const $ = q => this.root.querySelector(q)
    this.el = { players: $('.players'), where: $('.where'), says: $('.says'), lost: $('.lost'), title: $('.title'), news: $('.news'), strong: $('.strong'), near: $('.near'), clock: $('.clock'), live: $('.sr') }
    $('.menu').onclick = () => this.onMenu()
    this.root.querySelector('.views').addEventListener('click', e => { const b = e.target.closest('.spin'); if (b) this.stage.turnStep(Number(b.dataset.way)) })
    this.el.near.onclick = () => this.setNear(this.stage.zoom.want < 1.2 ? 2 : 1)
    this.el.news.onclick = e => { if (e.target.closest('button')) this.el.news.hidden = true }
  }

  drawPlayers () {
    const { players } = this.el, all = this.order
    players.classList.toggle('many', all.length > 2)
    players.innerHTML = all.map(i => {
      const b = this.balls[i], s = this.seats[i], sum = (this.scores[i] || []).reduce((a, v) => a + v, 0)
      const now = b?.done ? (b.strokes > this.course.limit ? 'zu viele' : 'drin') : `${b?.strokes || 0}`
      return `<div class="who ${this.turn === i && this.phase !== 'over' ? 'turn' : ''}" style="--c:${FIGURES[i].line || FIGURES[i].main}">${picture(i)}<span><b>${esc(this.nameOf(i))}</b><small>${s.away ? 'nicht da' : `Gesamt ${sum}`}</small></span><i title="Schläge auf dieser Bahn">${now === 'drin' ? `${b.strokes}<em>✓</em>` : now === 'zu viele' ? `${b.strokes}` : now}</i></div>`
    }).join('')
  }
  nameOf (i) { return i === this.seat ? 'Du' : this.seats[i].computer ? FIGURES[i].name : this.seats[i].name }

  drawWhere () {
    const { where } = this.el
    where.firstChild.textContent = `Bahn ${this.number + 1}`
    where.lastChild.textContent = `Par ${this.course.par}`
  }

  say (text, cls = '') {
    this.el.says.textContent = text
    this.el.says.className = `says ${cls}`
  }

  hint () {
    if (this.phase === 'race') return this.raceHint()
    if (this.phase !== 'aim') return
    if (this.seat < 0) return this.say('Du schaust zu. In der nächsten Runde bist du dabei.')
    if (!this.mine) {
      const s = this.seats[this.turn]
      return this.say(this.note === 'timeout' ? '' : s.away ? `Der Computer spielt für ${s.name}.` : `${this.nameOf(this.turn)} ist dran.`)
    }
    if (!this.aim) this.say(this.seen('aim') ? 'Du bist dran.' : this.settings().push ? 'Zieh irgendwo in Schussrichtung und lass los.' : 'Zieh irgendwo nach hinten, wie bei einer Schleuder, und lass los.')
  }

  setLost (on) { this.el.lost.hidden = !on }

  /** Tells the stage how much room the controls take. */
  measure () {
    const small = innerWidth <= 700
    this.stage.setMargins({ top: small ? (this.order?.length > 2 ? 122 : 70) : 74, bottom: small ? 74 : 62, side: small ? 4 : 14 })
  }

  setNear (k) {
    const { stage } = this
    stage.setZoom(k)
    const b = this.shownBall()
    if (b) stage.follow(b.x, b.y, b.z)
    this.drawNear()
  }
  drawNear () {
    const on = this.stage.zoom.want > 1.2
    this.el.near.textContent = on ? 'Ganze Bahn' : 'Näher'
    this.el.near.setAttribute('aria-pressed', on)
  }

  // ---- Events -------------------------------------------------------------------

  take (event) {
    event.got = performance.now()
    if (event.type === 'snapshot') { this.queue = []; this.runs = []; this.done = []; this.show = null; this.changing = false }
    // Behind by a whole stroke (the tab slept): skip what is over.
    if (event.type === 'stroke' && this.queue.filter(e => e.type === 'stroke').length) this.queue = this.queue.filter(e => ['seats', 'course', 'card', 'begin'].includes(e.type))
    this.queue.push(event)
    // A hidden tab gets no pictures drawn. It must not fall behind: the ball is where it ended.
    if (this.show && performance.now() - this.last > 2000) this.endShow()
    this.work()
  }

  // ---- Everyone at once ----------------------------------------------------------
  // Here 'turn' is always the own seat, and several recordings may run side by side.

  beginRace (e) {
    this.phase = 'race'
    this.turn = this.seat
    this.runs = []
    this.done = [] // what came to an end but has not been shown yet
    this.sent = false
    this.frozen = null
    this.setBalls(e.balls)
    for (const run of e.race?.runs || []) this.addRun(run, false)
    this.left = e.left
    this.stopped = false
    this.endsAt = e.got + e.left
    this.setTime(e.time + (performance.now() - e.got) / 1000)
    this.stage.setTurn(this.seat)
    this.stage.keys = this.balls[this.seat]?.keys || []
    this.afterRace()
    if (this.mine) { this.el.live.textContent = 'Los geht’s, alle spielen zugleich.'; this.stage.canvas.focus({ preventScroll: true }) }
  }

  afterRace () {
    const was = this.mine
    this.setMine()
    if (was && !this.mine) this.drag = this.aim = null
    this.drawPlayers()
    this.drawBalls(this.live)
    this.drawAim()
    this.raceHint()
  }

  raceHint () {
    if (this.seat < 0) return this.say('Du schaust zu. In der nächsten Runde bist du dabei.')
    const b = this.balls[this.seat]
    if (performance.now() < (this.sayUntil || 0)) return
    if (b.done) return this.say(this.order.some(i => !this.balls[i].done) ? 'Du bist fertig. Die anderen spielen noch.' : '')
    if (!this.mine || this.aim) return this.say('')
    this.say(this.seen('aim') ? '' : this.settings().push ? 'Zieh irgendwo in Schussrichtung und lass los. Alle spielen zugleich.' : 'Zieh irgendwo nach hinten, wie bei einer Schleuder, und lass los. Alle spielen zugleich.')
  }
  /** Stays for a moment, whatever the others do. */
  tell (text, cls = '', seconds = 2.6) {
    this.say(text, cls)
    this.sayUntil = performance.now() + seconds * 1000
    this.el.live.textContent = text
  }

  addRun (e, fresh = true) {
    if (this.options.bump) this.runs = [] // has the other rolling balls in it
    const late = this.time() - e.at
    this.runs.push({ e, path: playback(e.track), hit: 0, late: fresh && late > 0.02 && late < 3 ? late : 0, since: performance.now(), seats: new Set(e.track.balls.map(b => b.seat)) })
    const run = this.runs.at(-1)
    if (!fresh) while (run.hit < e.hits.length && e.hits[run.hit][0] / RATE < late) run.hit++
  }

  /** Where the rolling balls are: the struck one starts at its place and catches up. */
  racePositions () {
    const now = this.time(), out = []
    for (const r of this.runs) {
      const t = now - r.e.at, k = Math.max(0, 1 - (performance.now() - r.since) / 1000 / CATCH_UP)
      r.shown = t - r.late * k
      if (r.shown > r.path.seconds + 0.5) { r.over = true; continue }
      for (const b of r.path(t)) if (b.seat !== r.e.seat) out.push({ ...b })
      const own = r.path(r.shown).find(b => b.seat === r.e.seat)
      if (own) out.push({ ...own })
      while (r.hit < r.e.hits.length && r.e.hits[r.hit][0] / RATE <= r.shown) {
        const [, kind, seat, , x, y] = r.e.hits[r.hit++]
        this.stage.hit(kind, x, y)
        if (kind === 'switch' && seat === this.seat) this.stage.keys = [...new Set([...this.stage.keys, ...this.C.switches.filter(p => Math.hypot(p.x - x, p.y - y) < 0.1).map(p => p.id)])]
      }
    }
    this.runs = this.runs.filter(r => !r.over)
    return out.filter(b => this.balls[b.seat]?.moving)
  }

  raceFrame () {
    const { stage } = this
    stage.time = this.time()
    this.live = this.racePositions()
    // An end is told when it can be seen
    while (this.done.length) {
      const { e, got } = this.done[0], run = this.runs.find(r => r.e.seat === e.seat)
      if (performance.now() - got < 1500 && (run ? run.e.at + run.shown < e.time - 0.01 : this.time() < e.time - 0.01)) break
      this.done.shift()
      this.ballEnds(e)
    }
    stage.busy = Boolean(this.drag || this.live.length)
    for (const b of this.live) this.openFlaps(b)
    if (this.live.length || this.rolled) this.drawBalls(this.live)
    this.rolled = this.live.length
    const own = this.live.find(b => b.seat === this.seat)
    if (own) stage.follow(own.x, own.y, own.z)
    if (this.sayUntil && performance.now() > this.sayUntil) { this.sayUntil = 0; this.raceHint() }
    this.tickClock()
  }

  ballEnds ({ seat, state, limit, own, ball }) {
    this.setBalls(this.balls.map((_, i) => (i === seat ? ball : null)))
    const b = this.balls[seat], me = seat === this.seat, name = this.nameOf(seat)
    if (me) this.stage.keys = b.keys
    if (state === 'in') {
      if (me) this.tell(own ? verdict(b.strokes, this.course.par) : 'Du bist durch einen Stoß drin!', 'big')
      else if (!this.aim && (this.left === null || this.left === undefined)) this.tell(`${name} ist drin.`, '', 1.6)
      if (me) this.stage.party(seat)
      this.stage.cheer(seat)
    } else if (me && limit) this.tell(`${this.course.limit} Schläge sind genug. Dir wird ein Schlag mehr angeschrieben.`)
    else if (me && !own && ['water', 'out', 'lost'].includes(state)) this.tell('Weggestoßen! Du darfst zurück, ohne Strafe.')
    else if (me && state === 'water') this.tell('Platsch! Du bekommst einen Strafschlag, die Kugel kommt zurück.')
    else if (me && state === 'out') this.tell('Über den Rand! Du bekommst einen Strafschlag, die Kugel kommt zurück.')
    else if (me && state === 'lost') this.tell('Die Kugel hat sich festgefahren und kommt zurück.')
    if (me) this.sent = false
    this.afterRace()
    if (me && this.mine) this.stage.follow(b.x, b.y, 0)
  }

  takeRace (e) {
    if (e.type === 'go') {
      this.setBalls(e.balls)
      this.addRun(e)
      if (e.seat === this.seat) this.sent = false
      this.live = this.racePositions()
      this.afterRace()
    }
    if (e.type === 'ball') {
      if (e.state === 'move') { this.balls[e.seat].moving = true; this.balls[e.seat].on = true; return this.afterRace() }
      this.done.push({ e, got: e.got })
    }
    if (e.type === 'late') {
      this.left = e.left
      this.endsAt = e.got + e.left
      const s = Math.round(e.left / 1000)
      if (e.seat !== this.seat && !this.balls[this.seat]?.done) this.tell(`${this.nameOf(e.seat)} ist fertig. Noch ${s} Sekunden!`, 'big')
    }
  }

  work () { while (this.queue.length && !this.show && !this.changing) this.handle(this.queue.shift()) }

  handle (e) {
    if (e.type === 'begin' || e.type === 'snapshot') {
      this.seat = e.seat
      this.options = e.options
      this.tour = e.tour
      this.seats = e.seats
      this.order = [0, 1, 2, 3].filter(i => e.seats[i])
      this.scores = e.scores || e.seats.map(s => s && [])
      this.balls = e.seats.map(() => null)
      this.stage.setPlayers(this.order)
    }
    if (e.type === 'snapshot') {
      if (e.index < 0) return
      this.toCourse(e.index, e.number, () => {
        this.setBalls(e.balls)
        this.no = e.no
        this.turn = e.turn
        if (e.stroke) {
          this.play(e.stroke, Math.min(e.stroke.since + (performance.now() - e.got) / 1000, 60))
        } else if (e.phase === 'race') this.beginRace(e)
        else if (e.phase === 'aim') this.beginTurn({ ...e, seat: e.turn })
        else if (e.phase === 'card') { this.phase = 'card'; this.drawPlayers(); this.onCard({ ...e, seats: this.seats, tour: this.tour, me: this.seat }) }
      })
    }
    if (e.type === 'course') { this.scores = e.scores; this.toCourse(e.index, e.number, () => {}, true) }
    if (e.type === 'seats') { this.seats = e.seats; if (this.course) { this.drawPlayers(); this.setMine(); this.hint() } }
    if (e.type === 'turn') this.beginTurn(e)
    if (e.type === 'race') this.beginRace(e)
    if (this.phase === 'race') this.takeRace(e)
    if (e.type === 'clock' && ['aim', 'race'].includes(this.phase)) { this.setTime(e.time + (performance.now() - e.got) / 1000); this.stopped = e.paused; this.left = e.left; this.endsAt = e.got + e.left }
    if (e.type === 'aim' && this.phase === 'aim' && !this.mine && e.no === this.no) { this.aim = e.power >= LEAST ? { angle: e.angle, power: e.power } : null; this.drawAim() }
    if (e.type === 'stroke') this.play(e, 0)
    if (['card', 'over'].includes(e.type) && this.phase === 'race') { for (const { e: d } of this.done.splice(0)) this.ballEnds(d); this.runs = []; this.live = null; this.sayUntil = 0; this.phase = 'wait'; this.mine = false; this.setAim(null) }
    if (e.type === 'card') { this.phase = 'card'; this.scores = e.scores; this.drawPlayers(); this.say(''); this.onCard({ ...e, seats: this.seats, tour: this.tour, me: this.seat }) }
    if (e.type === 'ready' && this.phase === 'card') this.onReady(e.ready)
    if (e.type === 'over') { this.phase = 'over'; this.scores = e.scores; this.drawPlayers(); this.say(''); this.onOver({ ...e, seats: this.seats, tour: this.tour, me: this.seat }) }
  }

  /** Puts another course on the table behind a short fade; events wait so long. */
  async toCourse (index, number, then, fresh = false) {
    this.changing = true
    this.closeNews()
    const token = this.changeToken = {}
    await this.fade(() => {
      if (this.closed || token !== this.changeToken) return
      this.index = index
      this.number = number
      this.course = COURSES[number]
      this.C = compile(this.course)
      this.phase = 'wait'
      this.turn = -1
      this.aim = null
      this.balls = this.seats.map(s => s && { x: this.C.tee.x, y: this.C.tee.y, keys: [], strokes: 0, done: false, on: false })
      this.stage.clearParty()
      this.stage.keys = []
      this.measure()
      this.stage.setCourse(this.course, number + 1, 'play')
      this.setTime(0)
      this.drawNear()
      this.drawWhere()
      this.drawPlayers()
      this.drawBalls()
      this.drawAim()
      this.say('')
      if (fresh) this.showTitle()
      this.showNews()
      then()
    })
    if (this.closed || token !== this.changeToken) return
    this.changing = false
    this.work()
  }

  showTitle () {
    const { title } = this.el, c = this.course
    title.innerHTML = `<small>Bahn ${this.number + 1}</small><b>${esc(c.name)}</b><span>${esc(c.idea)}</span><small>Par ${c.par}, höchstens ${c.limit} Schläge</small>`
    title.hidden = false
    clearTimeout(this.titleTimer)
    this.titleTimer = setTimeout(() => { title.hidden = true }, 3600)
  }

  /** Explains fields that this player meets for the first time. */
  showNews () {
    const fresh = fieldsOf(this.course).filter(k => !this.seen(`field.${k}`))
    if (!fresh.length || this.seat < 0) return
    this.el.news.innerHTML = `<h2>Neu auf dieser Bahn</h2><ul>${fresh.map(k => `<li>${fieldPicture(k)}<p><b>${FIELDS[k][0]}.</b> ${FIELDS[k][1]}</p></li>`).join('')}</ul><button>Verstanden</button>`
    this.el.news.hidden = false
    this.newFields = fresh
  }
  closeNews () {
    this.el.news.hidden = true
    for (const k of this.newFields || []) this.seen(`field.${k}`, true)
    this.newFields = null
  }

  setBalls (list) { list.forEach((b, i) => { if (b) this.balls[i] = { x: b[0], y: b[1], keys: b[2], strokes: b[3], done: b[4], on: b[5], n: b[6], moving: b[7] } }) }
  setMine () {
    const b = this.balls[this.seat]
    this.mine = this.phase === 'race' ? Boolean(b && !b.done && !b.moving) : this.phase === 'aim' && this.turn === this.seat
  }

  beginTurn (e) {
    if (this.no !== e.no || this.turn !== e.seat) { this.aim = null; this.drag = null }
    this.phase = 'aim'
    this.no = e.no
    this.turn = e.seat
    this.note = e.note
    this.setBalls(e.balls)
    this.sent = false
    this.frozen = null
    this.left = e.left
    this.stopped = false
    this.endsAt = e.got + e.left
    this.setTime(e.time + (performance.now() - e.got) / 1000)
    this.setMine()
    this.stage.setTurn(this.turn)
    this.stage.keys = this.balls[this.turn].keys
    this.stage.clearParty()
    this.drawPlayers()
    this.drawBalls()
    this.drawAim()
    this.hint()
    const b = this.balls[this.turn]
    this.stage.follow(b.x, b.y, 0)
    if (this.mine) { this.el.live.textContent = `Du bist dran, Schlag ${b.strokes + 1}.`; this.stage.canvas.focus({ preventScroll: true }) }
  }

  play (e, since) {
    this.phase = 'run'
    this.mine = false
    this.drag = null
    this.turn = e.seat
    this.aim = null
    this.frozen = null
    this.stage.setTurn(e.seat)
    this.stage.keys = [...this.balls[e.seat].keys]
    this.balls[e.seat].on = true
    this.show = { e, path: playback(e.track), t: since, hit: 0 }
    while (this.show.hit < e.hits.length && e.hits[this.show.hit][0] / RATE < since) this.show.hit++
    this.drawAim()
    this.say(e.note === 'timeout' ? `Die Zeit ist um, der Computer schlägt für ${e.seat === this.seat ? 'dich' : this.nameOf(e.seat)}.` : '')
  }

  /** The ball has come to rest: count, and say what happened. */
  arrive () {
    const { e } = this.show, own = this.balls[e.seat], name = this.nameOf(e.seat), me = e.seat === this.seat
    this.setBalls(e.balls)
    this.show.arrived = true
    const [what, over] = e.what.split('-')
    if (what === 'in') {
      this.say(`${me ? '' : `${name}: `}${verdict(own.strokes, this.course.par)}`, 'big')
      this.stage.party(e.seat)
      this.stage.cheer(e.seat)
    } else if (what === 'water') this.say(`Platsch! ${me ? 'Du bekommst' : `${name} bekommt`} einen Strafschlag${over ? ' und ist hier fertig' : ', die Kugel kommt zurück'}.`.replace('Du bekommst einen Strafschlag und ist', 'Du bekommst einen Strafschlag und bist'))
    else if (what === 'out') this.say(`Über den Rand! ${me ? 'Du bekommst' : `${name} bekommt`} einen Strafschlag${over ? ` und ${me ? 'bist' : 'ist'} hier fertig` : ', die Kugel kommt zurück'}.`)
    else if (what === 'limit') this.say(`${this.course.limit} Schläge sind genug. ${me ? 'Dir wird' : `${name} wird`} ein Schlag mehr angeschrieben.`)
    else if (what === 'lost') this.say('Die Kugel hat sich festgefahren und kommt zurück.')
    const more = e.others.map(([i, how]) => `${this.nameOf(i)} ${how === 'in' ? (i === this.seat ? 'bist durch den Stoß drin' : 'ist durch den Stoß drin') : (i === this.seat ? 'darfst zurück, ohne Strafe' : 'darf zurück, ohne Strafe')}.`)
    if (more.length) { this.say([this.el.says.textContent, ...more].filter(Boolean).join(' ')); e.others.forEach(([i, how]) => { if (how === 'in') this.stage.cheer(i) }) }
    this.el.live.textContent = what === 'rest' ? '' : this.el.says.textContent
    this.stage.keys = this.balls[e.seat].keys
    this.drawPlayers()
  }

  // ---- Balls and aiming ------------------------------------------------------------

  shownBall () {
    if (this.phase === 'race') { const own = this.live?.find(b => b.seat === this.seat); if (own) return own }
    if (this.show) return this.live?.find(b => b.seat === this.show.e.seat)
    const b = this.balls?.[this.turn]
    return b && { x: b.x, y: b.y, z: height(this.C, b.x, b.y) }
  }

  /** Balls at rest; whoever is on the tee lies there, too. */
  drawBalls (moving = null) {
    const list = this.balls.map((b, i) => (b && !b.done && (b.on || (i === this.turn && ['aim', 'race'].includes(this.phase))) ? { x: b.x, y: b.y, z: height(this.C, b.x, b.y) } : null))
    for (const m of moving || []) list[m.seat] = { x: m.x, y: m.y, z: m.z }
    this.stage.showBalls(list)
    this.stage.mark(this.phase === 'aim' || (this.phase === 'race' && this.mine) ? list[this.turn] : null, this.mine ? OWN : '#ffffff')
  }

  drawAim () {
    const { stage } = this, a = this.aim, dots = [], signs = []
    const { strong } = this.el
    strong.hidden = !a
    this.el.news.classList.toggle('aside', Boolean(a)) // they would lie over the hole
    if (a) this.el.title.hidden = true
    if (a && ['aim', 'race'].includes(this.phase)) {
      const b = this.balls[this.turn], z = height(this.C, b.x, b.y), dx = Math.cos(a.angle), dy = Math.sin(a.angle), len = 3 + a.power * 13
      const at = (d, side) => [b.x + dx * d - dy * side, b.y + dy * d + dx * side]
      const bar = (from, to, w, color, alpha) => signs.push({ z, color, alpha, points: [at(from, -w), at(to, -w), at(to, w), at(from, w)] })
      const colour = mix(a.power), end = 1.7 + len
      if (this.mine) { // how strong it could be, with marks at the quarters
        bar(1.7, 1.7 + 16, 0.42, INK, 0.25)
        for (const q of [0.25, 0.5, 0.75, 1]) bar(1.7 + 3 + 13 * q - 0.1, 1.7 + 3 + 13 * q + 0.1, 0.75, '#ffffff', 0.7)
      }
      for (const [grow, c] of [[0.16, INK], [0, colour]]) {
        bar(1.7 - grow, end - 1.6, 0.42 + grow, c)
        signs.push({ z, color: c, points: [at(end + grow * 1.8, 0), at(end - 1.7 - grow, 1.05 + grow * 1.5), at(end - 1.7 - grow, -1.05 - grow * 1.5)] })
      }
      for (const [x, y] of this.preview(b, a, end + 1)) dots.push([x, y, 0.36, INK], [x, y, 0.24, '#ffffff'])
      const p = stage.toScreen(...at(end + 2.6, 0), z), [w, h] = stage.size()
      strong.textContent = `${Math.round(a.power * 100)} %`
      strong.style.transform = `translate(${Math.round(Math.min(w - 30, Math.max(30, p.x)))}px, ${Math.round(Math.min(h - 20, Math.max(20, p.y)))}px) translate(-50%, -50%)`
    }
    stage.drawDots(dots)
    stage.drawSigns(signs)
  }

  /** A few dots along the first bit of the way: up to the first wall, and never far. */
  preview (b, a, from) {
    const s = Object.assign(makeBall(b.x, b.y, b.keys), { z: height(this.C, b.x, b.y) }), out = []
    let way = 0, stop = false, next = from
    strike(this.C, s, a.angle, a.power)
    const most = Math.min(from + PREVIEW * a.power + 2, 34)
    for (let n = 0; n < 500 && !stop && way < most && s.state === 'move'; n++) {
      const x = s.x, y = s.y
      step(this.C, s, this.time() + n * DT, kind => { if (!['land', 'boost'].includes(kind)) stop = true })
      way += Math.hypot(s.x - x, s.y - y)
      if (way >= next && !stop) { out.push([s.x, s.y]); next += 1.9 }
    }
    return out
  }

  setAim (aim) {
    this.aim = aim
    this.drawAim()
    if (!aim) this.hint()
    else this.say('')
    this.tellAim()
  }

  /** Sends where one aims, a few times a second and always the latest. */
  async tellAim () {
    if (this.telling || this.options.time === 0 || this.phase === 'race') return // alone nobody has to know
    this.telling = true
    try {
      for (let last = null; this.mine && this.aim !== last;) {
        last = this.aim
        await this.send({ type: 'aim', no: this.no, angle: last?.angle || 0, power: last?.power || 0 }).catch(() => {})
        await new Promise(resolve => setTimeout(resolve, 150))
      }
    } finally { this.telling = false }
  }

  shoot () {
    const a = this.aim
    if (!this.mine || this.sent || !a || a.power < LEAST) return
    this.sent = true
    this.seen('aim', true)
    this.closeNews()
    this.el.title.hidden = true
    const race = this.phase === 'race', no = race ? this.balls[this.seat].n : this.no, at = this.time(), { course } = this
    if (!race) this.frozen = at // the windmill waits for the answer of the server
    const open = () => this.course === course && this.sent && (race ? this.phase === 'race' && this.balls[this.seat].n === no : this.phase === 'aim' && this.no === no)
    // The connection tries for a while on its own (net/room.js)
    const slow = setTimeout(() => { if (open()) this.say('Dein Schlag ist unterwegs, die Verbindung hakt gerade …') }, 1500)
    this.send({ type: 'stroke', no, angle: a.angle, power: a.power, at }).finally(() => clearTimeout(slow)).catch(error => {
      if (!open()) return
      this.sent = false
      if (race) { this.setAim(null); if (error.message !== 'not-now') this.tell('Der Schlag kam nicht an. Versuch es noch einmal.'); return }
      this.setTime(this.frozen)
      this.frozen = null
      this.setAim(null)
      this.say('Der Schlag kam nicht an. Versuch es noch einmal.')
    })
  }

  // ---- Hand and keyboard ------------------------------------------------------------

  listen () {
    const { canvas } = this.stage
    this.off = []
    const on = (el, type, fn, how) => { el.addEventListener(type, fn, how); this.off.push(() => el.removeEventListener(type, fn, how)) }
    canvas.tabIndex = 0
    canvas.setAttribute('role', 'application')
    canvas.setAttribute('aria-label', 'Minigolfbahn')
    const free = () => this.mine && !this.sent
    const fingers = this.fingers = new Map()
    on(canvas, 'pointerdown', e => {
      if (e.button === 2 || e.button === 1) { this.spin = { id: e.pointerId, x: e.clientX }; canvas.setPointerCapture(e.pointerId); e.preventDefault(); return }
      if (e.button > 0) return
      fingers.set(e.pointerId, [e.clientX, e.clientY])
      canvas.setPointerCapture(e.pointerId)
      if (fingers.size === 2) { // two fingers move the camera instead
        if (this.drag) { this.drag = null; this.setAim(null) }
        const [a, b] = [...fingers.values()], z = this.stage.zoom
        this.pinch = { turn: Math.atan2(b[1] - a[1], b[0] - a[0]), d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: z.want, x: z.wantX, y: z.wantY, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }
      } else if (fingers.size === 1 && free()) this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    })
    on(canvas, 'pointermove', e => {
      if (this.spin?.id === e.pointerId) { this.stage.turnBy((e.clientX - this.spin.x) * 0.0075, true); this.spin.x = e.clientX; return }
      if (!fingers.has(e.pointerId)) return
      fingers.set(e.pointerId, [e.clientX, e.clientY])
      if (this.pinch && fingers.size === 2) {
        const [a, b] = [...fingers.values()], p = this.pinch, [w, h] = this.stage.size(), k = p.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(20, p.d)
        // Twisting turns the course, but only when it is meant
        const turned = Math.atan2(b[1] - a[1], b[0] - a[0]), way = Math.atan2(Math.sin(turned - p.turn), Math.cos(turned - p.turn))
        if (p.twist || Math.abs(way) > 0.2) { if (p.twist) this.stage.turnBy(-way, true); p.twist = true; p.turn = turned }
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], now = Math.min(3, Math.max(1, k))
        this.stage.setZoom(k, p.x - (m[0] - p.m[0]) / w / now, p.y - (m[1] - p.m[1]) / h / now)
        return this.drawNear()
      }
      if (this.drag?.id !== e.pointerId || !free()) return
      this.pull(e.clientX, e.clientY)
    })
    const up = (e, shoot) => {
      if (this.spin?.id === e.pointerId) { this.spin = null; return this.stage.letGo() }
      if (this.pinch?.twist) this.stage.letGo()
      fingers.delete(e.pointerId)
      if (fingers.size < 2) this.pinch = null
      if (this.drag?.id !== e.pointerId) return
      if (shoot && free()) this.pull(e.clientX, e.clientY) // fast hands: the last bit counts, too
      this.drag = null
      if (shoot && this.aim) this.shoot()
      else this.setAim(null)
    }
    on(canvas, 'contextmenu', e => e.preventDefault())
    on(canvas, 'pointerup', e => up(e, true))
    on(canvas, 'pointercancel', e => up(e, false))
    on(canvas, 'wheel', e => {
      e.preventDefault()
      const z = this.stage.zoom, [w, h] = this.stage.size(), k = Math.min(3, Math.max(1, z.want * Math.exp(-e.deltaY * 0.0013)))
      // What lies below the pointer stays there
      const px = e.clientX / w - 0.5, py = e.clientY / h - 0.5
      this.stage.setZoom(k, z.wantX + px * (1 / z.want - 1 / k), z.wantY + py * (1 / z.want - 1 / k))
      this.drawNear()
    }, { passive: false })
    on(window, 'keydown', e => {
      const spin = { q: 1, e: -1 }[e.key.toLowerCase()]
      if (spin && this.C && !document.querySelector('dialog[open]') && !e.ctrlKey && !e.metaKey && !e.altKey) return this.stage.turnStep(spin)
      if (!free() || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey || this.drag) return
      if (e.target.closest?.('button') && !e.key.startsWith('Arrow')) return
      const turn = { ArrowLeft: -1, ArrowRight: 1 }[e.key], push = { ArrowUp: 1, ArrowDown: -1 }[e.key]
      const b = this.balls[this.turn], a = this.aim || { angle: Math.atan2(this.C.hole.y - b.y, this.C.hole.x - b.x), power: 0.4 }
      if (turn) this.setAim({ ...a, angle: a.angle + turn * (e.shiftKey ? 0.008 : 0.05) })
      else if (push) this.setAim({ ...a, power: Math.min(1, Math.max(LEAST, a.power + (this.aim ? push * (e.shiftKey ? 0.01 : 0.04) : 0))) })
      else if ((e.key === 'Enter' || e.key === ' ') && this.aim) this.shoot()
      else if (e.key === 'Escape' && this.aim) this.setAim(null)
      else return
      e.preventDefault()
    })
    this.stage.framed = () => this.drawAim()
    this.off.push(() => { this.stage.framed = null })
  }

  /** The pull from where the finger went down gives direction and strength. */
  pull (x, y) {
    const { drag, stage } = this, [w, h] = stage.size(), far = Math.hypot(x - drag.x, y - drag.y), full = Math.min(250, Math.min(w, h) * 0.42)
    if (far < 12) { if (this.aim) this.setAim(null); return }
    // Measured on the floor, so the arrow points exactly where the finger does.
    const b = this.shownBall(), o = stage.toScreen(b.x, b.y, b.z), k = 60 / far
    const s = this.settings().push ? 1 : -1, r = stage.canvas.getBoundingClientRect()
    const p = stage.toField(r.left + o.x + (x - drag.x) * s * k, r.top + o.y + (y - drag.y) * s * k, b.z)
    if (!p) return
    this.setAim({ angle: Math.atan2(p.y - b.y, p.x - b.x), power: Math.max(LEAST, Math.min(1, (far - 12) / (full - 12))) })
  }

  // ---- Every picture --------------------------------------------------------------------

  setTime (t) { this.base = performance.now() - t * 1000 }
  time () { return this.frozen ?? (this.stopped ? (this.stage.time || 0) : (performance.now() - this.base) / 1000) }

  frame () {
    const { stage, show } = this, now = performance.now(), dt = Math.min(1, (now - this.last) / 1000)
    this.last = now // real time, so that a slow computer drops pictures and not speed
    if (!this.C || this.changing) return
    if (this.phase === 'race') return this.raceFrame()
    if (!show) {
      stage.time = this.time()
      stage.busy = Boolean(this.drag)
      return this.tickClock()
    }
    stage.busy = true
    show.t += dt
    const { e, path } = show
    stage.time = e.stroke.at + show.t
    this.live = path(show.t)
    const own = this.live.find(b => b.seat === e.seat)
    while (show.hit < e.hits.length && e.hits[show.hit][0] / RATE <= show.t) {
      const [, kind, seat, , x, y] = e.hits[show.hit++]
      stage.hit(kind, x, y)
      if (kind === 'switch' && seat === e.seat) stage.keys = [...new Set([...stage.keys, ...this.C.switches.filter(p => Math.hypot(p.x - x, p.y - y) < 0.1).map(p => p.id)])]
    }
    this.openFlaps(own)
    if (!show.arrived) this.drawBalls(this.live)
    if (own) stage.follow(own.x, own.y, own.z)
    if (show.t >= path.seconds && !show.arrived) { this.arrive(); this.drawBalls() }
    const tail = e.what === 'rest' && !e.others.length ? 0.25 : calm ? 1.2 : 1.6
    if (show.t >= path.seconds + tail) {
      this.setTime(stage.time)
      this.endShow()
      this.work()
    }
  }

  endShow () {
    if (!this.show.arrived) { this.arrive(); this.drawBalls() }
    this.show = null
    this.live = null
    this.phase = 'wait'
  }

  /** One-way flaps swing when a ball goes through. */
  openFlaps (b) {
    if (!b) return
    for (const p of this.stage.model.flaps || []) if (Math.hypot(b.x - p.x, b.y - p.y) < 6 && b.z < 4) {
      const a = (b.x - p.x) * p.dx + (b.y - p.y) * p.dy
      if (p.was < -0.4 && a >= -0.4) p.pass()
      p.was = a
    }
  }

  tickClock () {
    const { clock } = this.el, on = ['aim', 'race'].includes(this.phase) && this.left !== null && this.left !== undefined
    clock.hidden = !on
    if (!on) return
    const s = Math.max(0, Math.ceil((this.stopped ? this.left : this.endsAt - performance.now()) / 1000))
    if (s === this.shownSeconds) return
    this.shownSeconds = s
    clock.textContent = s
    clock.classList.toggle('hurry', s <= 8)
  }

  redraw () { if (this.C) { this.drawBalls(this.live); this.drawAim() } }

  close () {
    this.closed = true
    clearTimeout(this.titleTimer)
    this.off.forEach(f => f())
    const i = this.stage.listeners.indexOf(this.frame)
    if (i >= 0) this.stage.listeners.splice(i, 1)
    Object.assign(this.stage, { busy: false, keys: [], current: null })
    if (this.stage.C) { this.stage.drawDots([]); this.stage.drawSigns([]); this.stage.mark(null); this.stage.showBalls([]); this.stage.clearParty() }
    this.root.innerHTML = ''
  }
}
