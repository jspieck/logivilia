// node --test server/rooms.test.js
// Real requests against a real server: rooms, secrets, whole games.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { Rooms, roomsHandler } from './rooms.js'
import { chooseBid, choosePass } from '../src/games/spades/bots.js'
import { choosePass as chooseHearts } from '../src/games/hearts/bots.js'

async function withServer (options, run) {
  const rooms = new Rooms({ pace: 0, awayAfter: 30, ...options })
  const server = createServer(roomsHandler(rooms))
  await new Promise(resolve => server.listen(0, resolve))
  const base = `http://localhost:${server.address().port}/kartenspiele/api/rooms`
  try { await run(base, rooms) } finally { rooms.close(); server.closeAllConnections(); server.close() }
}
const post = async (url, body, token) => {
  const r = await fetch(url, { method: 'POST', body: JSON.stringify(body), headers: token ? { Authorization: `Bearer ${token}` } : {} })
  return { status: r.status, ...(await r.json()) }
}
const until = async (check, what) => {
  for (let i = 0; i < 1500; i++) { if (check()) return; await new Promise(r => setTimeout(r, 4)) }
  assert.fail(`timed out: ${what}`)
}

/** A person's browser without a screen. */
class Client {
  constructor (base, { code, token }) { Object.assign(this, { url: `${base}/${code}`, token, events: [], room: null, hand: [], bids: [] }) }
  act (action) { return post(`${this.url}/act`, action, this.token) }
  async open () {
    this.abort = new AbortController()
    const r = await fetch(`${this.url}/events`, { headers: { Authorization: `Bearer ${this.token}` }, signal: this.abort.signal })
    assert.equal(r.status, 200)
    this.reading = (async () => {
      let text = ''
      const decoder = new TextDecoder()
      for await (const chunk of r.body) {
        text += decoder.decode(chunk, { stream: true })
        const parts = text.split('\n\n')
        text = parts.pop()
        for (const p of parts) if (p.startsWith('data: ')) this.take(JSON.parse(p.slice(6)))
      }
    })().catch(() => {})
    await until(() => this.room, 'room event')
    return this
  }
  close () { this.abort.abort(); return this.reading }
  take (e) {
    this.events.push(e)
    const card = key => ({ key, suit: key.split('-')[0], rank: Number(key.split('-')[1]) })
    if (e.type === 'room') this.room = e
    if (e.type === 'snapshot') { this.options = e.options; this.hand = (e.hand || []).map(card); this.bids = e.bids || [] }
    if (e.type === 'deal') { this.bids = this.bids.map(() => null) }
    if (e.type === 'pickup' && e.hand) this.hand = e.hand.map(card)
    if (e.type === 'bid') this.bids[e.seat] = e.bid
    if (e.type === 'passed' && e.sent) this.hand = this.hand.filter(c => !e.sent.includes(c.key)).concat(e.got.map(card))
    if (e.type === 'play' && e.seat === 0) this.hand = this.hand.filter(c => c.key !== e.card)
    const wait = e.type === 'snapshot' ? e.wait : e
    if (this.plays && wait.type === 'wait' && wait.seats.includes(0)) this.answer(wait)
  }
  answer (e) {
    const { hand, options, bids } = this
    const hearts = this.room.game === 'hearts'
    const action = {
      blind: () => ({ type: 'blind', yes: false }),
      bid: () => ({ type: 'bid', ...chooseBid(hand, options, bids, 0) }),
      pass: () => ({ type: 'pass', cards: (hearts ? chooseHearts(hand, options.pass, options) : choosePass(hand, options.pass, bids[0].nil)).map(c => c.key) }),
      moon: () => ({ type: 'moon', self: true }),
      play: () => ({ type: 'play', card: e.legal[0] }),
      review: () => ({ type: 'done' }),
      result: () => ({ type: 'next' })
    }[e.phase]()
    if (this.last === e.id) return
    this.last = e.id
    this.act(action).then(r => { if (r.status !== 200) this.refused = (this.refused || []).concat(`${e.phase}: ${r.error}`) })
  }
}

