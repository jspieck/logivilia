// The computer players alone on every course: strokes on average, worst case.
//   npm run balance -- 60 normal        rounds, level (leicht, normal, stark)
//   npm run balance -- 60 - muehle moor  only these courses, all levels
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { COURSES } from '../src/courses/courses.js'
import { GUIDES } from '../src/courses/guides.js'
import { compile } from '../src/core/course.js'
import { makeBall, play } from '../src/core/sim.js'
import { decide } from '../src/core/bots.js'
import { random } from '../src/core/random.js'

const rounds = Number(process.argv[2]) || 60, levels = process.argv[3] && process.argv[3] !== '-' ? [process.argv[3]] : ['leicht', 'normal', 'stark']
if (isMainThread) {
  const n = Math.max(1, Math.floor(availableParallelism() * 0.75)), only = process.argv.slice(4), chosen = COURSES.map((c, i) => i).filter(i => !only.length || only.includes(COURSES[i].id))
  const jobs = chosen.flatMap(i => levels.map(level => ({ i, level })))
  const out = {}
  await Promise.all(Array.from({ length: n }, () => new Promise(resolve => {
    const w = new Worker(new URL(import.meta.url), { workerData: { rounds } })
    const next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else w.terminate().then(resolve) }
    w.on('message', r => { out[`${r.i}${r.level}`] = r; next() })
    next()
  })))
  console.log(`${rounds} rounds each: strokes on average (holes in one %, over the limit %, penalties per round)`)
  chosen.forEach(i => { const c = COURSES[i]; console.log(c.id.padEnd(18), `par ${c.par} `, levels.map(l => { const r = out[`${i}${l}`]; return `${l} ${r.mean.toFixed(2)} (${r.ace}, ${r.over}, ${r.pen})` }).join('   ')) })
  for (const l of levels) console.log(l, 'total', chosen.reduce((s, i) => s + out[`${i}${l}`].mean, 0).toFixed(1), 'par', chosen.reduce((s, i) => s + COURSES[i].par, 0))
} else {
  parentPort.on('message', ({ i, level }) => {
    const c = COURSES[i], C = compile(c), rnd = random(i * 77 + level.length), all = []
    let pen = 0
    for (let k = 0; k < workerData.rounds; k++) {
      let b = makeBall(C.tee.x, C.tee.y), n = 0, t = 0
      while (n < c.limit) {
        const from = [b.x, b.y, b.keys], stroke = decide(C, GUIDES[c.id].guide, [b], 0, { level, rnd, now: t })
        t = stroke.at + play(C, [b], 0, stroke) + 1
        n++
        if (b.state === 'in') break
        if (b.state !== 'rest') { if (b.state !== 'lost') { n++; pen++ } b = makeBall(...from) }
      }
      all.push(b.state === 'in' && n <= c.limit ? n : c.limit + 1)
    }
    const share = f => Math.round(all.filter(f).length / all.length * 100)
    parentPort.postMessage({ i, level, mean: all.reduce((a, b) => a + b) / all.length, ace: share(v => v === 1), over: share(v => v > c.limit), pen: (pen / all.length).toFixed(1) })
  })
}
