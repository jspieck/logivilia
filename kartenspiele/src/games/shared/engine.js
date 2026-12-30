// What the engines of all trick-taking games share: dealing, turns, tricks,
// catching wrong cards, waiting for answers, and who may see what. A game
// extends TrickGame with its own rules, phases and scoring.
//
// The engine runs in the browser (alone against the computer) and on the
// server (rooms). It knows no screen and no clock: whoever drives it calls
// act() for people and botStep() for computer seats, and gets events back.
//
// Events carry secrets in `private`, one part per seat. Nothing may leave the
// engine without view(event, seat), which keeps only that seat's part and
// turns the table so that the receiver always is seat 0.
import { SUITS, handSize, reneged } from './tricks.js'

export const CHEAT = 0.12 // how often a computer opponent gives in to a wrong card that helps
const NOTICE = 0.6 // how often a computer opponent notices yours

export class ActionError extends Error {}
export const refuse = code => { throw new ActionError(code) }

/**
 * A game defines: inPlay(card), legalCards(seat), winningCard(trick),
 * firstLeader(), afterDeal(), finish(), botAnswer(seat, phase), and for each
 * phase of its own an entry in `actions` (phase -> type of the action) and a
 * method answer_<phase>(seat, action). `view` is its createView().
 */
export class TrickGame {
  /** options: complete and valid. seats: [{ name, bot, auto, away }]; bot: a computer player, auto/away: the computer stands in for a person. */
  constructor ({ options, seats, random = Math.random, emit }) {
    this.options = options
    this.seats = seats
    this.random = random
    this.emit = emit
    this.n = options.players
    this.dealer = Math.floor(random() * this.n)
    this.totals = this.each(() => 0)
    this.round = 0
    this.rounds = [] // for the history
    this.waitId = 0
    this.clear()
    this.phase = 'new'
    this.waiting = []
  }

  /** What each phase waits for. */
  get actions () { return { play: 'play', review: 'done', result: 'next' } }

  each (make) { return Array.from({ length: this.n }, (_, seat) => make(seat)) }
  isComputer (seat) { const s = this.seats[seat]; return Boolean(s.bot || s.auto || s.away) }
  isBot (seat) { return Boolean(this.seats[seat].bot) }
  /** With reneging there is no history: looking things up would spoil it. */
  get showsLast () { return !this.options.reneging }
  /** Did this seat break the rules in these tricks? Without the hand: as far as the table can tell. */
  offended (tricks, seat, hand) { return reneged(tricks, seat, hand) }
  opponents (seat) { return this.each(s => s).filter(s => s !== seat) }
  get names () { return this.seats.map(s => s.name) }
  get standIns () { return this.seats.map(s => Boolean(!s.bot && s.away)) }
  get taken () { return this.each(seat => this.tricks.filter(t => t.winner === seat).length) }
  get played () { return [...this.tricks.flatMap(t => t.cards), ...this.trick] }

  clear () {
    this.hands = this.each(() => [])
    this.pickedUp = this.each(() => false)
    this.called = this.each(() => false) // one accusation per round
    this.gifts = []
    this.tricks = []
    this.trick = []
    this.caught = null
    this.score = null
  }

  // ---- The course of a round -----------------------------------------------

  start () { this.deal() }

