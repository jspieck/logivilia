// Rooms over real HTTP: joining, playing, reloading, leaving.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Rooms, roomsHandler } from '../server/rooms.js'

const open = []
after(() => { for (const f of open.reverse()) f() })

async function server (more = {}) {
  const rooms = new Rooms({ pace: 0, awayAfter: 60, ...more }), s = createServer(roomsHandler(rooms))
  await new Promise(resolve => s.listen(0, '127.0.0.1', resolve))
  open.push(() => { rooms.close(); s.closeAllConnections(); s.close() })
  const base = `http://127.0.0.1:${s.address().port}/minigolf/api/rooms`
  const post = async (path, body, token) => {
    const r = await fetch(base + path, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) } })
    return { status: r.status, ...await r.json() }
  }
  /** A browser: keeps every event it gets. */
  async function browser ({ code, token }) {
    const stop = new AbortController(), events = [], waiting = []
    const r = await fetch(`${base}/${code}/events`, { headers: { Authorization: `Bearer ${token}` }, signal: stop.signal })
    assert.equal(r.status, 200)
    ;(async () => {
      let text = ''
      const read = new TextDecoder()
      for await (const chunk of r.body) {
        text += read.decode(chunk, { stream: true })
        const parts = text.split('\n\n')
        text = parts.pop()
        for (const p of parts) if (p.startsWith('data: ')) { events.push(JSON.parse(p.slice(6))); for (const w of [...waiting]) w() }
      }
    })().catch(() => {})
    const wait = (want, what = 'event') => new Promise((resolve, reject) => {
      const look = () => { const e = events.findLast(want); if (e) { clearTimeout(late); waiting.splice(waiting.indexOf(look), 1); resolve(e) } }
      const late = setTimeout(() => reject(new Error(`waited in vain for ${what}`)), 5000)
      waiting.push(look)
      look()
    })
    const close = () => stop.abort()
    open.push(close)
    return { events, wait, close, act: a => post(`/${code}/act`, a, token), last: type => events.findLast(e => e.type === type) }
  }
  return { rooms, post, browser, base }
}
/** Two people in a room, both connected. */
async function pair (more, options = {}) {
  const s = await server(more)
  const a = await s.post('', { name: 'Anna', options: { tour: 'fruehstuecksbrett', ...options } }), b = await s.post(`/${a.code}/join`, { name: 'Ben' })
  const A = await s.browser(a), B = await s.browser(b)
  await A.wait(e => e.type === 'room' && e.members.length === 2 && e.members.every(m => m.online), 'both there')
  return { ...s, a, b, A, B, room: s.rooms.rooms.get(a.code) }
}

test('create, join, start: both see the same', async () => {
  const { A, B, a, b } = await pair()
  assert.match(a.code, /^[A-Z0-9]+$/)
  assert.notEqual(a.token, b.token)
  assert.equal((await B.act({ type: 'start' })).status, 403)
  assert.equal((await A.act({ type: 'start' })).status, 200)
  const [x, y] = await Promise.all([A, B].map(p => p.wait(e => e.type === 'turn', 'first turn')))
  assert.deepEqual(x, y)
  assert.equal(A.last('begin').seat, 0)
  assert.equal(B.last('begin').seat, 1)
  assert.equal((await B.act({ type: 'stroke', no: x.no, angle: 0, power: 0.4, at: 0 })).status, 409)
  assert.equal((await A.act({ type: 'stroke', no: x.no, angle: 0, power: 0.4, at: 0 })).status, 200)
  const [s, t] = await Promise.all([A, B].map(p => p.wait(e => e.type === 'stroke', 'stroke')))
  assert.deepEqual(s, t)
  await A.wait(e => e.type === 'turn' && e.seat === 1, 'the other turn')
})

test('no event gives away a token', async () => {
  const { A, a, b } = await pair()
  await A.act({ type: 'start' })
  await A.wait(e => e.type === 'turn')
  const text = JSON.stringify(A.events)
  assert.ok(!text.includes(a.token) && !text.includes(b.token))
})

test('the others see where someone aims', async () => {
  const { A, B } = await pair()
  await A.act({ type: 'start' })
  const { no } = await A.wait(e => e.type === 'turn')
  await A.act({ type: 'aim', no, angle: 1.5, power: 0.7 })
  const e = await B.wait(e => e.type === 'aim', 'aim')
  assert.deepEqual([e.seat, e.angle, e.power], [0, 1.5, 0.7])
})

