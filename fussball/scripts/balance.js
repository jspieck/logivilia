// Lets the computer play many games against itself and reports whether one
// team has the edge.   node scripts/balance.js [games] [level] [seed]
// Spread over a few threads. KINDS can be tried out: TUNE='{"2":{"m":12}}'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { kickoff, run, KINDS } from '../src/core/sim.js'
import { choose } from '../src/core/bots.js'
import { random } from '../src/core/random.js'

const TARGET = 3, LIMIT = 100, DRY = 10 // like the game: a new kick-off after ten moves

function play ({ games, level, seed }) {
  for (const [i, change] of Object.entries(JSON.parse(process.env.TUNE || '{}'))) Object.assign(KINDS[i], change)
  const rnd = random(seed)
  const r = { wins: [0, 0], goals: [0, 0], moves: 0, longest: 0, open: 0, dry: 0, secs: 0, over40: 0 }
  for (let g = 0; g < games; g++) {
    const score = [0, 0]
    let s = kickoff(), n = 0, since = 0
    while (Math.max(...score) < TARGET && n < LIMIT) {
      const a = choose(s, [0, 1], { level, rnd }), b = choose(s, [2, 3], { level, rnd })
      s = run(s, a.map((p, i) => p || b[i]))
      n++; since++; r.secs += s.t
            if (s.goal !== null) { score[s.goal]++; r.goals[s.goal]++; s = kickoff(); since = 0 }
      if (since >= DRY) { r.dry++; s = kickoff(); since = 0 }
    }
    r.moves += n; r.longest = Math.max(r.longest, n)
    if (n > 40) r.over40++
    if (Math.max(...score) < TARGET) r.open++; else r.wins[score[0] > score[1] ? 0 : 1]++
  }
  return r
}

if (!isMainThread) parentPort.postMessage(play(workerData))
else {
  const games = Number(process.argv[2]) || 1000, level = process.argv[3] || 'normal', seed = Number(process.argv[4]) || 1
  const n = Math.max(1, Math.min(8, Math.floor(availableParallelism() / 2)))
  const parts = await Promise.all(Array.from({ length: n }, (_, i) => new Promise((resolve, reject) => {
    new Worker(new URL(import.meta.url), { workerData: { games: Math.ceil(games / n), level, seed: seed * 1000 + i } }).on('message', resolve).on('error', reject)
  })))
  const sum = f => parts.reduce((a, p) => a + f(p), 0), most = f => Math.max(...parts.map(f))
  const w = sum(p => p.wins[0]), l = sum(p => p.wins[1]), all = w + l + sum(p => p.open), share = w / (w + l), moves = sum(p => p.moves)
  const err = 1.96 * Math.sqrt(share * (1 - share) / (w + l)), goals = [0, 1].map(t => sum(p => p.goals[t]))
  console.log(`${all} games, both sides "${level}", first to ${TARGET} goals`)
  console.log(`  Fuchs & Hase win ${(share * 100).toFixed(1)} % (± ${(err * 100).toFixed(1)}), Dachs & Frosch ${(100 - share * 100).toFixed(1)} %; goals ${goals.join(' : ')}`)
  console.log(`  ${(moves / all).toFixed(1)} moves per game (longest ${most(p => p.longest)}, over 40: ${(sum(p => p.over40) / all * 100).toFixed(1)} %), ${(moves / (goals[0] + goals[1])).toFixed(1)} per goal, ${(sum(p => p.secs) / moves).toFixed(1)} s each; new kick-off after 10 moves without a goal: ${sum(p => p.dry)} times, unfinished: ${sum(p => p.open)}`)
}
