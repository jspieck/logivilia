// Shows a match and takes the player's plans. It gets the same events from a
// room on the server as from a game in the page (net/room.js, net/local.js).
import { BALL_R, R, kickoff, cleanPlan, mate, teamOf, LATEST } from './core/sim.js'
import { ARROW, aimAt, forecast, powerOf, strengthOf, tip } from './core/aim.js'
import { player, unfold } from './core/track.js'
import { WIND } from './core/match.js'
import { ANIMALS, PAIR, esc } from './ui/words.js'
import { picture } from './ui/sheets.js'
import { calm } from './scene/stage.js'

const OWN = '#ffd95e', PARTNER = ['#ffc0a6', '#a8d4ff'], INK = '#1f2733'
const later = s => `${String(s).replace('.', ',')} s später`
const NOTES = {
  kickoff: 'Anstoß.', stuck: 'Der Ball hat geklemmt, darum neuer Anstoß.', dry: 'Zehn Züge ohne Tor, darum neuer Anstoß.',
  golden: 'Gleichstand! Das nächste Tor gewinnt.'
}

export class Game {
  /** source.send(action) hands in what the player does; onOver(event) comes after the last move was shown. */
  constructor ({ stage, root, send, onOver, onMenu, firstTime = false }) {
    Object.assign(this, { stage, root, send, onOver, onMenu, firstTime })
    this.queue = []
    this.state = kickoff()
    this.plans = [null, null, null, null]
    this.wait = [0, 0, 0, 0] // seconds until the start; can be chosen before there was an arrow
    this.mine = []
    this.phase = 'wait'
    this.build()
    this.listen()
    stage.onFrame(this.frame = this.frame.bind(this))
  }

  // ---- Parts of the screen ---------------------------------------------------

  build () {
    this.root.innerHTML = `
      <div class="hud">
        <div class="top"><div class="team" data-t="0"></div><button class="menu">Menü</button><div class="team blue" data-t="1"></div></div>
        <p class="lost" role="status" hidden>Verbindung unterbrochen, wird wieder aufgebaut …</p>
        ${'<span class="late" hidden></span>'.repeat(4)}
        <span class="late strong" hidden></span>
        <div class="bottom"><p class="says" role="status"></p>
          <div class="deck">
            <div class="tune" hidden>
              <div class="whom" role="group" aria-label="Tier"></div>
              <label><b>Schwung</b><input class="power" type="range" min="5" max="100"><output></output></label>
              <label><b>Start</b><input class="wait" type="range" min="0" max="${LATEST}" step="0.1"><output></output></label>
            </div>
            <div class="bar" hidden></div>
          </div>
        </div>
        <p class="sr" aria-live="polite"></p>
      </div>`
    const $ = q => this.root.querySelector(q)
    this.el = { top: $('.top'), says: $('.says'), bar: $('.bar'), lost: $('.lost'), live: $('.sr'), bottom: $('.bottom'), late: [...this.root.querySelectorAll('.late:not(.strong)')], strong: $('.strong'), tune: $('.tune'), whom: $('.whom'), power: $('.power'), wait: $('.wait'), teams: [...this.root.querySelectorAll('.team')] }
    $('.menu').onclick = () => this.onMenu()
    this.el.power.oninput = e => {
      const i = this.current, p = this.plans[i]
      if (p) this.setPlan(i, cleanPlan({ ...p, power: powerOf(i, e.target.value / 100) }))
    }
    this.el.wait.oninput = e => this.setWait(this.current, Number(e.target.value))
    this.el.whom.onclick = e => { const b = e.target.closest('button'); if (b) this.pick(Number(b.dataset.i)) }
    this.el.bar.onclick = e => {
      const b = e.target.closest('button')
      if (!b) return
      if (b.classList.contains('go')) this.pressGo()
    }
  }

  drawPeople () {
    this.root.firstElementChild.classList.toggle('flip', teamOf(this.seat) === 1)
    this.el.teams.forEach((el, t) => {
      el.innerHTML = [t * 2, t * 2 + 1].map(i => {
        const s = this.seats[i], led = s.leader, name = i === this.seat || led === this.seat ? 'Du' : led >= 0 ? this.seats[led].name : 'Computer'
        const done = this.phase === 'plan' && led >= 0 && this.ready[i]
        return `<div class="who ${led === this.seat ? 'me' : ''} ${done ? 'done' : ''}">${picture(i)}<span><b>${esc(name)}</b><small>${done ? 'fertig' : ANIMALS[i].name}</small></span></div>`
      }).join('')
    })
  }