test('reload in the middle: the snapshot carries on, and nothing was lost', async () => {
  const { A, B, a, browser } = await pair({ awayAfter: 5000 })
  await A.act({ type: 'start' })
  const { no } = await A.wait(e => e.type === 'turn')
  await A.act({ type: 'stroke', no, angle: 0, power: 0.4, at: 0 })
  await B.wait(e => e.type === 'turn' && e.seat === 1)
  A.close()
  await B.wait(e => e.type === 'room' && e.members.some(m => !m.online), 'offline')
  const again = await browser(a), s = await again.wait(e => e.type === 'snapshot', 'snapshot')
  assert.equal(s.seat, 0)
  assert.equal(s.turn, 1)
  assert.equal(s.balls[0][3], 1)
  assert.ok(!s.seats[0].away)
  await B.act({ type: 'stroke', no: s.no, angle: 0, power: 0.4, at: 0 })
  const t = await again.wait(e => e.type === 'turn' && e.seat === 0, 'own turn')
  assert.equal((await again.act({ type: 'stroke', no: t.no, angle: 0, power: 0.1, at: 0 })).status, 200)
})

test('someone who stays away does not hold up the others', async () => {
  const { A, B } = await pair()
  await A.act({ type: 'start' })
  await B.wait(e => e.type === 'turn')
  A.close()
  await B.wait(e => e.type === 'seats' && e.seats[0].away, 'away')
  await B.wait(e => e.type === 'turn' && e.seat === 1, 'the computer played for them')
})

test('leaving: the computer takes over, the next one becomes host, the last one closes the room', async () => {
  const { A, B, a, rooms, post } = await pair()
  await A.act({ type: 'start' })
  await B.wait(e => e.type === 'turn')
  await A.act({ type: 'leave' })
  const s = await B.wait(e => e.type === 'seats' && e.seats[0].computer, 'computer')
  assert.equal(s.seats[0].name, null)
  const r = await B.wait(e => e.type === 'room' && e.host === e.you, 'host')
  assert.equal(r.members.length, 1)
  await B.act({ type: 'leave' })
  assert.equal(rooms.rooms.size, 0)
  assert.equal((await post(`/${a.code}/join`, { name: 'Cem' })).status, 404)
})

test('who comes later takes a computer’s place, or watches until the next round', async () => {
  const one = await pair({}, { bots: 1 })
  await one.A.act({ type: 'start' })
  await one.A.wait(e => e.type === 'turn')
  const c = await one.post(`/${one.a.code}/join`, { name: 'Cem' }), C = await one.browser(c)
  assert.equal((await C.wait(e => e.type === 'snapshot')).seat, 2)
  await one.A.wait(e => e.type === 'seats' && e.seats[2].name === 'Cem' && !e.seats[2].away)
  const d = await one.post(`/${one.a.code}/join`, { name: 'Dana' }), D = await one.browser(d)
  const s = await D.wait(e => e.type === 'snapshot')
  assert.equal(s.seat, -1)
  assert.equal((await D.act({ type: 'stroke', no: s.no, angle: 0, power: 0.4, at: 0 })).status, 409)
  assert.equal((await one.post(`/${one.a.code}/join`, { name: 'Emil' })).error, 'room-full')
})

test('when nobody is there the game waits', async () => {
  const { A, B, room, a, browser } = await pair({ awayAfter: 100_000 })
  await A.act({ type: 'start' })
  await B.wait(e => e.type === 'turn')
  A.close(); B.close()
  for (let i = 0; i < 100 && !room.game.paused; i++) await new Promise(resolve => setTimeout(resolve, 10))
  assert.ok(room.game.paused)
  await (await browser(a)).wait(e => e.type === 'snapshot')
  assert.ok(!room.game.paused)
})

test('a whole round over HTTP ends with a result, and the room can play again', async () => {
  const { A, B } = await pair()
  await A.act({ type: 'start' })
  const play = async (p, seat) => {
    for (let last = 0; !p.last('over');) {
      const t = await p.wait(e => e.type === 'over' || (e.type === 'turn' && e.seat === seat && e.no > last), `turn of ${seat}`)
      if (t.type === 'over') return
      last = t.no
      await p.act({ type: 'stroke', no: t.no, angle: t.no, power: 0.3, at: t.time })
    }
  }
  await Promise.all([play(A, 0), play(B, 1)])
  const e = A.last('over')
  assert.deepEqual(e, B.last('over'))
  assert.ok(e.winners.length && e.total[0] > 0 && e.total[2] === null)
  await A.wait(r => r.type === 'room' && !r.playing && A.events.indexOf(r) > A.events.indexOf(e), 'back in the room')
  assert.equal((await A.act({ type: 'start' })).status, 200)
})