test('a room: create, join, seats, options, only for members', () => withServer({}, async base => {
  const a = await post(base, { name: '  <b>Anna</b> ', options: { rounds: 4, players: 7, hack: 1 } })
  assert.equal(a.status, 201)
  assert.match(a.code, /^[A-Z2-9]{6}$/)
  assert.equal((await post(`${base}/ABCDEF/join`, { name: 'X' })).error, 'no-room')
  assert.equal((await post(`${base}/${a.code}/join`, { name: '<>' })).error, 'name')
  assert.equal((await post(`${base}/${a.code}/join`, { name: 'banNab' })).error, 'name-taken')
  const b = await post(`${base}/${a.code}/join`, { name: 'Ben' })
  const anna = await new Client(base, a).open(), ben = await new Client(base, b).open()
  await until(() => anna.room.members.every(m => m.online), 'both online')
  assert.deepEqual(anna.room.members.map(m => [m.name, m.place]), [['bAnnab', 0], ['Ben', 1]])
  assert.ok(!JSON.stringify(anna.events).includes(b.token))
  assert.equal(anna.room.options.players, 4)
  assert.equal('hack' in anna.room.options, false)
  assert.equal((await ben.act({ type: 'start' })).error, 'host-only')
  assert.equal((await ben.act({ type: 'options', options: {} })).error, 'host-only')
  assert.equal((await ben.act({ type: 'sit', seat: 0 })).error, 'host-only')
  assert.equal((await ben.act({ type: 'sit', seat: 9 })).error, 'invalid')
  assert.equal((await ben.act({ type: 'sit', seat: 3 })).status, 200)
  assert.equal((await anna.act({ type: 'options', options: { players: 3 } })).status, 200)
  await until(() => anna.room.options.players === 3 && ben.room.members[1].place === 1, 'moved to a seat that exists')
  assert.equal((await post(`${base}/${a.code}/act`, { type: 'start' }, 'wrong')).status, 401)
  assert.equal((await fetch(`${base}/${a.code}/events`)).status, 401)
  assert.equal((await post(`${base}/${a.code}/act`, { type: 'x', big: 'y'.repeat(5000) }, a.token)).status, 413)
  await anna.close()
  await until(() => !ben.room.members[0].online, 'Anna is gone')
}))

for (const [people, options] of [[4, { mode: 'suicide', pass: 2 }], [2, { reneging: true }], [3, { players: 3 }]]) {
  test(`${people} people finish a whole game: ${JSON.stringify(options)}`, () => withServer({}, async (base, rooms) => {
    const first = await post(base, { name: 'P0', options: { end: 'rounds', rounds: 4, ...options } })
    const clients = [await new Client(base, first).open()]
    for (let i = 1; i < people; i++) clients.push(await new Client(base, await post(`${base}/${first.code}/join`, { name: `P${i}` })).open())
    if (people === (options.players || 4)) assert.equal((await post(`${base}/${first.code}/join`, { name: 'Late' })).error, 'room-full')
    for (const c of clients) c.plays = true
    assert.equal((await clients[0].act({ type: 'start' })).status, 200)
    await until(() => clients.every(c => c.events.some(e => e.type === 'score' && e.won !== null)), 'the end')
    await until(() => clients.every(c => !c.room.playing), 'back in the lobby')
    const last = clients.map(c => c.events.filter(e => e.type === 'score').at(-1))
    const n = last[0].totals.length
    clients.forEach((c, i) => {
      assert.deepEqual(c.refused, undefined)
      // The same result, each from their own side.
      assert.deepEqual(last[i].totals, last[0].totals.map((_, k) => last[0].totals[(k + i) % n]))
    })
    assert.equal(rooms.rooms.get(first.code).playing, false)
  }))
}

