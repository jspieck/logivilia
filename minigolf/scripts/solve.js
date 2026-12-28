// Proves the courses and writes src/courses/guides.js, spread over the processor's cores.
//   npm run solve            all courses
//   npm run solve -- muehle  only these; the others keep their result
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { writeFile } from 'node:fs/promises'
import { COURSES } from '../src/courses/courses.js'
import { compile } from '../src/core/course.js'
import { checkCourse } from '../src/core/check.js'
import { solve, explore } from '../src/core/solve.js'
import { fingerprint } from '../src/core/fingerprint.js'

if (isMainThread) {
  const only = process.argv.slice(2)
  const old = await import('../src/courses/guides.js').then(m => m.GUIDES, () => ({}))
  const idle = [], jobs = []
  const next = () => { while (idle.length && jobs.length) { const w = idle.pop(), j = jobs.shift(); w.once('message', r => { idle.push(w); j.resolve(r); next() }); w.postMessage(j.job) } }
  const workers = Array.from({ length: Math.max(1, Math.floor(availableParallelism() * 0.75)) }, () => new Worker(new URL(import.meta.url)))
  idle.push(...workers)
  const all = await Promise.all(COURSES.map(async (c, i) => {
    if (only.length && !only.includes(c.id)) return [c.id, old[c.id]]
    const bad = checkCourse(c)
    if (bad.length) { console.log(c.id, bad); return [c.id, null] }
    const r = await solve(c, { expand: (places, how) => Promise.all(places.map(place => new Promise(resolve => { jobs.push({ job: { i, place, how }, resolve }); next() }))) })
    console.log(`${c.id.padEnd(18)} par ${c.par}  least ${r.least}  casual ${r.casual}  worst ${r.worst}  places ${r.states}${r.complete ? '' : ' (cut off)'}  stuck ${JSON.stringify(r.stuck)}  endless ${r.endless}`)
    return [c.id, { print: fingerprint(c), ...r }]
  }))
  workers.forEach(w => w.terminate())
  const lines = all.filter(([, g]) => g).map(([id, g]) => `  ${JSON.stringify(id)}: ${JSON.stringify(g)}`)
  await writeFile(new URL('../src/courses/guides.js', import.meta.url), `// Written by "npm run solve". Do not edit by hand.\nexport const GUIDES = {\n${lines.join(',\n')}\n}\n`)
} else {
  const built = new Map()
  parentPort.on('message', ({ i, place, how }) => {
    if (!built.has(i)) built.set(i, compile(COURSES[i]))
    parentPort.postMessage(explore(built.get(i), place, how))
  })
}
