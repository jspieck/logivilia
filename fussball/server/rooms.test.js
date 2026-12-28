// Real requests against a real server: rooms, hidden plans, whole games.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { Rooms, roomsHandler } from './rooms.js'

async function withServer (options, fn) {
  const rooms = new Rooms({ pace: 0, awayAfter: 30, ...options })
  const server = createServer(roomsHandler(rooms))
  await new Promise(resolve => server.listen(0, resolve))
  const base = `http://localhost:${server.address().port}/fussball/api/rooms`
  try { await fn(base, rooms) } finally { rooms.close(); server.closeAllConnections(); server.close() }
}
const post = async (url, body, token) => {
  const r = await fetch(url, { method: 'POST', body: JSON.stringify(body), headers: token ? { Authorization: `Bearer ${token}` } : {} })
  return { status: r.status, ...(await r.json()) }
}
const until = async (check, what) => {
  for (let i = 0; i < 2500; i++) { if (check()) return; await new Promise(resolve => setTimeout(resolve, 4)) }
  assert.fail(`timed out: ${what}`)
}
const PLAN = { dx: 1, dy: 0, power: 0.5, late: false }

/** A person's browser without a screen. */
class Client {
  constructor (base, { code, token }) { Object.assign(this, { url: `${base}/${code}`, code, token, events: [] }) }
  act (action) { return post(`${this.url}/act`, action, this.token) }
  async open () {
    this.abort = new AbortController()
    this.room = null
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
    if (e.type === 'room') this.room = e
    if (e.type === 'snapshot') { this.seat = e.seat; this.no = e.no }
    if (e.type === 'plan') { this.no = e.no; if (this.plays) this.play(e) }
  }
  play (e) { // runs straight at the ball
    const [x, y] = e.state.men[this.seat], [bx, by] = e.state.ball, plans = [null, null, null, null]
    plans[this.seat] = { dx: bx - x, dy: by - y, power: 0.9 }
    this.act({ type: 'ready', no: e.no, plans }).catch(() => {})
  }
  last (type) { return this.events.findLast(e => e.type === type) }
}
async function table (base, names, options = {}) {
  const host = await new Client(base, await post(base, { name: names[0], options: { time: 0, ...options } })).open()
  const all = [host]
  for (const name of names.slice(1)) all.push(await new Client(base, await post(`${base}/${host.code}/join`, { name })).open())
  await until(() => all.every(c => c.room.members.length === names.length), 'everyone sees everyone')
  return all
}
const start = async people => { assert.equal((await people[0].act({ type: 'start' })).status, 200); await until(() => people.every(p => p.last('plan')), 'first move') }

test('opening, joining, refusing', () => withServer({}, async base => {
  assert.deepEqual([(await post(base, { name: '' })).status, (await post(`${base}/ZZZZZZ/join`, { name: 'A' })).status], [400, 404])
  const people = await table(base, ['Ana', 'Ben', 'Cem', 'Dora'])
  const { code } = people[0]
  assert.match(code, /^[A-Z2-9]{6}$/)
  assert.equal((await post(`${base}/${code}/join`, { name: 'Eva' })).error, 'room-full')
  assert.equal((await people[1].act({ type: 'start' })).error, 'host-only')
  assert.equal((await post(`${base}/${code}/act`, { type: 'start' }, 'wrong')).status, 401)
  assert.equal((await fetch(`${base}/${code}/events`)).status, 401)
  assert.ok(!JSON.stringify(people[1].events).includes(people[0].token), 'tokens stay secret')
}))

test('seats, options and the host', () => withServer({}, async base => {
  const [a, b] = await table(base, ['Ana', 'Ben'])
  assert.equal((await post(`${a.url}/join`, { name: 'ana' })).error, 'name-taken')
  await b.act({ type: 'sit', seat: 3 })
  assert.equal((await b.act({ type: 'sit', seat: 0 })).error, 'host-only')
  await a.act({ type: 'options', options: { goals: 5, time: 45 } })
  await until(() => b.room.options.goals === 5 && b.room.members[1].place === 3, 'changes arrive')
  await a.act({ type: 'leave' })
  await until(() => b.room.host === b.room.you, 'the other one becomes host')
}))