for (const [people, options] of [[4, { pass: 3, jack: true, moon: 'choose' }], [3, { players: 3, moon: 'self' }], [2, { reneging: true, pass: 4 }], [1, { players: 3, pass: 0 }]]) {
  test(`Hearts: ${people} people finish a whole game: ${JSON.stringify(options)}`, () => withServer({}, async (base, rooms) => {
    const first = await post(base, { name: 'P0', game: 'hearts', options: { end: 'rounds', rounds: 4, ...options } })
    const clients = [await new Client(base, first).open()]
    for (let i = 1; i < people; i++) clients.push(await new Client(base, await post(`${base}/${first.code}/join`, { name: `P${i}` })).open())
    for (const c of clients) { assert.equal(c.room.game, 'hearts'); c.plays = true }
    assert.equal((await clients[0].act({ type: 'start' })).status, 200)
    await until(() => clients.every(c => c.events.some(e => e.type === 'score' && e.won !== null)), 'the end')
    await until(() => clients.every(c => !c.room.playing), 'back in the lobby')
    const last = clients.map(c => c.events.filter(e => e.type === 'score').at(-1))
    const n = options.players || 4
    clients.forEach((c, i) => {
      assert.deepEqual(c.refused, undefined)
      assert.deepEqual(last[i].totals, last[0].totals.map((_, k) => last[0].totals[(k + i) % n]))
      assert.equal(last[i].totals[last[i].won], Math.min(...last[i].totals))
      // Everyone passed cards at the same time and was told only about their own.
      const passed = c.events.filter(e => e.type === 'passed')
      for (const e of passed) assert.deepEqual([e.sent.length, e.got.length], [options.pass ?? 3, options.pass ?? 3])
      assert.equal(passed.length > 0, options.pass !== 0)
    })
    assert.equal(rooms.rooms.get(first.code).gameId, 'hearts')
  }))
}

test('a room keeps its game, and only knows games that exist', () => withServer({}, async base => {
  for (const game of ['poker', 'constructor', null, 5, {}]) assert.equal((await post(base, { name: 'A', game })).error, 'invalid')
  const spades = await new Client(base, await post(base, { name: 'A' })).open()
  assert.equal(spades.room.game, 'spades', 'as before, if none is named')
  const hearts = await new Client(base, await post(base, { name: 'A', game: 'hearts', options: { mode: 'suicide', points: 500 } })).open()
  assert.deepEqual([hearts.room.options.mode, hearts.room.options.points], [undefined, 500])
  await hearts.act({ type: 'options', game: 'spades', options: { moon: 'self', mode: 'suicide' } })
  await until(() => hearts.room.options.moon === 'self', 'new options')
  assert.deepEqual([hearts.room.game, hearts.room.options.mode], ['hearts', undefined])
}))

test('Hearts: someone who comes back while cards are passed sees their own hand only', () => withServer({}, async (base, rooms) => {
  const first = await post(base, { name: 'Anna', game: 'hearts' })
  const anna = await new Client(base, first).open()
  const two = await post(`${base}/${first.code}/join`, { name: 'Ben' })
  const ben = await new Client(base, two).open()
  await anna.act({ type: 'start' })
  await until(() => ben.hand.length === 13, 'cards')
  await ben.act({ type: 'pass', cards: ben.hand.slice(0, 3).map(c => c.key) })
  await ben.close()
  const back = await new Client(base, two).open()
  await until(() => back.events.some(e => e.type === 'snapshot'), 'snapshot')
  const snapshot = back.events.find(e => e.type === 'snapshot')
  const { game } = rooms.rooms.get(first.code)
  assert.equal(snapshot.wait.phase, 'pass')
  assert.ok(!snapshot.wait.seats.includes(0), 'the choice has been made')
  assert.deepEqual(snapshot.hand.toSorted(), game.hands[1].map(c => c.key).sort())
  for (const c of game.hands[0]) assert.ok(!JSON.stringify(snapshot).includes(`"${c.key}"`))
  await anna.act({ type: 'pass', cards: anna.hand.slice(0, 3).map(c => c.key) })
  await until(() => back.events.some(e => e.type === 'passed'), 'passed')
  assert.ok(back.events.find(e => e.type === 'passed').got.every(key => anna.events.find(e => e.type === 'passed').sent.includes(key)))
}))

