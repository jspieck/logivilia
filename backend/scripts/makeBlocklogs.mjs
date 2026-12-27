// Builds seed/blocklogs.json from the pixel motifs in seed/blocklogMotifs.json:
// each motif's picture becomes the solution, and generateBlocklog
// (shared/puzzles/blocklogSolver.js) picks numbers that logic alone solves.
// Deterministic (the seed comes from the name), so running it again gives
// the same puzzles. Every result is checked with the plugin's checkSolvable.
//
//   node scripts/makeBlocklogs.mjs            (from the backend folder)
//   node scripts/makeBlocklogs.mjs --drafts   the AI drafts instead:
//       seed/blocklogDraftMotifs.json -> seed/blocklogDrafts.json. Bigger
//       pictures, so bigger blocks, and the best of several seeds (fewest 1s).
//       --drafts2 does the same for the second set (…Motifs2 -> …Drafts2).
//
// Motif format: { name, palette: { letter: '#hex' }, rows: ['..ab..', ...],
// background?: '#hex' }, '.' = background (white unless given). Before drawing a new motif, search
// docs/puzzle-catalog.md for its subject (npm run check:duplicates).

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { generateBlocklog, cluesOf } from '../../shared/puzzles/blocklogSolver.js';
import { scoreBlocklog, difficultyLevel } from '../../shared/puzzles/difficultyScore.js';
import blocklog from '../../shared/puzzles/blocklog.js';

const backend = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SETS = {
  first: { motifs: 'seed/blocklogMotifs.json', out: 'seed/blocklogs.json', date: '2026-12-19', maxArea: 12, seeds: 1 },
  drafts: { motifs: 'seed/blocklogDraftMotifs.json', out: 'seed/blocklogDrafts.json', date: '2026-12-27', maxArea: 20, seeds: 12 },
  drafts2: { motifs: 'seed/blocklogDraftMotifs2.json', out: 'seed/blocklogDrafts2.json', date: '2026-12-27', maxArea: 20, seeds: 12 }
};
const set = process.argv.includes('--drafts2') ? SETS.drafts2 : process.argv.includes('--drafts') ? SETS.drafts : SETS.first;
const motifs = JSON.parse(fs.readFileSync(path.join(backend, set.motifs), 'utf8'));
const BACKGROUND = '#FFFFFF';

const seedOf = name => [...name].reduce((h, ch) => (Math.imul(h, 31) + ch.codePointAt(0)) >>> 0, 7);

function puzzleOf (motif) {
  const letters = Object.keys(motif.palette);
  const width = motif.rows[0].length;
  const height = motif.rows.length;
  if (motif.rows.some(row => row.length !== width)) throw new Error(`${motif.name}: rows differ in length`);
  const solution = motif.rows.map(row => [...row].map(ch => {
    if (ch === '.') return 0;
    const k = letters.indexOf(ch);
    if (k === -1) throw new Error(`${motif.name}: "${ch}" is not in the palette`);
    return k + 1;
  }));
  const onesOf = numbers => cluesOf(numbers).filter(c => c.n === 1).length;
  let { information } = generateBlocklog(solution, { seed: seedOf(motif.name), maxArea: set.maxArea });
  for (let k = 1; k < set.seeds; k++) {
    const next = generateBlocklog(solution, { seed: seedOf(motif.name) + k, maxArea: set.maxArea }).information;
    if (onesOf(next) < onesOf(information)) information = next;
  }
  const clues = cluesOf(information);
  const average = (width * height) / clues.length;
  const difficulty = difficultyLevel(scoreBlocklog(information));
  const data = {
    name: motif.name,
    difficulty,
    width,
    height,
    numColor: letters.length,
    colors: [...letters.map(ch => motif.palette[ch]), motif.background || BACKGROUND],
    information,
    solution,
    date: set.date
  };
  const problem = blocklog.checkData(data) || blocklog.checkSolvable(data);
  if (problem) throw new Error(`${motif.name}: ${JSON.stringify(problem)}`);
  return { data, clues: clues.length, ones: clues.filter(c => c.n === 1).length, average };
}

const out = motifs.map(puzzleOf);
for (const { data, clues, ones, average } of out) {
  console.log(`${data.name.padEnd(20)} ${data.width}x${data.height}  ${clues} numbers (${ones} ones, ⌀ ${average.toFixed(1)} cells)  difficulty ${data.difficulty}`);
}
fs.writeFileSync(path.join(backend, set.out), JSON.stringify(out.map(p => p.data)) + '\n');
console.log(`Wrote ${out.length} blocklogs to ${set.out}`);
