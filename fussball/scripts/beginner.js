// How a beginner fares who always runs straight at the ball with full power,
// with a computer partner, against each level.   node scripts/beginner.js [games] [level] [seed]
import { kickoff, run, mate, teamOf, cleanPlan } from '../src/core/sim.js'
import { choose, LEVELS } from '../src/core/bots.js'
import { random } from '../src/core/random.js'

const games = Number(process.argv[2]) || 400
const levels = process.argv[3] ? [process.argv[3]] : Object.keys(LEVELS)
for (const level of levels) {
  const rnd = random(Number(process.argv[4]) || 7), wins = [0, 0, 0, 0]
  for (let g = 0; g < games; g++) {
    const me = g % 4, team = teamOf(me), score = [0, 0]
    let s = kickoff(), since = 0
    for (let n = 0; n < 100 && Math.max(...score) < 3; n++) {
      const m = s.men[me], plan = cleanPlan({ dx: s.ball.x - m.x, dy: s.ball.y - m.y, power: 1, late: false })
      const own = choose(s, [mate(me)], { level, partner: plan, rnd })
      const theirs = choose(s, team ? [0, 1] : [2, 3], { level, rnd })
      s = run(s, [0, 1, 2, 3].map(i => (i === me ? plan : own[i] || theirs[i])))
      since++
      if (s.goal !== null) { score[s.goal]++; s = kickoff(); since = 0 }
      if (since >= 10) { s = kickoff(); since = 0 }
    }
    if (score[team] > score[1 - team]) wins[me]++
  }
  console.log(`${level}: ${(wins.reduce((a, b) => a + b) / games * 100).toFixed(1)} % won over ${games} games; as Fuchs, Hase, Dachs, Frosch: ${wins.map(w => (w / games * 400).toFixed(0) + ' %').join(', ')}`)
}