test('seats, options, names and nonsense', async () => {
  const { A, B, a, post, base } = await pair()
  assert.equal((await post(`/${a.code}/join`, { name: 'anna' })).error, 'name-taken')
  assert.equal((await post(`/${a.code}/join`, { name: '  ' })).status, 400)
  assert.equal((await post(`/${a.code}/act`, { type: 'start' }, 'wrong')).status, 401)
  assert.equal((await post('/ZZZZZ/join', { name: 'X' })).status, 404)
  assert.equal((await B.act({ type: 'sit', seat: 0 })).status, 403)
  assert.equal((await B.act({ type: 'sit', seat: 3 })).status, 200)
  assert.equal((await B.act({ type: 'sit', seat: 7 })).status, 400)
  assert.equal((await B.act({ type: 'options', options: {} })).status, 403)
  await A.act({ type: 'options', options: { tour: 'muehle', time: 0, bots: 2 } })
  const r = await B.wait(e => e.type === 'room' && e.options.tour === 'muehle')
  assert.ok(r.options.time > 0 && r.members.find(m => m.name === 'Ben').place === 3)
  assert.equal((await A.act({ type: 'stroke' })).status, 409)
  assert.equal((await fetch(`${base}/${a.code}/act`, { method: 'POST', body: '{', headers: { Authorization: `Bearer ${a.token}` } })).status, 400)
  assert.equal((await fetch(`${base}/${a.code}/act`, { method: 'POST', body: 'x'.repeat(9000), headers: { Authorization: `Bearer ${a.token}` } })).status, 413)
})

// ---- Restarts --------------------------------------------------------------------------

const folder = () => { const f = mkdtempSync(join(tmpdir(), 'minigolf-')); open.push(() => rmSync(f, { recursive: true, force: true })); return f }

test('a restart of the server: same room, same tokens, same score', async () => {
  for (const turns of ['reihum', 'zugleich']) {
    const at = folder(), one = await pair({ folder: at }, { turns })
    await one.A.act({ type: 'start' })
    const { no } = turns === 'reihum' ? await one.A.wait(e => e.type === 'turn') : { no: 0 }
    await one.A.act({ type: 'stroke', no, angle: 0, power: 0.4, at: 0 })
    await one.A.wait(e => (turns === 'reihum' ? e.type === 'turn' && e.seat === 1 : e.type === 'ball'), 'stroke counted')
    one.rooms.close()
    assert.equal(readdirSync(at).length, 1)
    const two = await server({ folder: at })
    const B = await two.browser({ code: one.a.code, token: one.b.token }), s = await B.wait(e => e.type === 'snapshot', 'snapshot')
    assert.equal(s.seat, 1)
    assert.equal(s.balls[0][3], 1)
    assert.equal((await two.post(`/${one.a.code}/act`, { type: 'stroke', no: turns === 'reihum' ? s.no : 0, angle: 0, power: 0.4, at: 0 }, one.b.token)).status, 200)
    assert.equal((await two.post(`/${one.a.code}/act`, { type: 'leave' }, 'wrong')).status, 401)
    await two.post(`/${one.a.code}/act`, { type: 'leave' }, one.a.token)
    await two.post(`/${one.a.code}/act`, { type: 'leave' }, one.b.token)
    assert.equal(readdirSync(at).length, 0, 'the last one closes the room for good')
  }
})

test('old and new process side by side: the old one lets go of the room', async () => {
  const at = folder(), one = await pair({ folder: at })
  await one.A.act({ type: 'start' })
  const { no } = await one.A.wait(e => e.type === 'turn')
  await new Promise(resolve => setTimeout(resolve, 250)) // written down
  const two = await server({ folder: at })
  const r = await two.post(`/${one.a.code}/act`, { type: 'stroke', no, angle: 0, power: 0.4, at: 0 }, one.a.token)
  assert.equal(r.status, 200)
  assert.notEqual(r.at, one.A.events[0].at, 'the browser sees that it has to connect anew')
  await new Promise(resolve => setTimeout(resolve, 250))
  await one.A.act({ type: 'aim', no, angle: 1, power: 0.4 })
  await one.B.act({ type: 'leave' })
  await new Promise(resolve => setTimeout(resolve, 250))
  assert.equal(one.rooms.rooms.size, 0)
  assert.equal(two.rooms.rooms.size, 1)
  assert.equal(readdirSync(at).length, 1)
})

test('a broken round ends, its room and the server do not', async () => {
  const { A, room } = await pair()
  const { error } = console
  console.error = () => {}
  await A.act({ type: 'start' })
  room.game.after('x', 1, () => { throw new Error('broken') })
  await A.wait(r => r.type === 'room' && !r.playing && A.events.indexOf(r) > A.events.indexOf(A.last('begin')), 'back in the room')
  console.error = error
  assert.equal((await A.act({ type: 'start' })).status, 200)
})