  deal () {
    this.round++
    this.dealer = (this.dealer + 1) % this.n
    this.clear()
    const deck = SUITS.flatMap(suit => Array.from({ length: 13 }, (_, i) => ({ suit, rank: i + 2, key: `${suit}-${i + 2}` })))
      .filter(c => this.inPlay(c))
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]]
    }
    deck.forEach((c, i) => { c.seat = i % this.n; this.hands[c.seat].push(c) })
    this.rounds.push({ tricks: [] })
    this.emit({ type: 'deal', round: this.round, dealer: this.dealer })
    this.afterDeal()
  }

  pickUp (seats) {
    for (const seat of seats) this.pickedUp[seat] = true
    this.emit({ type: 'pickup', seats, private: Object.fromEntries(seats.map(seat => [seat, { hand: this.hands[seat].map(c => c.key) }])) })
  }

  /** The cards a seat wants to pass on; refuses anything but `count` different cards of its own. */
  chosen (seat, keys, count) {
    const cards = (Array.isArray(keys) ? [...new Set(keys)] : []).map(key => this.hands[seat].find(c => c.key === key))
    if (cards.length !== count || cards.includes(undefined)) refuse('invalid')
    return cards
  }

  /** Moves this.gifts to the seat that target(seat) names, all at the same time. */
  handOver (target, count) {
    const passed = {}
    const all = this.each(seat => this.gifts[seat] || [])
    all.forEach((cards, seat) => {
      if (!cards.length) return
      this.hands[seat] = this.hands[seat].filter(c => !cards.includes(c));
      (passed[seat] ||= {}).sent = cards.map(c => c.key);
      (passed[target(seat)] ||= {}).got = cards.map(c => c.key)
    })
    all.forEach((cards, seat) => cards.forEach(c => { c.seat = target(seat); this.hands[c.seat].push(c) }))
    this.emit({ type: 'passed', seats: this.each(s => s).filter(s => all[s].length), count, private: passed })
    this.play()
  }

  play () {
    const lead = this.trick[0]?.seat ?? this.tricks.at(-1)?.winner ?? this.firstLeader()
    this.wait('play', [(lead + this.trick.length) % this.n])
  }

  /** Cards that the table lets a seat play now. */
  legal (seat) { return this.legalCards(seat) }

  put (seat, card) {
    const { hands, trick, tricks } = this
    const before = tricks.map(t => t.cards)
    hands[seat].splice(hands[seat].indexOf(card), 1)
    trick.push(card)
    this.emit({ type: 'play', seat, card: card.key })
    if (this.options.reneging && !this.isBot(seat) && !this.offended(before, seat) && this.offended([...before, trick], seat)) {
      // Computer players see what everyone at the table can see: a suit that shows up after all.
      const by = this.opponents(seat).find(s => this.isBot(s) && this.random() < NOTICE)
      if (by !== undefined) return this.catchSeat(seat, by)
    }
    if (trick.length < this.n) return this.play()
    const won = { cards: trick, winner: this.winningCard(trick).seat }
    tricks.push(won)
    this.rounds.at(-1).tricks.push(won)
    this.trick = []
    this.emit({ type: 'trick', winner: won.winner })
    if (tricks.length < handSize(this.n)) return this.play()
    if (this.options.reneging) {
      const left = this.each(s => s).filter(s => !this.called[s] && !this.isBot(s))
      if (left.length) return this.wait('review', left)
    }
    this.finish()
  }

  accuse (by, seat) {
    if (!this.options.reneging || !['play', 'review'].includes(this.phase) || !this.tricks.length) refuse('too-early')
    if (this.called[by]) refuse('already-called')
    if (!this.opponents(by).includes(seat)) refuse('invalid')
    this.called[by] = true
    if (this.offended([...this.tricks.map(t => t.cards), ...(this.trick.length ? [this.trick] : [])], seat, this.hands[seat])) return this.catchSeat(seat, by)
    this.emit({ type: 'accused', seat, by })
    if (this.phase === 'review' && this.waiting.includes(by)) this.answered(by, () => this.finish())
  }

  catchSeat (seat, by) {
    this.caught = { seat, by }
    this.emit({ type: 'caught', seat, by })
    this.finish()
  }

  /** The end of finish(): tells the score; `won` is the winner of the game or null. */
  endRound (score) {
    this.score = { round: this.round, ...score, totals: this.totals, caught: this.caught }
    this.emit({ type: 'score', ...this.score })
    if (score.won !== null) return this.wait('over', [])
    // Only people read the result; computers have nothing to confirm.
    const all = this.each(seat => seat)
    const people = all.filter(seat => !this.isBot(seat))
    this.wait('result', people.length ? people : all)
  }

  // ---- Waiting and acting --------------------------------------------------

  wait (phase, seats) {
    this.phase = phase
    this.waiting = seats
    this.waitId++
    this.emit(this.waitEvent())
  }

  waitEvent () {
    const { phase, waiting } = this
    const event = { type: 'wait', id: this.waitId, phase, seats: [...waiting] }
    if (phase === 'play') event.private = Object.fromEntries(waiting.map(seat => [seat, { legal: this.legal(seat).map(c => c.key) }]))
    return event
  }

  /** One of several awaited seats is done; `then` runs after the last one. */
  answered (seat, then) {
    this.waiting = this.waiting.filter(s => s !== seat)
    if (this.waiting.length) this.emit(this.waitEvent())
    else then()
  }

  /** What a person does. Throws an ActionError if it is not allowed; then nothing has changed. */
  act (seat, action) {
    if (action.type === 'accuse') return this.accuse(seat, action.seat)
    if (!this.waiting.includes(seat) || action.type !== this.actions[this.phase]) refuse('not-now')
    this[`answer_${this.phase}`](seat, action)
  }

  answer_play (seat, action) {
    const card = this.legal(seat).find(c => c.key === action.card)
    if (!card) refuse('invalid')
    this.put(seat, card)
  }

  answer_review (seat) { this.answered(seat, () => this.finish()) }
  answer_result (seat) { this.answered(seat, () => this.deal()) }

  /** Lets the computer do one thing. False if no computer seat is awaited. */
  botStep () {
    const seats = this.waiting.filter(seat => this.isComputer(seat))
    if (!seats.length) return false
    const id = this.waitId
    // Questions that go to everyone at once are answered at once.
    for (const seat of seats) if (id === this.waitId) this.act(seat, this.botAction(seat))
    return true
  }

  botAction (seat) { return { type: this.actions[this.phase], ...this.botAnswer(seat, this.phase) } }

  /** Someone sits down, leaves, or lets the computer play. */
  setSeat (seat, change) {
    Object.assign(this.seats[seat], change)
    this.emit(this.namesEvent())
  }

  namesEvent () { return { type: 'names', names: this.names, standIns: this.standIns } }

  /** What a game adds to its snapshots; the same for every seat. */
  get extras () { return {} }

  /** Everything a seat needs to show the table from scratch (already without other people's cards). */
  snapshot (seat) {
    const { options, round, dealer, phase, totals, taken } = this
    const card = c => ({ seat: c.seat, card: c.key })
    return this.view({
      type: 'snapshot',
      options, round, dealer, phase, totals, taken,
      ...this.extras,
      names: this.names,
      standIns: this.standIns,
      counts: this.hands.map(h => h.length),
      hand: this.pickedUp[seat] ? this.hands[seat].map(c => c.key) : null,
      trick: this.trick.map(card),
      called: this.called[seat],
      auto: Boolean(this.seats[seat].auto),
      rounds: options.reneging ? [] : this.rounds.map(r => ({ ...r, tricks: r.tricks.map(t => ({ winner: t.winner, cards: t.cards.map(card) })) })),
      last: this.showsLast && this.tricks.length ? { winner: this.tricks.at(-1).winner, cards: this.tricks.at(-1).cards.map(card) } : null,
      result: ['result', 'over'].includes(phase) ? this.score : null,
      wait: this.view(this.waitEvent(), seat, this.n, false)
    }, seat, this.n)
  }
}

