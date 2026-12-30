// The table all card games share: it shows what happens and asks the player.
// The game itself runs in an engine, either in this page (local.js) or on the
// server (a room). Both send the same events, seen from this player's seat,
// which is always seat 0. A game extends CardTable with what only it knows.
import '@fontsource/zilla-slab/latin-700.css'
import { History } from '../../ui/history.js'
import { INDEX_STYLES } from '../../table3d/cardFaces.js'
import { Stage } from '../../table3d/stage.js'
import { placesFor } from '../../table3d/layout.js'
import { Packet } from '../../table3d/animator.js'
import { Hud } from '../../ui/hud.js'
import { Chat } from '../../ui/chat.js'
import { LastTrick } from '../../ui/lastTrick.js'
import { RoomDialog } from '../../ui/room.js'
import { RoomConnection, createRoom, joinRoom, savedName, saveName, savedToken, saveToken, errorText } from '../../net/room.js'
import { cleanName } from '../../net/names.js'
import { LocalGame } from './local.js'
import { handSize } from './tricks.js'

const HAND_ORDER = ['diamonds', 'clubs', 'hearts', 'spades'] // red and black alternate, spades on the right
export const SUIT_NAMES = { clubs: 'Kreuz', diamonds: 'Karo', hearts: 'Herz', spades: 'Pik' }
const RANK_NAMES = { 11: 'Bube', 12: 'Dame', 13: 'König', 14: 'Ass' }
const NAMES = { 4: ['Du', 'Emil', 'Nora', 'Ida'], 3: ['Du', 'Emil', 'Ida'] }
export const cardName = c => `${SUIT_NAMES[c.suit]} ${RANK_NAMES[c.rank] || c.rank}`
const list = names => names.join(', ').replace(/, ([^,]*)$/, ' und $1')
const STOPPED = Symbol('another game has started')

const store = {
  get (key, fallback) { try { return localStorage.getItem(`kartenspiele.${key}`) || fallback } catch { return fallback } },
  set (key, value) { try { localStorage.setItem(`kartenspiele.${key}`, value) } catch { /* private mode */ } }
}
const savedOptions = rules => { try { return rules.normalize(JSON.parse(store.get(rules.id, '{}'))) } catch { return rules.normalize({}) } }

/**
 * Table: the CardTable of a game. `room`: null = alone, 'neu' = open or enter
 * a room, otherwise the code of a room.
 */
export async function mountTable (Table, container, { onExit, room = null, setRoom, openRoom }) {
  // The faces are painted once, so the font has to be there first.
  await document.fonts.load('700 100px "Zilla Slab"').catch(() => {})
  container.innerHTML = '<div class="table3d"><div class="table3d-view"></div></div>'
  const root = container.firstElementChild
  const stage = new Stage(root.firstElementChild, {
    quality: store.get('grafik', 'auto'),
    indexStyle: store.get('buchstaben', 'de'),
    players: savedOptions(Table.rules).players
  })
  const table = new Table(stage, root, { onExit, setRoom, openRoom, online: room !== null })
  if (room === null) table.setup()
  else table.enter(room === 'neu' ? '' : room)
  if (new URLSearchParams(location.search).has('debug')) window.__table = { stage, game: table }
  return { unmount: () => table.dispose() }
}

/**
 * A game defines `static rules`: { id, Game, view, normalize, inPlay, describe,
 * teams(players), Panels, emptyHistory }, and the methods plate(seat),
 * leadText(), on_… for its own events and ask_… for its own questions.
 * It has to keep the names of the methods below in mind; those marked "Hook"
 * are there to be replaced.
 */