test('someone who leaves is replaced by the computer and gets the seat back', () => withServer({}, async (base, rooms) => {
  const first = await post(base, { name: 'Anna', options: { end: 'rounds', rounds: 12 } })
  const anna = await new Client(base, first).open()
  const two = await post(`${base}/${first.code}/join`, { name: 'Ben' })
  const ben = await new Client(base, two).open()
  anna.plays = true
  await anna.act({ type: 'start' })
  const { game } = rooms.rooms.get(first.code)
  await until(() => game.waiting.includes(1), 'Ben is asked')
  await new Promise(r => setTimeout(r, 60))
  assert.ok(game.waiting.includes(1), 'while he is here, everyone waits for Ben')
  await ben.close()
  await until(() => game.tricks.length > 2 || game.round > 1, 'the computer plays for Ben')
  assert.ok(anna.events.some(e => e.type === 'names' && e.standIns[1]))
  const back = await new Client(base, two).open()
  await until(() => back.events.some(e => e.type === 'snapshot'), 'snapshot')
  assert.equal(game.seats[1].away, false)
  assert.equal((await anna.act({ type: 'sit', seat: 2 })).error, 'not-now')
  // A third person takes over from a computer player in the middle of the game.
  const late = await new Client(base, await post(`${base}/${first.code}/join`, { name: 'Cem' })).open()
  await until(() => late.events.some(e => e.type === 'snapshot'), 'snapshot for Cem')
  assert.deepEqual([game.seats[2].name, game.seats[2].bot], ['Cem', false])
  assert.equal((await back.act({ type: 'stop' })).error, 'host-only')
  assert.equal((await anna.act({ type: 'stop' })).status, 200)
  await until(() => !back.room.playing, 'stopped')
}))

test('empty rooms disappear', () => {
  let t = 0
  const rooms = new Rooms({ now: () => t, maxRooms: 1 })
  const { code } = rooms.create({ name: 'A' })
  assert.throws(() => rooms.create({ name: 'B' }), { code: 'full' })
  t = 29 * 60_000; rooms.sweep(); assert.ok(rooms.rooms.has(code))
  t = 31 * 60_000; rooms.sweep(); assert.ok(!rooms.rooms.has(code))
  rooms.close()
})

test('chat: reaches everyone, survives a reload, ends with the game', () => withServer({}, async base => {
  const a = await post(base, { name: 'Anna' })
  const b = await post(`${base}/${a.code}/join`, { name: 'Ben' })
  const anna = await new Client(base, a).open(), ben = await new Client(base, b).open()
  assert.equal((await anna.act({ type: 'chat', text: 'zu früh' })).error, 'not-now')
  await anna.act({ type: 'start' })
  assert.equal((await anna.act({ type: 'chat', text: '  Hallo\n\u202e<b>Ben</b>  ' })).status, 200)
  const heard = c => c.events.filter(e => e.type === 'chat').map(e => e.message)
  await until(() => heard(ben).length && heard(anna).length, 'the message')
  assert.deepEqual(heard(ben)[0], { from: anna.room.you, name: 'Anna', text: 'Hallo <b>Ben</b>' })
  for (const text of ['', '   ', 5, null, {}]) assert.equal((await ben.act({ type: 'chat', text })).error, 'invalid')
  await ben.act({ type: 'chat', text: 'x'.repeat(900) })
  await until(() => heard(anna).length === 2, 'the long one')
  assert.equal(heard(anna)[1].text.length, 200)
  let last
  for (let i = 0; i < 7; i++) last = await ben.act({ type: 'chat', text: `${i}` })
  assert.equal(last.error, 'chat-fast')
  await ben.close()
  const again = await new Client(base, { code: a.code, token: b.token }).open()
  await until(() => again.events.some(e => e.type === 'chats'), 'what was said')
  assert.equal(again.events.find(e => e.type === 'chats').messages[0].text, 'Hallo <b>Ben</b>')
  await anna.act({ type: 'stop' })
  await until(() => !again.room.playing, 'the end')
  await anna.act({ type: 'start' })
  const late = await new Client(base, { code: a.code, token: b.token }).open()
  await until(() => late.events.some(e => e.type === 'chats'), 'the new game')
  assert.deepEqual(late.events.find(e => e.type === 'chats').messages, [])
  for (const c of [anna, again, late]) await c.close()
}))