// ---- What one seat may see -------------------------------------------------

/**
 * Makes view(event, seat, n): the event as `seat` may see it, with the table
 * turned so that this is seat 0. perSeat and perSide name lists with one entry
 * per seat or side; `won` is a side. Without teams, a side is a seat.
 */
export function createView ({ perSeat = [], perSide = [], sideOf = seat => seat, sideCount = n => n } = {}) {
  const SEAT = new Set(['seat', 'by', 'dealer', 'winner'])
  const PER_SEAT = new Set(['taken', 'names', 'standIns', 'counts', ...perSeat])
  const PER_SIDE = new Set(['totals', 'score', ...perSide])

  function turned (key, value, seat, n) {
    const local = s => (s - seat + n) % n
    if (SEAT.has(key) && typeof value === 'number') return local(value)
    if (key === 'won' && typeof value === 'number') return (value - sideOf(seat, n) + sideCount(n)) % sideCount(n)
    if (key === 'seats') return value.map(local)
    if (Array.isArray(value)) {
      const shift = PER_SEAT.has(key) ? seat : PER_SIDE.has(key) ? sideOf(seat, n) : 0
      return value.map((_, i) => turned('', value[(i + shift) % value.length], seat, n))
    }
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, turned(k, v, seat, n)]))
    return value
  }

  return (event, seat, n, turn = true) => {
    const { private: secret, ...open } = event
    const mine = { ...open, ...secret?.[seat] }
    return turn ? turned('', mine, seat, n) : mine
  }
}

/** The other way round: an action from a seat that sees itself as seat 0. */
export const fromView = (action, seat, n) =>
  (Number.isInteger(action.seat) ? { ...action, seat: (action.seat + seat) % n } : action)