export class CardTable {
  constructor (stage, root, { onExit, setRoom, openRoom, online }) {
    this.stage = stage
    this.anim = stage.animator
    this.online = online
    this.setRoom = setRoom
    this.openRoom = openRoom
    this.leave = () => { this.leaveRoom(); onExit() }
    this.run = 0 // counts up whenever the current flow is dropped
    this.auto = false
    this.playing = false
    this.queue = [] // events that are not shown yet
    this.source = null // where the game runs: LocalGame or RoomConnection
    this.options = savedOptions(this.rules)
    this.names = NAMES[this.players]
    this.standIns = []
    this.byKey = new Map(stage.deck.map(c => [c.key, c]))
    this.newGame()
    this.hovered = null
    this.clearTable()

    this.hud = new Hud(root, {
      names: this.names,
      places: stage.layout.places,
      quality: stage.quality,
      indexStyle: stage.indexStyle,
      onExit: this.leave,
      onHistory: () => this.history.toggle(),
      onCall: () => this.accuse(),
      onReport: seat => this.report(seat),
      onChat: () => this.chat.toggle(),
      onNewGame: () => (online ? this.showRoom() : this.setup()),
      onAuto: on => this.setAuto(on),
      onQuality: q => { store.set('grafik', q); stage.setQuality(q); this.hud.setLevel(stage.quality, stage.level) },
      onIndexStyle: s => { store.set('buchstaben', s); stage.setIndexStyle(s); this.history.show(this.history.shown) }
    })
    this.history = new History(root, {
      names: this.names,
      label: rank => INDEX_STYLES[stage.indexStyle][rank] || rank,
      empty: this.rules.emptyHistory,
      onToggle: on => { this.hud.setPressed('history', on); if (on) this.chat?.toggle(false) }
    })
    this.lastView = new LastTrick(root)
    this.hud.show('chat', false)
    this.panels = new this.rules.Panels(root, this.names)
    if (online) {
      this.chat = new Chat(root, {
        errorText,
        onSend: text => this.source.send({ type: 'chat', text }),
        onToggle: on => { this.hud.setPressed('chat', on); if (on) this.history.toggle(false) },
        onUnread: n => this.hud.setCount('chat', n)
      })
      this.hud.setLabel('new', 'Raum')
      this.roomDialog = new RoomDialog(root, {
        onAct: action => this.act(action),
        onOptions: () => this.roomOptions(),
        onLeave: this.leave,
        describe: this.rules.describe,
        partners: this.rules.teams
      })
    }
    this.hud.setLevel(stage.quality, stage.level)
    stage.on('level', () => this.hud.setLevel(stage.quality, stage.level))
    stage.on('layout', () => { this.settle(); this.placeHud() })
    stage.on('frame', () => this.hud.setFps(stage.fps))
    this.placeHud()
    this.seatPlayers()
    this.settle()

    const c = stage.canvas
    c.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return
      const card = this.pick(e)
      this.hover(card)
      if (!card && this.pickTable(e)) c.style.cursor = 'pointer'
    })
    c.addEventListener('pointerleave', () => this.hover(null))
    c.addEventListener('click', e => {
      const card = this.pick(e)
      if (card) this.choose(card)
      else if (this.pickTable(e)) this.showLast()
    })
    this.onKey = e => this.key(e)
    addEventListener('keydown', this.onKey)
    // Nothing moves in a hidden tab. Back again, the table does not replay
    // what was missed but shows how things stand.
    this.onVisible = () => {
      if (!document.hidden && this.queue.length > 6 && this.room?.playing) this.source?.refresh?.()
    }
    document.addEventListener('visibilitychange', this.onVisible)
  }

  dispose () {
    this.disposed = true
    this.stop()
    this.source?.close()
    this.source = null
    removeEventListener('keydown', this.onKey)
    document.removeEventListener('visibilitychange', this.onVisible)
    this.stage.dispose()
  }

  /** Drops the running flow: every step of it that is still waiting ends. */
  stop () {
    this.run++
    this.queue = []
    this.closePrompt()
    this.calling = this.endCall = null
    this.panels.clear()
    this.anim.finish()
    this.wake?.()
  }

  newGame () {
    this.dealer = 0
    this.totals = this.scoreNames().map(() => 0)
    this.round = 0
  }

  get rules () { return this.constructor.rules }
  get players () { return this.options.players }
  inPlay (card) { return this.rules.inPlay(card, this.players) }

  /** Adapts the table to the number of players and the options. */
  seatPlayers () {
    const { stage, players, names } = this
    this.clearTable()
    this.cards = stage.deck.filter(c => this.inPlay(c))
    this.hud.setPlayers(names, placesFor(players)) // before the table, which places them anew
    stage.setPlayers(players, card => this.inPlay(card))
    this.setNames(names, this.standIns)
    this.history.reset(names)
    // Looking things up would make catching each other pointless.
    if (this.options.reneging) this.history.toggle(false)
    this.hud.show('history', !this.options.reneging)
    this.hud.show('call', this.options.reneging)
    this.hud.setRules(this.round || this.playing ? this.rules.describe(this.options) : '')
    this.updateCallable()
    this.placeHud()
    this.updatePlates([])
    this.updateScore()
  }

  setNames (names, standIns = []) {
    this.names = ['Du', ...names.slice(1).map(cleanName)]
    this.standIns = standIns
    this.hud.setNames(this.names, standIns)
    this.panels.names = this.names
    this.history.names = this.names
  }

  clearTable () {
    const each = () => Array.from({ length: this.players }, () => [])
    this.hands = each()
    this.piles = each()
    this.caught = null
    this.called = false // one accusation per round
    this.calling = null
    this.trick = []
    this.last = null // the trick taken last: { cards: [{ seat, suit, rank }], winner }
    this.trickSeed = 0
    this.selected = new Set()
    this.pickedUp = false
  }

  // ---- Alone against the computer ------------------------------------------

  async setup () {
    if (this.panels.setupEl.open) return
    const options = await this.panels.setup(this.options, { cancel: this.playing ? 'Weiterspielen' : 'Verlassen' })
    if (this.disposed) return
    if (!options) {
      if (!this.playing) this.leave()
      return
    }
    store.set(this.rules.id, JSON.stringify(options))
    this.source?.close()
    const { auto } = this
    const onEvent = event => { if (this.source === source || !this.source) this.receive(event) }
    let source = null
    this.source = null
    source = new LocalGame({ ...this.rules, options, names: NAMES[options.players], auto, onEvent })
    this.source = source
    source.start()
  }

  // ---- In a room -----------------------------------------------------------

  /** Enters the room with this code; without one, asks for it or opens a new room. */
  enter (code, error = '') {
    const token = code && savedToken(code)
    if (token) return this.connect(code, token)
    this.roomDialog.ask({
      code,
      error,
      name: savedName(),
      onCancel: this.leave,
      onGo: async (name, wanted) => {
        const joined = wanted ? await joinRoom(wanted, name) : await createRoom(this.rules.id, name, savedOptions(this.rules))
        saveName(name)
        saveToken(joined.code, joined.token)
        if (!this.disposed) this.connect(joined.code, joined.token)
      }
    })
  }

  connect (code, token) {
    this.code = code
    this.setRoom(code)
    this.source = new RoomConnection({
      code,
      token,
      onEvent: event => {
        if (event.type === 'room') this.showRoomState(event)
        else if (event.type === 'chat') this.hear(event.message)
        else if (event.type === 'chats') {
          this.chat.clear()
          event.messages.forEach(m => this.hear(m, false))
        } else this.receive(event)
      },
      onState: state => {
        this.hud.setNotice(state === 'lost' ? 'Verbindung unterbrochen, neuer Versuch …' : '')
        if (state !== 'gone') return
        saveToken(code, null)
        this.source = this.room = null
        this.playing = false
        this.stop()
        this.setRoom('neu')
        this.enter('', errorText('no-room'))
      }
    })
  }

  leaveRoom () {
    if (!this.online || !this.source) return
    // During a game the seat stays reserved, the link leads back to it.
    if (!this.room?.playing) saveToken(this.code, null)
    this.source.send({ type: 'leave' }).catch(() => {})
  }

  showRoomState (room) {
    if (room.game !== this.rules.id) {
      // Nothing of the other game may reach this table; the seat is kept.
      this.source.close()
      this.source = null
      return this.openRoom(room.game, room.code)
    }
    const before = this.room
    this.room = room
    this.roomDialog.update(room)
    this.hud.show('chat', room.playing)
    if (!room.playing) { this.chat.toggle(false); this.chat.clear(); this.hud.clearBubbles() }
    if (room.playing) {
      if (!before?.playing) this.roomDialog.hide()
      return
    }
    // After the last round the result is read first; stopping a game ends it at once.
    if (before?.playing && !this.over && !this.queue.some(e => e.type === 'score' && e.won !== null)) { this.stop(); this.playing = false }
    if (!this.playing) this.showRoom()
  }

  /** Someone in the room wrote something. */
  hear ({ from, name, text }, isNew = true) {
    const mine = from === this.room.you
    this.chat.add({ name: cleanName(name), text, mine }, isNew)
    if (!isNew || mine || this.chat.open) return
    const place = id => this.room.members.find(m => m.id === id)?.place
    this.hud.bubble((place(from) - place(this.room.you) + this.players) % this.players, text)
  }

  showRoom () { if (this.room) this.roomDialog.show(this.room) }

  /** The host changes the rules. */
  async roomOptions () {
    const options = await this.panels.setup(this.room.options, { title: 'Regeln', ok: 'Übernehmen', cancel: 'Abbrechen' })
    if (!options || this.disposed) return
    store.set(this.rules.id, JSON.stringify(options))
    this.act({ type: 'options', options })
  }

  async act (action) {
    try {
      await this.source?.send(action)
    } catch (error) {
      if (this.disposed) return
      // Sent twice, because someone else confirmed the score at the same moment.
      if (action.type === 'next' && error.message === 'not-now') return
      this.hud.say(errorText(error.message))
      this.roomDialog?.setError(errorText(error.message))
      // The question is still open, so ask again.
      if (this.lastWait?.seats.includes(0) && !this.queue.length && !['options', 'sit', 'start', 'accuse', 'stop'].includes(action.type)) this.prompt(this.lastWait)
    }
  }

  // ---- What happens --------------------------------------------------------

  receive (event) {
    if (this.disposed) return
    if (event.type === 'snapshot') {
      // A new game, or the connection was lost: show the table as it is now.
      this.stop()
      this.queue = [event]
      this.follow()
      return
    }
    this.queue.push(event)
    this.wake?.()
  }

  /** Shows one event after the other. */
  async follow () {
    const run = this.run
    // Every step goes through here, so an old game can never move the cards of a new one.
    const step = async promise => {
      const value = await promise
      if (run !== this.run) throw STOPPED
      return value
    }
    try {
      for (;;) {
        await step(this.calling) // the table waits while someone is being accused
        // Whoever was away (another tab, a slow phone) catches up quickly.
        this.anim.speed = this.queue.length > 30 ? 12 : this.queue.length > 8 ? 4 : 1
        const event = this.queue.shift()
        if (event) await this[`on_${event.type}`]?.(event, step)
        else if (!this.source?.idle?.()) await step(new Promise(resolve => { this.wake = resolve }))
      }
    } catch (error) {
      if (error !== STOPPED) throw error
    }
  }

  on_snapshot (e) {
    this.options = this.rules.normalize(e.options)
    this.names = e.names
    this.standIns = e.standIns
    this.playing = true
    this.over = false
    this.round = e.round
    this.dealer = e.dealer
    this.totals = e.totals
    this.seatPlayers()
    this.restore(e)
    this.updateScore()
    this.auto = e.auto
    this.hud.setPressed('auto', e.auto)
    if (!e.round) return // everything else comes with the events
    this.anim.finish()
    this.called = e.called
    this.pickedUp = Boolean(e.hand)
    // Known cards go where they are, the others fill up the rest.
    const lastRound = e.rounds.at(-1)?.tricks || []
    const known = new Set([...(e.hand || []), ...e.trick.map(c => c.card), ...lastRound.flatMap(t => t.cards.map(c => c.card))])
    const others = this.cards.filter(c => !known.has(c.key))
    const card = (key, seat) => Object.assign(key ? this.byKey.get(key) : others.pop(), { seat })
    this.trick = e.trick.map(c => card(c.card, c.seat))
    this.piles = this.piles.map((_, seat) => lastRound.length
      ? lastRound.filter(t => t.winner === seat).map(t => t.cards.map(c => card(c.card, c.seat)))
      : Array.from({ length: e.taken[seat] }, () => Array.from({ length: this.players }, () => card(null, seat))))
    this.hands = e.counts.map((count, seat) => seat === 0 && e.hand
      ? e.hand.map(key => card(key, 0))
      : Array.from({ length: count }, () => card(null, seat)))
    this.sortHand()
    this.trickSeed = this.tricksDone + this.round * 17
    this.last = e.last && { winner: e.last.winner, cards: e.last.cards.map(c => ({ seat: c.seat, suit: this.byKey.get(c.card).suit, rank: this.byKey.get(c.card).rank })) }
    this.history.restore(e.rounds.map(r => Object.assign(
      r.tricks.map(t => ({ winner: t.winner, cards: t.cards.map(c => ({ seat: c.seat, suit: this.byKey.get(c.card).suit, rank: this.byKey.get(c.card).rank })) })),
      { heads: this.roundHeads(r) })))
    this.settle()
    this.updateCallable()
    this.stage.setDimmed([])
    this.updateScore()
    if (e.result) this.queue.unshift({ type: 'score', ...e.result }, e.wait)
    else this.queue.unshift(e.wait)
  }

  /** Hook: what else a snapshot brings. */
  restore (e) {}
  /** Hook: a line below each name in the history of a round, or null. */
  roundHeads (round) { return null }

  on_names (e) { this.setNames(e.names, e.standIns) }

  async on_deal (e, step) {
    const { anim, stage, players } = this
    const { layout } = stage
    this.closePrompt()
    stage.setDimmed([])
    this.hovered = null
    this.round = e.round
    this.dealer = e.dealer
    this.clearTable()
    this.lastView.hide()
    this.updateCallable()
    this.updateScore()
    this.history.newRound()
    this.updatePlates([])
    this.hud.say('Es wird gegeben')

    // Shuffle, then every card back onto the deck. Which card is which does
    // not matter yet: the engine tells when it may be known.
    const cards = [...this.cards]
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]]
    }
    await step(Promise.all(cards.map((c, i) => anim.move(c, layout.deck(i), { duration: 0.55, delay: i * 0.006, arc: 5 }))))
    await step(anim.wait(0.15))

    // Deal from the top of the deck, clockwise from the dealer's left
    const flights = []
    const size = handSize(players)
    for (let i = 0; i < cards.length; i++) {
      const card = cards[cards.length - 1 - i]
      const seat = (this.dealer + 1 + i) % players
      const slot = this.hands[seat].length
      card.seat = seat
      this.hands[seat].push(card)
      const to = seat ? layout.rack(seat, slot, size) : layout.dealt(slot)
      flights.push(anim.move(card, to, { delay: i * 0.052, duration: 0.42, arc: seat ? 9 : 4, flex: 0.35, turn: seat ? 0 : 0.5, ease: 'out' }))
    }
    await step(Promise.all(flights))
  }

  async on_pickup (e, step) {
    if (!e.hand) return
    e.hand.forEach((key, i) => this.exchange(this.byKey.get(key), this.hands[0][i]))
    this.sortHand()
    this.pickedUp = true
    await step(Promise.all(this.hands[0].map((c, i) => this.anim.move(c, this.homePose(0, i), { delay: i * 0.035, duration: 0.55, arc: 3 }))))
  }

  /** Shows cards going from seat to seat, all at the same time. target(seat): who gets the cards of a seat. */
  async showPassing (e, target, text, step) {
    const { anim, hands, stage } = this
    this.closePrompt()
    this.selected.clear()
    this.hovered = null
    this.hud.say(text)
    const known = key => this.byKey.get(key)
    const giver = e.seats.find(seat => target(seat) === 0)
    // Before the cards of the others are picked: this can move them around.
    if (giver !== undefined) e.got.forEach((key, i) => this.exchange(known(key), hands[giver][i]))
    const gifts = hands.map((hand, seat) => (!e.seats.includes(seat) ? [] : seat === 0 ? e.sent.map(known) : hand.slice(0, e.count)))
    const arrived = gifts[giver] || []
    gifts.forEach((cards, seat) => cards.forEach(c => {
      hands[seat].splice(hands[seat].indexOf(c), 1)
      c.seat = target(seat)
      hands[c.seat].push(c)
    }))
    this.sortHand()
    this.selected = new Set(arrived) // the new cards stand out for a moment
    const given = gifts.flat()
    await step(Promise.all(hands.flatMap((hand, seat) => hand.map((c, i) =>
      anim.move(c, this.homePose(seat, i), given.includes(c) ? { duration: 0.9, arc: 9 } : { duration: 0.4 })))))
    if (arrived.length) {
      this.hud.say(`Von ${this.names[giver]}: ${arrived.map(cardName).join(', ')}`)
      await step(anim.wait(1.5))
      this.selected.clear()
      hands[0].forEach((c, i) => anim.move(c, stage.layout.hand(i, hands[0].length), { duration: 0.25 }))
    }
    await step(anim.wait(0.4))
  }

  async on_play ({ seat, card: key }, step) {
    if (seat === 0) this.closePrompt()
    if (seat || this.auto) await step(this.anim.wait(0.28))
    const card = this.byKey.get(key)
    const hand = this.hands[seat]
    if (seat) this.exchange(card, hand[Math.floor(Math.random() * hand.length)])
    this.hud.announce(`${this.names[seat]}: ${cardName(card)}`)
    await step(this.toMiddle(seat, card))
  }

  async on_trick ({ winner }, step) { await this.collect(winner, step) }

  async on_accused ({ seat, by }, step) {
    if (by === 0) { this.called = true; this.updateCallable() }
    this.hud.say(by ? `${this.names[by]} meldet ${seat ? this.names[seat] : 'dich'}, aber es war alles richtig` : `${this.names[seat]} hat richtig gespielt`)
    await step(this.anim.wait(1.6))
  }

  async on_caught ({ seat, by }, step) {
    this.closePrompt()
    this.endCall?.()
    this.hud.say(!seat ? `${this.names[by]}: Du hast falsch gespielt!` : by ? `${this.names[by]} erwischt ${this.names[seat]}!` : `Erwischt, ${this.names[seat]}!`)
    await step(this.anim.wait(1.9))
  }

  async on_score (e, step) {
    this.closePrompt()
    this.over = e.won !== null
    this.lastView.hide()
    this.hud.setCallable([])
    this.totals = e.totals
    this.scored(e)
    this.updatePlates([])
    this.updateScore()
    this.hud.say('Runde gespielt')
    await step(this.anim.wait(0.6))
    if (!this.over && this.auto) return void await step(this.anim.wait(1.5))
    const { run } = this
    this.panels.result({ ...e, options: this.options, online: this.online }).then(() => {
      if (run !== this.run) return
      if (!this.over) {
        this.act({ type: 'next' })
        return
      }
      this.playing = false
      this.over = false
      if (this.online) this.showRoom()
      else this.setup()
    })
  }

  /** Hook: what else a score brings. */
  scored (e) {}

  // ---- Questions to the player ---------------------------------------------

  on_wait (e) {
    this.lastWait = e
    this.updatePlates(e.phase === 'result' ? [] : e.seats)
    const mine = e.seats.includes(0)
    if (mine) {
      if (this.asked !== e.id) this.prompt(e)
      return
    }
    this.closePrompt()
    if (!e.seats.length) return
    const names = list(e.seats.map(s => this.names[s]))
    const is = e.seats.length > 1 ? 'sind' : 'ist'
    this.hud.say(this.waitText(e.phase, names) || (e.phase === 'play' ? `${names} ${is} dran` : this.online ? `Warte auf ${names}` : ''))
  }

  /** Hook: what the others are doing in a phase of this game. */
  waitText (phase, names) { return '' }

  prompt (e) {
    if (this.auto) return this.hud.say('Automatisch')
    // Automatic was switched off after the score had passed without a dialog.
    if (e.phase === 'result') { if (!this.panels.resultEl.open) this.act({ type: 'next' }); return }
    this.asked = e.id
    const { hud, panels } = this
    // An answer only counts while its question is open.
    const answer = action => { if (this.asked === e.id) { this.closePrompt(); this.act(action) } }
    if (this[`ask_${e.phase}`]) {
      this[`ask_${e.phase}`](answer)
    } else if (e.phase === 'review') {
      panels.accuse(this.opponents, true).then(seat => answer(seat === null ? { type: 'done' } : { type: 'accuse', seat }))
    } else if (e.phase === 'play') {
      const hand = this.hands[0]
      const legal = hand.filter(c => e.legal.includes(c.key))
      hud.say(this.trick.length ? `${SUIT_NAMES[this.trick[0].suit]} ist angespielt` : this.leadText(legal, hand))
      this.stage.setDimmed(hand.filter(c => !legal.includes(c)))
      this.answer = { legal, resolve: card => answer({ type: 'play', card: card.key }) }
    }
  }

  /** Takes back whatever the player is being asked. */
  closePrompt () {
    if (this.asked == null) return
    const { phase } = this.lastWait
    this.asked = null
    this.answer = null
    if (phase === 'play') this.stage.setDimmed([])
    // While someone accuses, the panel belongs to that question.
    else if (phase !== 'result') this.panels.close()
  }

  /** Lets the player mark n cards of the hand; title and text explain what for. */
  selectCards (n, title, text) {
    this.selected.clear()
    return new Promise(resolve => {
      const show = this.panels.pass(n, title, text, () => resolve([...this.selected]))
      show(0)
      this.answer = {
        legal: this.hands[0],
        resolve: card => {
          if (this.selected.has(card)) this.selected.delete(card)
          else {
            // One too many: the first one goes back.
            if (this.selected.size === n) this.selected.delete([...this.selected][0])
            this.selected.add(card)
          }
          this.hands[0].forEach((c, i) => this.anim.move(c, this.homePose(0, i), { duration: 0.16, ease: 'out' }))
          show(this.selected.size)
        }
      }
    })
  }

  // ---- Reneging ------------------------------------------------------------

  /** Hook: who can be accused. */
  get opponents () { return this.names.map((_, seat) => seat).filter(seat => seat !== 0) }

  /** Names can be clicked as long as someone can be reported. */
  updateCallable () {
    this.hud.setCallable(this.options.reneging && this.playing && this.tricksDone && !this.called ? this.opponents : [])
  }

  /** The player reports someone by name. */
  report (seat) {
    if (this.called || this.calling || !this.tricksDone || !this.playing) return
    this.called = true
    this.updateCallable()
    this.act({ type: 'accuse', seat })
  }

  /** "Melden": the player accuses someone. */
  async accuse () {
    if (this.called || this.calling || !this.panels.ask.hidden || !this.tricksDone || !this.playing) {
      this.hud.say(this.called ? errorText('already-called') : errorText('too-early'))
      return
    }
    const { run } = this
    let done
    this.calling = new Promise(resolve => { done = resolve })
    this.endCall = () => { this.panels.close(); done(null) }
    const seat = await Promise.race([this.panels.accuse(this.opponents, false), this.calling])
    if (run !== this.run) return
    this.calling = this.endCall = null
    if (typeof seat === 'number') {
      this.called = true
      this.updateCallable()
      this.act({ type: 'accuse', seat })
    }
    done()
  }

  // ---- Cards ---------------------------------------------------------------

  get taken () { return this.piles.map(p => p.length) }
  get tricksDone () { return this.taken.reduce((a, b) => a + b) }

  sortHand () {
    this.hands[0].sort((a, b) => HAND_ORDER.indexOf(a.suit) - HAND_ORDER.indexOf(b.suit) || a.rank - b.rank)
  }

  /** Where card i of a hand belongs right now. */
  homePose (seat, i) {
    const { layout } = this.stage
    const hand = this.hands[seat]
    if (seat) return layout.rack(seat, i, hand.length)
    if (!this.pickedUp) return layout.dealt(i)
    return layout.hand(i, hand.length, this.selected.has(hand[i]) ? 1.6 : hand[i] === this.hovered ? 1 : 0)
  }

  /**
   * The table does not know the cards of others, so any card stands for them,
   * back to the player. Once a card becomes known, it trades places with the
   * one that stood for it; from the back nobody can tell.
   */
  exchange (card, standIn) {
    if (card === standIn) return
    const lists = [...this.hands, ...this.piles.flat()]
    const at = c => { const list = lists.find(l => l.includes(c)); return list && { list, i: list.indexOf(c) } }
    const a = at(card), b = at(standIn)
    if (a) a.list[a.i] = standIn
    if (b) b.list[b.i] = card
    const pose = card.getPose()
    card.setPose(standIn.getPose())
    standIn.setPose(pose);
    [card.seat, standIn.seat] = [standIn.seat, card.seat]
  }

  toMiddle (seat, card) {
    const { anim, stage: { layout } } = this
    const hand = this.hands[seat]
    hand.splice(hand.indexOf(card), 1)
    this.hovered = null
    const order = this.trick.push(card) - 1
    hand.forEach((c, i) => anim.move(c, this.homePose(seat, i), { duration: 0.35, delay: 0.08 }))
    return anim.move(card, layout.trickCards(this.trick.map(c => c.seat), this.trickSeed)[order], { duration: 0.52, arc: seat ? 7 : 2, flex: 0.45 })
  }

  async collect (seat, step) {
    const { anim, stage } = this
    const { layout } = stage
    this.lastView.hide()
    const best = this.trick.find(c => c.seat === seat)
    this.updatePlates([seat])
    this.hud.say(this.trickText(seat, this.trick))
    await step(anim.wait(0.25))
    // The winning card stays bright, the others step back.
    stage.setDimmed(this.trick.filter(c => c !== best))
    await step(anim.wait(0.85))
    // Push the cards together without changing their order, then turn the
    // whole packet over and put it on the winner's pile.
    const cards = [...this.trick]
    const middle = layout.packet()
    await step(Promise.all(cards.map((c, i) => anim.move(c, layout.inPacket(middle, i), { duration: 0.32, arc: i * 0.9 }))))
    stage.setDimmed([])
    const k = this.piles[seat].length
    this.piles[seat].push(cards)
    this.tookTrick(seat, cards)
    this.last = { winner: seat, cards: cards.map(({ seat, suit, rank }) => ({ seat, suit, rank })) }
    this.history.add(this.last.cards, seat)
    if (this.tricksDone === 1) this.updateCallable()
    this.trick = []
    this.trickSeed++
    await step(anim.move(new Packet(cards, middle, (pose, i) => layout.inPacket(pose, i)), layout.pilePacket(seat, k), { duration: 0.6, arc: 7, flex: 0.25 }))
    this.updatePlates([seat])
  }

  /** Hook: what to say about a trick. */
  trickText (seat, cards) { return seat ? `Stich für ${this.names[seat]}` : 'Dein Stich' }
  /** Hook: a trick has been taken. */
  tookTrick (seat, cards) {}

  /** Puts every card where it belongs right now (after a change of layout). */
  settle () {
    const { layout } = this.stage
    if (this.hands.every(h => !h.length) && this.piles.every(p => !p.length)) this.cards.forEach((c, i) => c.setPose(layout.deck(i)))
    this.hands.forEach((hand, seat) => hand.forEach((c, i) => c.setPose(this.homePose(seat, i))))
    layout.trickCards(this.trick.map(c => c.seat), this.trickSeed).forEach((pose, i) => this.trick[i].setPose(pose))
    this.piles.forEach((pile, seat) => pile.forEach((t, k) => t.forEach((c, i) => c.setPose(layout.inPacket(layout.pilePacket(seat, k), i)))))
    this.stage.wake()
  }

  // ---- Input ---------------------------------------------------------------

  setAuto (on) {
    this.auto = on
    if (!this.playing) return
    if (on) { this.endCall?.(); this.closePrompt() }
    this.act({ type: 'auto', on }).then(() => {
      if (!on && !this.queue.length && this.lastWait?.seats.includes(0)) this.prompt(this.lastWait)
      this.wake?.()
    })
  }

  pick (e) { return this.pickedUp && this.hands[0].length ? this.stage.pick(e.clientX, e.clientY, this.hands[0]) : null }

  /** Cards that lie on the table can be clicked to see the last trick again. */
  pickTable (e) {
    if (!this.last || !this.showsLast) return null
    return this.stage.pick(e.clientX, e.clientY, [...this.piles.flat(2), ...this.trick])
  }

  /** Hook: may one look at the last trick? With reneging, looking things up would spoil it. */
  get showsLast () { return !this.options.reneging }

  showLast () {
    this.lastView.show(this.last, { names: this.names, places: placesFor(this.players), style: this.stage.indexStyle, describe: cardName })
  }

  hover (card) {
    if (card && !this.answer?.legal.includes(card)) card = null
    this.stage.canvas.style.cursor = card ? 'pointer' : ''
    if (card === this.hovered) return
    const before = this.hovered
    this.hovered = card
    for (const c of [before, card]) {
      const i = this.hands[0].indexOf(c)
      if (i >= 0) this.anim.move(c, this.homePose(0, i), { duration: 0.16, ease: 'out' })
    }
  }

  choose (card) {
    if (card && this.answer?.legal.includes(card)) this.answer.resolve(card)
  }

  key (e) {
    if (!this.answer || e.target.closest?.('button, input, select, a, dialog')) return
    const legal = this.hands[0].filter(c => this.answer.legal.includes(c))
    const i = legal.indexOf(this.hovered)
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const next = legal[(i + (e.key === 'ArrowRight' ? 1 : i < 0 ? 0 : -1) + legal.length) % legal.length]
      this.hover(next)
      this.hud.announce(cardName(next))
      e.preventDefault()
    } else if ((e.key === 'Enter' || e.key === ' ') && this.hovered) {
      this.choose(this.hovered)
      e.preventDefault()
    }
  }

  // ---- Display -------------------------------------------------------------

  /** active: the seats that are awaited. */
  updatePlates (active) {
    this.hud.setPlates(this.names.map((_, seat) => ({ goal: null, ...this.plate(seat), active: active.includes(seat) })))
  }

  /** Hook: whose totals are shown. */
  scoreNames () { return this.names }

  /** Hook: a small text for each total. */
  scoreExtras () { return [] }

  updateScore () {
    const { end, points, rounds } = this.options
    this.hud.setScore(this.scoreNames(), this.totals, !this.round ? '' : end === 'rounds' ? `Runde ${this.round} von ${rounds}` : `Runde ${this.round}, bis ${points}`, this.scoreExtras())
  }

  placeHud () {
    const { layout } = this.stage
    this.hud.place(layout.seats.map((at, seat) => {
      if (!seat) return this.stage.project(layout.aboveHand())
      const v = at.clone()
      v.y = (this.players === 4 && seat === 2 ? 10.5 : layout.tall ? 21 : 13.5) * layout.rackScale
      return this.stage.project(v)
    }), layout.tall)
  }
}