  drawBar () {
    const { bar } = this.el, plan = this.phase === 'plan' && this.mine.length > 0
    bar.hidden = !plan
    if (!plan) return
    const done = this.ready[this.mine[0]]
    const alone = this.seats.every(s => s.leader < 0 || s.leader === this.seat)
    const focus = bar.contains(document.activeElement) ? [...bar.querySelectorAll('button')].indexOf(document.activeElement) : -1
    bar.innerHTML = `
      ${this.left !== null ? '<div class="clock" aria-hidden="true"></div>' : ''}
      <button class="go ${done ? '' : 'main'}">${done ? 'Doch noch ändern' : alone ? 'Loslassen' : 'Fertig'}</button>`
    this.el.clock = bar.querySelector('.clock')
    this.shownSeconds = null
    if (focus >= 0) (bar.querySelectorAll('button')[focus] || bar.querySelector('.go')).focus()
  }

  /** The sliders below the pitch: strength without changing the direction, and when to start. */
  drawTune () {
    const { tune, whom, power, wait } = this.el, i = this.current, p = this.plans[i]
    tune.hidden = !(this.phase === 'plan' && this.mine.includes(i) && !this.ready[i])
    if (tune.hidden) return
    whom.hidden = this.mine.length < 2
    if (!whom.hidden) {
      if (whom.children.length !== this.mine.length) whom.innerHTML = this.mine.map(i => `<button data-i="${i}">${ANIMALS[i].name}</button>`).join('')
      this.mine.forEach((n, k) => { whom.children[k].dataset.i = n; whom.children[k].textContent = ANIMALS[n].name; whom.children[k].setAttribute('aria-pressed', n === i) })
    }
    const set = (input, value, text, spoken) => {
      if (input.value !== String(value)) input.value = value
      input.setAttribute('aria-valuetext', spoken)
      input.nextElementSibling.textContent = text
    }
    const strong = p ? Math.round(strengthOf(i, p.power) * 100) : 5
    power.disabled = !p
    set(power, strong, p ? `${strong} %` : '–', p ? `${strong} Prozent` : 'noch kein Pfeil')
    set(wait, this.wait[i], this.wait[i] ? later(this.wait[i]) : 'sofort', this.wait[i] ? `${String(this.wait[i]).replace('.', ',')} Sekunden später` : 'sofort')
  }

  say (text, cls = '') {
    this.el.says.textContent = text
    this.el.says.className = `says ${cls}`
  }

  hint () {
    if (this.phase !== 'plan') return
    const note = NOTES[this.note] ? NOTES[this.note] + ' ' : ''
    if (!this.mine.length) return this.say('Der Computer spielt kurz für dich.')
    const done = this.ready[this.mine[0]]
    if (done) {
      const slow = this.seats.filter((s, i) => s.leader === i && !this.ready[i]).map(s => s.name)
      return this.say(slow.length ? `Warten auf ${slow.join(' und ')} …` : '')
    }
    const missing = this.mine.filter(i => !this.plans[i])
    if (missing.length) return this.say(`${note}Zieh ${missing.map(i => ANIMALS[i].from).join(' und ')} aus in Laufrichtung.`)
    this.say(this.firstTime ? 'Je länger der Pfeil, desto mehr Schwung. Die Kreise zeigen, wie weit dein Tier und der Ball kommen.' : this.note === 'golden' ? NOTES.golden : '')
  }

  setLost (on) { this.el.lost.hidden = !on }

  /** Tells the stage how much room the controls take. */
  measure () {
    const h = this.root.clientHeight || innerHeight, small = innerWidth <= 700
    this.stage.setMargins({ top: small ? 78 : 66, bottom: Math.min(h * 0.3, small ? 194 : 124), side: small ? 4 : 14 })
  }

  // ---- Events -------------------------------------------------------------------

  take (event) {
    event.got = performance.now()
    if (event.type === 'snapshot') this.queue = []
    // Behind by a whole move (the tab slept): skip what is over.
    if (event.type === 'run' && this.queue.some(e => e.type === 'run')) this.queue = this.queue.filter(e => e.type === 'seats')
    this.queue.push(event)
    if (event.type === 'snapshot') { this.show = null; this.work() }
  }

  work () {
    while (this.queue.length && !this.show) this.handle(this.queue.shift())
  }

