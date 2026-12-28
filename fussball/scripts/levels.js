// Lets two levels play each other, changing sides after every game.
// node scripts/levels.js <level> <level> [games] [seed]
import { kickoff, run } from '../src/core/sim.js'
import { choose } from '../src/core/bots.js'
import { random } from '../src/core/random.js'

const [a, b] = process.argv.slice(2), games = Number(process.argv[4]) || 60, rnd = random(Number(process.argv[5]) || 7)
let won = 0
for (let g = 0; g < games; g++) {
  const level = g % 2 ? [b, a] : [a, b], score = [0, 0]
  let s = kickoff(), since = 0
  for (let n = 0; n < 100 && Math.max(...score) < 3; n++) {
    const red = choose(s, [0, 1], { level: level[0], rnd }), blue = choose(s, [2, 3], { level: level[1], rnd })
    s = run(s, red.map((p, i) => p || blue[i]))
    since++
    if (s.goal !== null) { score[s.goal]++; s = kickoff(); since = 0 }
    if (since >= 10) { s = kickoff(); since = 0 }
  }
  if (score[g % 2] > score[1 - g % 2]) won++
}
console.log(`${a} against ${b}: ${(won / games * 100).toFixed(0)} % won over ${games} games`)