test('opponents never get a plan before the run, partners do', () => withServer({}, async base => {
  const people = await table(base, ['Ana', 'Ben', 'Cem', 'Dora'])
  await start(people)
  const secret = { dx: 0.6, dy: 0.8, power: 0.7317, late: true }
  assert.equal((await people[0].act({ type: 'draft', no: 1, figure: 0, plan: secret })).status, 200)
  await until(() => people[1].last('draft'), 'the partner sees it')
  assert.deepEqual(people[1].last('draft').plan, secret)
  assert.equal((await people[2].act({ type: 'draft', no: 1, figure: 0, plan: PLAN })).error, 'invalid')
  // Also not after a reload, and not when someone is ready
  await people[0].act({ type: 'ready', no: 1 })
  await people[2].close()
  await people[2].open()
  await until(() => people[2].last('snapshot').ready[0] && people[3].last('ready')?.ready[0], 'everyone sees who is ready')
  for (const p of [people[2], people[3]]) assert.ok(!JSON.stringify(p.events).includes('0.7317'), 'nothing leaked')
  for (const p of people.slice(1)) await p.act({ type: 'ready', no: 1 })
  await until(() => people.every(p => p.last('run')), 'run')
  assert.equal(people[2].last('run').plans[0].power, 0.7317)
  for (const p of people) assert.deepEqual(p.last('run'), people[0].last('run'), 'all browsers get the same recording')
}))

test('a reload leads back to the same seat, with the own plan', () => withServer({ awayAfter: 5000 }, async base => {
  const [a, b] = await table(base, ['Ana', 'Ben'])
  await start([a, b])
  await a.act({ type: 'draft', no: 1, figure: 0, plan: PLAN })
  await a.close()
  await until(() => !b.room.members[0].online, 'the other one sees it')
  await a.open()
  await until(() => a.last('snapshot').plans[0], 'plan is back')
  assert.deepEqual([a.last('snapshot').seat, a.last('snapshot').plans[0]], [0, PLAN])
}))

test('whoever stays away is played by the computer until they are back', () => withServer({}, async base => {
  const [a, b] = await table(base, ['Ana', 'Ben'])
  await start([a, b])
  await b.close()
  await until(() => a.last('seats')?.seats[1].away, 'away')
  await a.act({ type: 'ready', no: 1 })
  await until(() => a.last('run'), 'the game goes on')
  await b.open()
  await until(() => a.last('seats').seats[1].leader === 1, 'back')
}))

test('someone who comes later takes over from the computer', () => withServer({}, async base => {
  const [a] = await table(base, ['Ana'])
  await start([a])
  const b = await new Client(base, await post(`${a.url}/join`, { name: 'Ben' })).open()
  await until(() => b.last('snapshot') && a.last('seats')?.seats[1].leader === 1, 'in the game')
  assert.equal(b.last('snapshot').phase, 'plan')
  await b.act({ type: 'leave' })
  await until(() => a.last('seats').seats[1].computer, 'the computer takes over again')
}))

test('with nobody there the game stands still', () => withServer({ awayAfter: 5000 }, async (base, rooms) => {
  const [a] = await table(base, ['Ana'], { time: 20 })
  await start([a])
  await a.close()
  const { game } = rooms.rooms.get(a.code)
  await until(() => game.paused, 'paused')
  await a.open()
  await until(() => !game.paused, 'goes on')
}))

test('whole games with one to four people', () => withServer({}, async base => {
  await Promise.all([1, 2, 3, 4].map(async n => {
    const people = await table(base, ['Ana', 'Ben', 'Cem', 'Dora'].slice(0, n), { goals: 1 })
    people.forEach(p => { p.plays = true })
    await start(people)
    await until(() => people.every(p => p.last('over')), `game with ${n}`)
    for (const p of people) assert.deepEqual(p.events.filter(e => e.type === 'run'), people[0].events.filter(e => e.type === 'run'))
    await until(() => !people[0].room.playing, 'back in the room')
    people[0].plays = false
    assert.equal((await people[0].act({ type: 'start' })).status, 200, 'and again')
  }))
}))

test('other addresses are passed on, broken requests are refused', () => withServer({}, async base => {
  assert.equal((await fetch(base.replace('/api/rooms', '/x'))).status, 404)
  assert.equal((await fetch(base, { method: 'POST', body: '{' })).status, 400)
  assert.equal((await fetch(base, { method: 'POST', body: JSON.stringify({ name: 'x'.repeat(9000) }) })).status, 413)
}))