  handle (e) {
    const { stage } = this
    if (e.type === 'snapshot') {
      this.seat = e.seat
      this.options = e.options
      this.seats = e.seats
      this.score = e.score
      this.setMine()
      this.state = unfold(e.state)
      this.no = e.no
      this.measure()
      stage.setView('play', teamOf(e.seat))
      if (e.run) {
        this.phase = 'run'
        stage.setScore(e.run.goal === null ? e.score : e.score.map((n, t) => n - (e.run.goal === t)))
        this.play(e.run, e.run.at)
      } else {
        stage.setScore(e.score)
        if (e.phase === 'plan') this.beginPlan(e, e.plans)
        else { this.phase = 'wait'; this.redraw() }
      }
    }
    if (e.type === 'seats') { this.seats = e.seats; this.setMine(); this.redraw() }
    if (e.type === 'plan') { this.state = unfold(e.state); this.beginPlan(e, [null, null, null, null]) }
    if (e.type === 'clock' && this.phase === 'plan') { this.left = e.left; this.stopped = e.paused; this.endsAt = e.got + e.left }
    if (e.type === 'draft' && this.phase === 'plan') {
      // One's own arrows come back from the server; the hand on the screen knows better.
      if (!this.mine.includes(e.figure)) this.plans[e.figure] = e.plan
      this.drawPlans()
    }
    if (e.type === 'ready' && this.phase === 'plan') { this.ready = e.ready; this.drawPeople(); this.drawBar(); this.hint() }
    if (e.type === 'run') this.play(e, 0)
    if (e.type === 'over') { this.phase = 'over'; this.redraw(); this.say(''); this.onOver(e, teamOf(this.seat)) }
  }

  setMine () { this.mine = [0, 1, 2, 3].filter(i => this.seats[i].leader === this.seat) }

  beginPlan (e, plans) {
    this.phase = 'plan'
    this.no = e.no
    this.note = e.note
    this.ready = e.ready
    this.plans = plans
    this.wait = plans.map(p => p?.wait || 0)
    this.left = e.left
    this.stopped = false
    this.endsAt = e.got + e.left
    this.warned = false
    this.current = this.mine[0]
    this.stage.clearParty()
    this.measure()
    this.redraw()
  }

  redraw () {
    this.drawPeople()
    this.drawBar()
    this.drawPlans()
    this.hint()
  }

  play (e, at) {
    this.phase = 'run'
    this.drag = null
    this.plans = e.plans
    this.show = { move: e, path: player(e.track), t: at - WIND, scored: false }
    this.redraw()
    this.say('')
  }

  finishMove () {
    const { move, path } = this.show
    const end = path(path.seconds)
    Object.assign(this.state.ball, end.ball)
    this.state.men.forEach((m, i) => Object.assign(m, end.men[i], { z: 0 }))
    this.show = null
    this.score = move.score
    this.phase = 'wait'
    this.work()
  }

  // ---- Plans ---------------------------------------------------------------------

  setPlan (i, plan) {
    this.plans[i] = plan
    this.current = i
    this.warned = false
    this.drawPlans()
    this.hint()
    this.hand(i)
  }

  setWait (i, seconds) {
    this.wait[i] = Math.round(Math.min(LATEST, Math.max(0, seconds)) * 10) / 10
    if (this.plans[i]) this.setPlan(i, cleanPlan({ ...this.plans[i], wait: this.wait[i] }))
    else this.drawTune()
  }

  /** Whose arrow the sliders change. */
  pick (i) {
    this.current = i
    this.drawPlans()
  }

  /** Sends drafts one after another, always the latest, so nothing overtakes. */
  async hand (i) {
    this.unsent = (this.unsent || new Set()).add(i)
    if (this.sending) return
    this.sending = true
    try {
      while (this.unsent.size) {
        const [figure] = this.unsent, no = this.no
        this.unsent.delete(figure)
        if (this.phase !== 'plan') break
        await this.send({ type: 'draft', no, figure, plan: this.plans[figure] }).catch(() => {})
        await new Promise(resolve => setTimeout(resolve, 140))
      }
    } finally { this.sending = false; this.unsent.clear() }
  }

  pressGo () {
    if (this.phase !== 'plan') return
    const done = this.ready[this.mine[0]]
    if (done) return void this.send({ type: 'ready', no: this.no, on: false }).catch(() => {})
    const missing = this.mine.filter(i => !this.plans[i])
    if (missing.length && !this.warned) {
      this.warned = true
      const names = missing.map(i => ANIMALS[i].name).join(' und ')
      return this.say(missing.length > 1 ? `${names} haben noch keinen Weg. Drück noch einmal, wenn beide stehen bleiben sollen.` : `Der ${names} hat noch keinen Weg. Drück noch einmal, wenn er stehen bleiben soll.`)
    }
    this.firstTime = false
    this.send({ type: 'ready', no: this.no, on: true, plans: this.plans.map((p, i) => (this.mine.includes(i) ? p : null)) })
      .catch(() => this.say('Das kam nicht an. Versuch es noch einmal.'))
  }

