// The courses, the checker and what the solver has found out.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { COURSES, SETS } from '../src/courses/courses.js'
import { GUIDES } from '../src/courses/guides.js'
import { checkCourse } from '../src/core/check.js'
import { fingerprint } from '../src/core/fingerprint.js'
import { compile } from '../src/core/course.js'
import { makeBall, play } from '../src/core/sim.js'
import { solve } from '../src/core/solve.js'
import { decide, roughGuide } from '../src/core/bots.js'
import { random } from '../src/core/random.js'
import { FIELDS, fieldsOf } from '../src/ui/words.js'

const copy = c => structuredClone(c)
const good = () => copy(COURSES[0])

test('there are five sets of ten different courses, and all pass the checker', () => {
  assert.deepEqual(SETS.map(s => s.courses.length), [10, 10, 10, 10, 10])
  assert.equal(new Set([...COURSES, ...SETS].map(c => c.id)).size, 55)
  assert.equal(new Set(COURSES.map(c => c.name)).size, 50)
  for (const c of COURSES) assert.deepEqual(checkCourse(c), [], c.id)
})

test('a course is pure data', () => {
  for (const c of COURSES) assert.deepEqual(JSON.parse(JSON.stringify(c)), c)
})

test('the solver has proved every course as it is now', () => {
  for (const c of COURSES) {
    const g = GUIDES[c.id]
    assert.equal(g.print, fingerprint(c), `${c.id} has changed: npm run solve -- ${c.id}`)
    assert.ok(g.complete, c.id)
    assert.deepEqual(g.stuck, [], c.id)
    assert.equal(g.endless, 0, c.id)
    assert.ok(g.least <= c.par && g.casual <= c.par && c.par < c.limit, c.id)
    assert.ok(Number.isFinite(g.worst), c.id)
  }
})

test('every special field appears, and new ones come little by little', () => {
  const met = new Set()
  for (const c of COURSES) {
    const fresh = fieldsOf(c).filter(k => !met.has(k))
    assert.ok(fresh.length <= 3, `${c.id}: ${fresh}`)
    fresh.forEach(k => met.add(k))
  }
  assert.deepEqual([...met].sort(), Object.keys(FIELDS).sort())
})

test('a strong computer player finishes every course within par', () => {
  COURSES.forEach((c, i) => {
    const C = compile(c), rnd = random(5 + i)
    let b = makeBall(C.tee.x, C.tee.y), n = 0
    while (b.state !== 'in' && n < c.limit) {
      const s = decide(C, GUIDES[c.id].guide, [{ seat: 0, x: b.x, y: b.y, keys: b.keys }], 0, { level: 'stark', now: n * 3, rnd }), was = b
      b = makeBall(b.x, b.y, b.keys)
      play(C, [b], 0, s)
      n++
      if (!['in', 'rest'].includes(b.state)) { b = Object.assign(was, { state: 'rest' }); n++ }
    }
    assert.ok(b.state === 'in' && n <= c.par, `${c.id}: ${n}`)
  })
})

test('computer players also manage without the solver, for courses made later', () => {
  const C = compile(COURSES[0]), g = roughGuide(C)
  let b = makeBall(C.tee.x, C.tee.y), n = 0
  while (b.state !== 'in' && n < 7) { const s = decide(C, g, [{ seat: 0, x: b.x, y: b.y, keys: [] }], 0, { level: 'normal', rnd: random(3) }); b = makeBall(b.x, b.y); play(C, [b], 0, s); n++ }
  assert.equal(b.state, 'in')
})

test('the checker finds what is wrong', () => {
  const cases = {
    'no course': null,
    'other format': { ...good(), format: 9 },
    'unknown sign': { ...good(), map: good().map.map(l => l.replace('#', 'x')) },
    'uneven rows': { ...good(), map: [...good().map.slice(1), '###'] },
    'too big': { ...good(), map: Array(30).fill('#'.repeat(10)) },
    'no par': { ...good(), par: 0 },
    'limit below par': { ...good(), limit: 1 },
    'tee beside the course': { ...good(), tee: [-3, 0] },
    'hole beside the course': { ...good(), hole: [99, 99] },
    'hole on the tee': { ...good(), hole: good().tee },
    'unknown part': { ...good(), parts: [{ type: 'rakete', at: [2, 2] }] },
    'inherited name as part': { ...good(), parts: [{ type: 'constructor', at: [2, 2] }] },
    'part without place': { ...good(), parts: [{ type: 'bumper' }] },
    'number out of range': { ...good(), parts: [{ type: 'windmill', at: good().tee, period: 0 }] },
    'no number': { ...good(), parts: [{ type: 'bumper', at: [NaN, 1] }] },
    'single teleporter': { ...good(), parts: [{ type: 'teleport', id: 'a', at: good().tee }] },
    'gate without button': { ...good(), parts: [{ type: 'gate', id: 'a', at: [5, 5] }] },
    'button without gate': { ...good(), parts: [{ type: 'switch', id: 'a', at: good().tee }] },
    'half a ramp': { ...good(), land: [{ type: 'ramp', area: [0, 0, 2, 2], z: 0 }] },
    'decoration on the course': { ...good(), decor: [{ kind: 'baum', at: good().tee }] }
  }
  for (const [name, c] of Object.entries(cases)) assert.ok(checkCourse(c).length, name)
})

test('the solver notices a hole nobody can reach', async () => {
  const wall = { ...good(), map: ['######..######', '######..######', '######..######'], tee: [1, 1.5], hole: [12, 1.5], land: [], parts: [], decor: [] }
  assert.deepEqual(checkCourse(wall), [])
  const r = await solve(wall, { angles: 12 })
  assert.equal(r.least, Infinity)
  assert.ok(r.stuck.length)
})
