// The ball: rolling, walls, slopes, the hole, and every special field.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compile, height, CELL } from '../src/core/course.js'
import { makeBall, play, step, strike, DT, MAX_SPEED } from '../src/core/sim.js'
import { record, player } from '../src/core/track.js'

const felt = (cols, rows, k = '#') => Array(rows).fill(k.repeat(cols))
/** A bare course; the hole lies in a corner, out of the way, unless given. */
const build = ({ map = felt(16, 5), hole = [15.2, 0.8], tee = [2, 2.5], ...more } = {}) => compile({ map, hole, tee, land: [], parts: [], ...more })
const DEG = Math.PI / 180
/** One stroke; returns the ball, in squares, with everything that happened. */
function shot (C, angle, power, { from = [C.tee.x / CELL, C.tee.y / CELL], at = 0, keys = [] } = {}) {
  const b = Object.assign(makeBall(from[0] * CELL, from[1] * CELL, keys)), hits = [], way = []
  b.z = height(C, b.x, b.y)
  const seconds = play(C, [b], 0, { angle: angle * DEG, power, at }, { hit: k => hits.push(k), each: () => way.push([b.x / CELL, b.y / CELL, b.z / CELL, Math.hypot(b.vx, b.vy)]) })
  return { x: b.x / CELL, y: b.y / CELL, z: b.z / CELL, state: b.state, keys: b.keys, hits, way, seconds }
}

test('the same stroke always ends the same, to the last digit', () => {
  const C = build({ parts: [{ type: 'windmill', at: [8, 2.5], width: 5 }, { type: 'bumper', at: [12, 2] }] })
  assert.deepEqual(shot(C, 7, 0.9, { at: 1.3 }), shot(C, 7, 0.9, { at: 1.3 }))
})

test('more power rolls further, and friction ends every stroke', () => {
  const C = build(), way = [0.2, 0.4, 0.55].map(p => shot(C, 0, p))
  assert.ok(way.every(r => r.state === 'rest' && Math.abs(r.y - 2.5) < 1e-9))
  assert.ok(way[0].x < way[1].x && way[1].x < way[2].x)
  assert.ok(shot(C, 0, 1).seconds < 12)
})

test('a wall throws the ball back at the same angle, slower', () => {
  const C = build(), r = shot(C, 45, 0.6), i = r.way.findIndex((p, n) => n && p[1] < r.way[n - 1][1])
  assert.ok(r.hits.includes('wall'))
  const a = r.way[i - 6], b = r.way[i - 3], c = r.way[i + 3], d = r.way[i + 6]
  const before = Math.atan2(b[1] - a[1], b[0] - a[0]) / DEG, after = -Math.atan2(d[1] - c[1], d[0] - c[0]) / DEG
  assert.ok(Math.abs(before - 45) < 1, `in ${before}`)
  assert.ok(after > 28 && after < 45, `out ${after}: the wood swallows some of the push`)
  assert.ok(d[3] < a[3])
  assert.ok(r.way.every(p => p[1] > 0.24 && p[1] < 4.76), 'never through the wood')
})

test('no power gets the ball through a wall or out of a flat course', () => {
  const C = build({ map: felt(8, 5), hole: [7.2, 0.8] })
  for (let a = 0; a < 360; a += 7) assert.ok(['rest', 'in'].includes(shot(C, a, 1).state), `angle ${a}`)
})

test('slanted and round banks lead round the corner', () => {
  const map = [...felt(8, 3), ...Array(5).fill('.....###')]
  for (const type of ['bank', 'corner']) {
    const C = build({ map, tee: [1, 1.5], hole: [6.5, 7.2], parts: [{ type, at: [8, 0], corner: 'ne', size: 3 }] })
    assert.ok(shot(C, 0, 0.75).way.some(p => p[1] > 5), type)
  }
})

test('walls and posts stop the ball', () => {
  for (const part of [{ type: 'wall', from: [8, 0.5], to: [8, 4.5] }, { type: 'post', at: [8, 2.5] }]) {
    const r = shot(build({ parts: [part] }), 0, 0.8)
    assert.ok(r.hits.includes('wall') && r.way.every(p => p[0] < 8), part.type)
  }
})

test('sand brakes, ice hardly does', () => {
  const lane = k => Array(5).fill('####' + k.repeat(12) + '####')
  const roll = k => shot(build({ map: lane(k), hole: [19.2, 0.8] }), 0, 0.35).x
  assert.ok(roll('s') < roll('#') - 1.5)
  assert.ok(roll('i') > roll('#') + 3)
})

test('out of sand it takes strength, but it works', () => {
  const C = build({ map: Array(5).fill('sssss###########') })
  assert.ok(shot(C, 0, 0.2).x < 3)
  assert.ok(shot(C, 0, 1).x > 6)
})