  drawPlans () {
    const { stage, state } = this, dots = [], signs = []
    const dot = (x, y, r, c) => dots.push([x, y, r + 0.15, INK], [x, y, r, c])
    const colour = i => (this.mine.includes(i) ? OWN : PARTNER[teamOf(i)])
    const free = this.phase === 'plan' && this.mine.length && !this.ready[this.mine[0]]
    // Always straight. Its length is the strength and nothing else.
    const arrow = (o, { dx, dy }, from, length, color, scale = 0) => {
      const at = (d, side) => [o.x + dx * d - dy * side, o.y + dy * d + dx * side]
      const bar = (a, b, w, color, alpha) => signs.push({ points: [at(a, -w), at(b, -w), at(b, w), at(a, w)], color, alpha })
      if (scale) { // how strong it could be, with marks at the quarters
        bar(from, from + scale, 0.6, INK, 0.3)
        for (const q of [0.25, 0.5, 0.75, 1]) bar(from + scale * q - 0.12, from + scale * q + 0.12, q === 1 ? 1.2 : 0.6, '#ffffff', 0.75)
      }
      const head = Math.min(2.3, length), end = from + length
      for (const [grow, c] of [[0.2, INK], [0, color]]) {
        if (length > head) bar(from - grow, end - head + 0.05, 0.5 + grow, c)
        signs.push({ points: [at(end + grow * 1.9, 0), at(end - head - grow, 1.35 + grow * 1.6), at(end - head - grow, -1.35 - grow * 1.6)], color: c })
      }
    }
    const strength = i => strengthOf(i, this.plans[i].power)
    if (this.phase === 'plan') {
      const pair = [0, 1, 2, 3].filter(i => teamOf(i) === teamOf(this.seat) && this.plans[i])
        .sort((a, b) => this.mine.includes(a) - this.mine.includes(b)) // one's own on top
      if (pair.length) {
        const { stops, ball, path, meets } = forecast(state, this.plans.map((p, i) => (pair.includes(i) ? p : null)))
        // The whole way of the ball, if the others do nothing about it
        // First an arrow, as far as it goes straight on (it may bounce at once), then dots
        const end = path.at(-1), off = b => [(b.x - state.ball.x) * ball.dx + (b.y - state.ball.y) * ball.dy, Math.abs((b.x - state.ball.x) * ball.dy - (b.y - state.ball.y) * ball.dx)]
        const turn = ball ? path.findIndex((b, k) => off(b)[1] > 0.4 || off(b)[0] < (k ? off(path[k - 1])[0] : 0)) : -1
        const straight = ball && path.length ? Math.min(BALL_R + 6, off(path.at(turn < 0 ? -1 : Math.max(0, turn - 1)))[0]) : 0
        const pointed = straight > BALL_R + 2.4
        path.forEach((b, k) => {
          if (pointed && (turn < 0 || k < turn) && off(b)[0] < straight + 1) return
          if (Math.hypot(b.x - end.x, b.y - end.y) > BALL_R + 0.5) dot(b.x, b.y, 0.38 - 0.2 * k / path.length, '#ffffff') // smaller the later
        })
        if (end) signs.push({ ring: [end.x, end.y, BALL_R - 0.5, BALL_R + 0.15], color: INK }, { ring: [end.x, end.y, BALL_R - 0.35, BALL_R], color: '#ffffff' })
        for (const i of pair) {
          const b = meets[i]
          if (b && Math.hypot(b.x - state.ball.x, b.y - state.ball.y) > 1) signs.push({ ring: [b.x, b.y, 0, BALL_R + 0.15], color: INK }, { ring: [b.x, b.y, 0, BALL_R - 0.05], color: colour(i) })
          const m = state.men[i], p = this.plans[i], c = colour(i), stop = stops[i], far = Math.hypot(stop.x - m.x, stop.y - m.y)
          const length = strength(i) * ARROW.full
          for (let d = ARROW.from + length + 1.3; d < far - R - 0.4; d += 1.9) dot(m.x + p.dx * d, m.y + p.dy * d, 0.26, c)
          signs.push({ ring: [stop.x, stop.y, R - 0.45, R + 0.2], color: INK }, { ring: [stop.x, stop.y, R - 0.27, R + 0.02], color: c })
        }
        if (pointed) arrow(state.ball, ball, BALL_R + 0.5, straight - BALL_R - 0.5, '#ffffff')
        for (const i of pair) arrow(state.men[i], this.plans[i], ARROW.from, strength(i) * ARROW.full, colour(i), free && this.mine.includes(i) ? ARROW.full : 0)
      }
    } else if (this.show && this.show.t < 0) {
      // Now everyone's plan is on the table.
      this.plans.forEach((p, i) => { if (p) arrow(state.men[i], p, ARROW.from, strength(i) * ARROW.full, colour(i)) })
    }
    stage.drawDots(dots)
    stage.drawSigns(signs)
    // The number stands at the arrow you changed last, the one the slider moves.
    const el = this.el.strong, i = this.current
    el.hidden = !free || !this.mine.includes(i) || !this.plans[i]
    if (!el.hidden) {
      const m = state.men[i], p = this.plans[i], t = tip(i, m, p), finger = this.drag?.i === i && this.drag.touch
      const at = finger ? stage.toScreen(t.x, t.y) : stage.toScreen(t.x + p.dx * 2.8, t.y + p.dy * 2.8)
      const [w, h] = stage.size()
      el.textContent = `${Math.round(strength(i) * 100)} %`
      el.style.transform = `translate(${Math.round(Math.min(w - 30, Math.max(30, at.x)))}px, ${Math.round(Math.min(h - 20, Math.max(20, at.y - (finger ? 58 : 0))))}px) translate(-50%, -50%)`
    }
    this.drawTune()
    const planning = this.phase === 'plan'
    stage.mark(planning ? this.mine.map(i => ({ ...state.men[i], color: i === this.current ? OWN : '#fff6d8' })) : [])
    this.stage.toys.forEach((t, i) => { t.wind = (planning || this.show) && this.plans[i] ? this.plans[i].power : 0 })
    const shown = this.phase === 'plan' || this.show?.t < 0
    const late = shown ? [0, 1, 2, 3].filter(i => this.plans[i]?.wait) : []
    this.el.late.forEach((el, k) => {
      el.hidden = late[k] === undefined
      if (el.hidden) return
      const m = state.men[late[k]], p = stage.toScreen(m.x, m.y, 9.5)
      el.textContent = later(this.plans[late[k]].wait)
      el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`
    })
  }

  // ---- Hand and keyboard ------------------------------------------------------------

  listen () {
    const { canvas } = this.stage
    this.off = []
    const on = (el, type, fn) => { el.addEventListener(type, fn); this.off.push(() => el.removeEventListener(type, fn)) }
    canvas.tabIndex = 0
    canvas.setAttribute('role', 'application')
    canvas.setAttribute('aria-label', 'Spielfeld')
    const free = () => this.phase === 'plan' && this.mine.length && !this.ready[this.mine[0]]
    on(canvas, 'pointerdown', e => {
      if (!free() || this.drag) return
      // A tap on the head or on the stand both count.
      const far = i => Math.min(...[0, 3, 6].map(h => { const p = this.stage.toField(e.clientX, e.clientY, h), m = this.state.men[i]; return p ? Math.hypot(p.x - m.x, p.y - m.y) : 99 }))
      const [near] = [...this.mine].sort((a, b) => far(a) - far(b))
      const touch = e.pointerType === 'touch', p = this.stage.toField(e.clientX, e.clientY)
      // An arrow that is there already can be taken by its tip and changed.
      const tips = p ? this.mine.filter(i => this.plans[i]).map(i => { const t = tip(i, this.state.men[i], this.plans[i]); return { i, x: t.x - p.x, y: t.y - p.y, d: Math.hypot(t.x - p.x, t.y - p.y) } }).sort((a, b) => a.d - b.d) : []
      const held = tips[0] && tips[0].d < (touch ? 4.5 : 2.6) && tips[0].d < far(near) ? tips[0] : null
      if (!held && far(near) > (touch ? 6 : 4.2)) return
      this.drag = { i: held ? held.i : near, id: e.pointerId, touch, x: held?.x || 0, y: held?.y || 0, from: [e.clientX, e.clientY] }
      this.pick(this.drag.i)
      canvas.setPointerCapture(e.pointerId)
    })
    on(canvas, 'pointermove', e => {
      if (!this.drag || e.pointerId !== this.drag.id || !free()) return
      const { i, from } = this.drag, p = this.stage.toField(e.clientX, e.clientY)
      if (!p || (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 5)) return
      this.drag.from = null // a mere tap changes nothing
      const aim = aimAt(i, this.state.men[i], p.x + this.drag.x, p.y + this.drag.y)
      this.setPlan(i, aim && cleanPlan({ ...aim, wait: this.wait[i] }))
    })
    const drop = e => { if (this.drag?.id === e.pointerId) { this.drag = null; this.drawPlans() } }
    on(canvas, 'pointerup', drop)
    on(canvas, 'pointercancel', drop)
    on(window, 'keydown', e => {
      if (!free() || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return
      const arrow = e.key.startsWith('Arrow')
      if (e.target.closest?.(arrow ? 'input' : 'button')) return // these keys belong to the control
      const i = this.current ?? this.mine[0], p = this.plans[i]
      const flip = teamOf(this.seat) ? -1 : 1
      const now = p || { dx: flip, dy: 0, power: powerOf(i, 0.5), wait: this.wait[i] }
      const turn = { ArrowLeft: -1, ArrowRight: 1 }[e.key], push = { ArrowUp: 1, ArrowDown: -1 }[e.key]
      if (turn && p) { const a = Math.atan2(p.dy, p.dx) + turn * (e.shiftKey ? 0.015 : 0.06); this.setPlan(i, cleanPlan({ ...p, dx: Math.cos(a), dy: Math.sin(a) })) } else if (turn || push) this.setPlan(i, cleanPlan({ ...now, power: powerOf(i, Math.min(1, Math.max(0.05, strengthOf(i, now.power) + (p ? (push || 0) * 0.05 : 0)))) }))
      else if (/^[cv]$/i.test(e.key)) this.setWait(i, this.wait[i] + (/v/i.test(e.key) ? 0.1 : -0.1))
      else if ((e.key === 'w' || e.key === 'W') && this.mine.length > 1) this.pick(mate(i))
      else if (e.key === 'Enter') this.pressGo()
      else return
      e.preventDefault()
    })
    this.stage.framed = () => this.drawPlans()
    this.off.push(() => { this.stage.framed = null })
  }

  // ---- Every picture --------------------------------------------------------------------

  frame (dt) {
    const { stage, show } = this
    if (!show) {
      this.work()
      if (this.show) return
      const pose = { ball: this.state.ball, men: this.state.men.map((m, i) => { const p = this.phase === 'plan' && this.plans[i]; return p ? { ...m, a: Math.atan2(p.dx, p.dy) } : m }) }
      stage.busy = Boolean(this.drag)
      stage.pose(pose, dt)
      return this.tickClock()
    }
    stage.busy = true
    const before = show.t
    show.t += dt
    if (before < 0 && show.t >= 0) this.drawPlans()
    if (show.t < 0) return stage.pose({ ball: this.state.ball, men: this.state.men.map((m, i) => { const p = this.plans[i]; return p ? { ...m, a: Math.atan2(p.dx, p.dy) } : m }) }, dt)
    stage.pose(show.path(show.t), dt, { running: true })
    const { goal, hits, score } = show.move
    if (goal !== null && !show.scored) {
      const hit = hits.find(h => h[1] === 'goal')
      if (!hit || show.t >= hit[0] / 60) {
        show.scored = true
        stage.setScore(score, true)
        stage.party(goal)
        this.say(`Tor für ${PAIR[goal]}!`, goal ? 'big blue' : 'big')
        this.el.live.textContent = `Spielstand ${score[0]} zu ${score[1]}`
      }
    }
    if (show.t >= show.path.seconds + (goal === null ? 0.3 : calm ? 1.4 : 2.2)) this.finishMove()
  }

  tickClock () {
    if (this.phase !== 'plan' || this.left === null || !this.el.clock) return
    const s = Math.max(0, Math.ceil((this.stopped ? this.left : this.endsAt - performance.now()) / 1000))
    if (s === this.shownSeconds) return
    this.shownSeconds = s
    this.el.clock.textContent = s
    this.el.clock.classList.toggle('hurry', s <= 5)
  }

  close () {
    this.off.forEach(f => f())
    const i = this.stage.listeners.indexOf(this.frame)
    if (i >= 0) this.stage.listeners.splice(i, 1)
    this.stage.busy = false
    this.stage.drawDots([])
    this.stage.drawSigns([])
    this.stage.mark([])
    this.stage.clearParty()
    this.root.innerHTML = ''
  }
}
