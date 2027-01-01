// Turns the linelog motifs drawn in mosaic-demos/linelog-draft-scenes.mjs
// (seed/linelogDraftMotifs.json) into unique linelogs, seed/linelogDrafts.json.
// Every puzzle runs in its own worker thread; the generator joins cells into
// paths as long as the puzzle stays unique, then the server's checks run.
//
// Usage (from the backend folder):
//   node scripts/makeLinelogs.mjs [--drafts2] [--seconds 90] [--threads 8] [name ...]
// With names, only those are made again; the others keep their numbers.
// --drafts2: linelog-draft-scenes-2.mjs, linelogDraftMotifs2.json -> linelogDrafts2.json.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import linelog from '../../shared/puzzles/linelog.js';
import { solveLinelog } from '../../shared/puzzles/linelogSolver.js';
import { generate, informationOf } from '../../shared/puzzles/linelogEditor.js';
import { linelogScore, difficultyLevel } from '../../shared/puzzles/difficultyScore.js';

const self = fileURLToPath(import.meta.url);
const seedDir = path.join(path.dirname(self), '..', 'seed');

function make ({ motif, index, seconds, date }) {
  const keys = Object.keys(motif.palette);
  const solution = motif.rows.map(row => [...row].map(c => keys.indexOf(c) + 1));
  const height = solution.length;
  const width = solution[0].length;
  const started = Date.now();
  // Longest path 10, 12, 14 or 16, so the puzzles feel different.
  const { paths, complete } = generate(solution, [], { maxNumber: 10 + (index % 4) * 2, maxMillis: seconds * 1000, seed: index + 1 });
  const { information } = informationOf(solution, paths);
  const data = { width, height, numColor: keys.length, colors: [...Object.values(motif.palette), motif.background], information, solution };
  const checkStarted = Date.now();
  const problem = linelog.checkData(data) || linelog.checkSolvable(data);
  const checkMillis = Date.now() - checkStarted;
  const result = solveLinelog(linelog.computeClues(data), { target: solution, maxMillis: 10000, countRoutes: true });
  const difficulty = difficultyLevel(linelogScore(result));
  const cells = solution.flat().filter(Boolean).length;
  const ones = information.flat().filter(n => n === 1).length;
  return {
    problem,
    complete,
    row: { name: motif.name, difficulty, date, ...data },
    note: `${width}x${height} ★${difficulty} ${cells} cells, ${paths.length} paths, ${ones} ones, check ${checkMillis} ms, ${Math.round((Date.now() - started) / 1000)} s`
  };
}

if (!isMainThread) {
  parentPort.postMessage(make(workerData));
} else {
  const args = process.argv.slice(2);
  const second = args.includes('--drafts2');
  if (second) args.splice(args.indexOf('--drafts2'), 1);
  const outFile = path.join(seedDir, second ? 'linelogDrafts2.json' : 'linelogDrafts.json');
  const date = second ? '2027-01-01' : '2026-12-30';
  const option = (name, fallback) => {
    const i = args.indexOf(name);
    return i < 0 ? fallback : Number(args.splice(i, 2)[1]);
  };
  const seconds = option('--seconds', 90);
  const threads = option('--threads', 8);
  const motifs = JSON.parse(fs.readFileSync(path.join(seedDir, second ? 'linelogDraftMotifs2.json' : 'linelogDraftMotifs.json'), 'utf8'));
  const old = args.length && fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : [];
  const rows = new Map(old.map(row => [row.name, row]));
  // Biggest first, so the long ones do not start last.
  const queue = motifs.map((motif, index) => ({ motif, index, seconds, date }))
    .filter(job => !args.length || args.includes(job.motif.name))
    .sort((a, b) => b.motif.rows.join('').length - a.motif.rows.join('').length);
  let failed = 0;
  const next = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const result = await new Promise((resolve, reject) => {
        const worker = new Worker(self, { workerData: job });
        worker.once('message', resolve);
        worker.once('error', reject);
      });
      if (result.problem) failed++;
      else rows.set(job.motif.name, result.row);
      console.log(`${job.motif.name}: ${result.note}${result.complete ? '' : ', TIME RAN OUT'}${result.problem ? ` FAILED ${JSON.stringify(result.problem)}` : ''}`);
    }
  };
  await Promise.all(Array.from({ length: threads }, next));
  const done = motifs.map(m => rows.get(m.name)).filter(Boolean);
  fs.writeFileSync(outFile, '[\n' + done.map(row => JSON.stringify(row)).join(',\n') + '\n]\n');
  console.log(`${done.length} of ${motifs.length} linelogs in ${outFile}`);
  process.exitCode = failed ? 1 : 0;
}