test('water swallows the ball; whoever flies over it stays dry', () => {
  const map = Array(5).fill('#####www########')
  const wet = shot(build({ map }), 0, 0.5)
  assert.equal(wet.state, 'water')
  assert.ok(wet.hits.includes('splash'))
  const dry = shot(build({ map, parts: [{ type: 'jump', at: [4, 2.5] }] }), 0, 0.5)
  assert.ok(dry.hits.includes('jump') && dry.state === 'rest' && dry.way.some(p => p[0] > 8), dry.state)
})

test('uphill the ball slows down and rolls back if it is too weak', () => {
  const land = [{ type: 'ramp', area: [5, 0, 4, 5], angle: 0, z: 0, to: 1 }, { type: 'level', area: [9, 0, 7, 5], z: 1 }]
  const C = build({ land }), weak = shot(C, 0, 0.4), strong = shot(C, 0, 0.6)
  assert.ok(weak.way.some(p => p[2] > 0.1) && weak.x < 5, `weak ends at ${weak.x}`)
  assert.ok(strong.x > 9 && Math.abs(strong.z - 1) < 0.01)
})

test('over the top of a ramp a fast ball flies and lands', () => {
  const land = [{ type: 'ramp', area: [4, 0, 3, 5], angle: 0, z: 0, to: 1.2 }]
  const r = shot(build({ land }), 0, 0.9)
  assert.ok(r.hits.includes('land') && r.way.some(p => p[0] > 7.3 && p[2] > 0.8))
  assert.ok(r.way.every((p, n) => p[0] > 7 || p[0] < 4 || !n || p[0] >= r.way[n - 1][0] || r.way.slice(0, n).some(q => q[0] > 14)), 'the edge of the ramp itself is no wall')
})

test('a hill bends the way of a ball that passes beside its top', () => {
  const C = build({ land: [{ type: 'hill', at: [7, 1.6], r: 2.5, h: 0.5 }], hole: [15.2, 0.7] })
  assert.ok(shot(C, 0, 0.5).y > 2.8)
})

test('the hole takes a slow ball, a fast one runs over it', () => {
  const C = build({ hole: [9, 2.5] })
  assert.equal(shot(C, 0, 0.45).state, 'in')
  const fast = shot(build({ map: felt(16, 5), hole: [6, 2.5] }), 0, 1)
  assert.ok(fast.hits.includes('lip') || fast.way.some(p => p[0] > 8), 'too fast')
})

test('the mushroom kicks the ball away faster than it came', () => {
  const r = shot(build({ parts: [{ type: 'bumper', at: [7, 2.5] }] }), 0, 0.42), i = r.way.findIndex((p, n) => n && p[0] < r.way[n - 1][0])
  assert.ok(r.hits.includes('bumper') && r.way[i + 1][3] > r.way[i - 3][3])
})

test('the boost speeds up along its arrows', () => {
  const boost = angle => shot(build({ parts: [{ type: 'boost', at: [6, 2.5], angle }] }), 0, 0.45)
  assert.ok(boost(0).way.some(p => p[3] > 0.45 * MAX_SPEED))
  assert.ok(boost(180).x < 6)
})

test('the belt carries a slow ball along, a fast one gets across', () => {
  const C = build({ parts: [{ type: 'belt', at: [7, 2.5], size: [3, 4], angle: 180, speed: 3 }] })
  assert.ok(shot(C, 0, 0.4).x < 5.6)
  assert.ok(shot(C, 0, 0.95).way.some(p => p[0] > 9))
})

test('the turntable carries the ball along and never keeps it', () => {
  const C = build({ parts: [{ type: 'disc', at: [7, 2.5], r: 2, speed: 0.4 }] })
  for (const power of [0.25, 0.35, 0.5]) {
    const r = shot(C, 0, power)
    assert.equal(r.state, 'rest')
    assert.ok(Math.hypot(r.x - 7, r.y - 2.5) >= 2, `power ${power}`)
  }
  assert.ok(shot(C, 0, 0.5).way.some(p => Math.abs(p[1] - 2.5) > 0.4))
})

test('the teleporter sends the ball to its partner, turned as given', () => {
  const C = build({ map: felt(16, 9), parts: [{ type: 'teleport', id: 'a', at: [6, 2.5] }, { type: 'teleport', id: 'a', at: [11, 7], turn: 0 }] })
  const r = shot(C, 0, 0.5)
  assert.ok(r.hits.includes('teleport') && r.y > 6.5 && r.x > 11)
  const turned = shot(build({ map: felt(16, 9), parts: [{ type: 'teleport', id: 'a', at: [6, 2.5], turn: -90 }, { type: 'teleport', id: 'a', at: [11, 7] }] }), 0, 0.5)
  assert.ok(turned.y < 6 && Math.abs(turned.x - 11) < 0.1)
})

test('the magnet bends the way towards itself', () => {
  assert.ok(shot(build({ parts: [{ type: 'magnet', at: [7, 1], r: 3 }] }), 0, 0.5).way.some(p => p[1] < 2.2))
})

