// Builds seed/blocklogs.json from the pixel motifs in seed/blocklogMotifs.json:
// each motif's picture becomes the solution, and generateBlocklog
// (shared/puzzles/blocklogSolver.js) picks numbers that logic alone solves.
// Deterministic (the seed comes from the name), so running it again gives
// the same puzzles. Every result is checked with the plugin's checkSolvable.
//
//   node scripts/makeBlocklogs.mjs            (from the backend folder)
//
// Motif format: { name, palette: { letter: '#hex' }, rows: ['..ab..', ...] },
// '.' = background (white). Before drawing a new motif, search
// docs/puzzle-catalog.md for its subject (npm run check:duplicates).

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { generateBlocklog, cluesOf } from '../../shared/puzzles/blocklogSolver.js';
import blocklog from '../../shared/puzzles/blocklog.js';

const backend = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const motifs = JSON.parse(fs.readFileSync(path.join(backend, 'seed/blocklogMotifs.json'), 'utf8'));
const BACKGROUND = '#FFFFFF';
const DATE = '2026-12-19';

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
  const { information } = generateBlocklog(solution, { seed: seedOf(motif.name) });
  const clues = cluesOf(information);
  // Difficulty from the size (every seed blocklog solves without guessing).
  const average = (width * height) / clues.length;
  const difficulty = width * height <= 100 ? 1 : width * height <= 160 ? 2 : 3;
  const data = {
    name: motif.name,
    difficulty,
    width,
    height,
    numColor: letters.length,
    colors: [...letters.map(ch => motif.palette[ch]), BACKGROUND],
    information,
    solution,
    date: DATE
  };
  const problem = blocklog.checkData(data) || blocklog.checkSolvable(data);
  if (problem) throw new Error(`${motif.name}: ${JSON.stringify(problem)}`);
  return { data, clues: clues.length, ones: clues.filter(c => c.n === 1).length, average };
}

const out = motifs.map(puzzleOf);
for (const { data, clues, ones, average } of out) {
  console.log(`${data.name.padEnd(20)} ${data.width}x${data.height}  ${clues} numbers (${ones} ones, ⌀ ${average.toFixed(1)} cells)  difficulty ${data.difficulty}`);
}
fs.writeFileSync(path.join(backend, 'seed/blocklogs.json'), JSON.stringify(out.map(p => p.data)) + '\n');
console.log(`Wrote ${out.length} blocklogs to seed/blocklogs.json`);