test('the flap lets the ball through one way only', () => {
  const C = build({ parts: [{ type: 'oneway', at: [7, 2.5], width: 5, angle: 0 }] })
  assert.ok(shot(C, 0, 0.6).x > 7)
  assert.ok(shot(C, 180, 0.8, { from: [11, 2.5] }).x > 7)
})

test('the button opens the gate, for this ball only', () => {
  const C = build({ parts: [{ type: 'gate', id: 'g', at: [9, 2.5], width: 5 }, { type: 'switch', id: 'g', at: [5, 2.5] }] })
  const by = shot(C, 0, 0.7), past = shot(C, 0, 0.7, { from: [2, 1] })
  assert.deepEqual(by.keys, ['g'])
  assert.ok(by.way.some(p => p[0] > 9.5))
  assert.ok(past.x < 9 && !past.keys.length)
  assert.ok(shot(C, 0, 0.7, { from: [2, 1], keys: ['g'] }).way.some(p => p[0] > 9.5), 'and it stays open')
})

test('the windmill lets the ball through or not, depending on the moment', () => {
  const C = build({ map: felt(16, 3), tee: [2, 1.5], hole: [15.2, 0.8], parts: [{ type: 'windmill', at: [8, 1.5], width: 3 }] })
  const through = Array.from({ length: 24 }, (_, i) => shot(C, 0, 0.8, { at: i * 0.2 }).x > 9)
  assert.ok(through.includes(true) && through.includes(false), String(through))
  assert.ok(shot(C, 14, 0.7, { from: [2, 1] }).x < 8, 'the house itself is solid')
})

test('the engine pushes a ball aside, and none comes to rest on its track', () => {
  const C = build({ parts: [{ type: 'slider', from: [7, 1.4], to: [7, 3.6], period: 3 }] })
  const ends = Array.from({ length: 20 }, (_, i) => shot(C, 0, 0.36 + i * 0.01, { at: i * 0.35 }))
  assert.ok(ends.every(r => r.state === 'rest' && Math.abs(r.x - 7) > 0.6), JSON.stringify(ends.map(r => [r.state, r.x])))
})

test('the looping: with swing all the way round, too slow falls down', () => {
  const C = build({ map: felt(20, 6), hole: [19.2, 0.8], tee: [2, 2.5], parts: [{ type: 'loop', at: [8, 2.5] }] })
  const good = shot(C, 0, 1), bad = shot(C, 0, 0.7)
  assert.ok(good.way.some(p => p[2] > 2.2) && good.x > 9, `round: ${good.x}`)
  assert.ok(bad.hits.includes('loop') && (bad.hits.includes('fall') || bad.x < 8))
})

test('over the edge: the ball is lost', () => {
  const C = build({ parts: [{ type: 'jump', at: [13.5, 2.5], h: 2 }] })
  assert.equal(shot(C, 0, 1).state, 'out')
})

test('balls knock each other only if that is wanted', () => {
  const C = build({ hole: [15.2, 0.8] })
  const run = bump => { const l = [makeBall(8, 10), makeBall(24, 10)]; play(C, l, 0, { angle: 0, power: 0.6 }, { bump }); return l }
  const [a, b] = run(true)
  assert.ok(b.x > 30 && a.x < b.x)
  const [c, d] = run(false)
  assert.ok(d.x === 24 && c.x > 24)
})

test('two balls on the same spot come apart without an explosion', () => {
  const C = build(), l = [makeBall(8, 10), makeBall(8, 10)]
  play(C, l, 0, { angle: 0, power: 0.4 }, { bump: true })
  assert.ok(l.every(b => b.state === 'rest') && Math.abs(l[1].x - 8) < 0.5 && l[0].x > 20)
})

test('the ball never rolls faster than physics allows on flat felt', () => {
  const C = build(), b = makeBall(8, 10)
  strike(C, b, 0.3, 5)
  for (let n = 0, last = Infinity; b.state === 'move'; n++) { step(C, b, n * DT); const v = Math.hypot(b.vx, b.vy); assert.ok(v <= last + 1e-9); last = v }
})

test('a recording shows what was calculated', () => {
  const C = build({ map: felt(16, 9), parts: [{ type: 'teleport', id: 'a', at: [6, 2.5] }, { type: 'teleport', id: 'a', at: [11, 7] }] })
  const { track, ends } = record(C, [{ seat: 2, x: 8, y: 10, keys: [] }], 2, { angle: 0, power: 0.5, at: 0 }, { bump: false })
  const show = player(JSON.parse(JSON.stringify(track))), last = show(show.seconds + 5)[0]
  assert.equal(last.seat, 2)
  assert.ok(Math.hypot(last.x - ends[0].x, last.y - ends[0].y) < 0.02)
  // Never anywhere between the two teleporters
  for (let t = 0; t < show.seconds; t += 0.003) { const [b] = show(t); assert.ok(b.y < 13 || b.y > 25, `y ${b.y}`) }
  assert.ok(JSON.stringify(track).length < 12000)
})
