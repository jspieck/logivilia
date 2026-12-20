// Open-ended difficulty score for nonograms and linelogs: one number with no
// upper limit, so creators can chase the hardest puzzle of all time. The
// 1–5 difficulty stays what players filter by; this is the creator's
// high score. It measures the work the solver needs, so the editor (its Web
// Worker) and the server (its worker threads) get the same number for the
// same puzzle.
//
// Nonogram:  cells × colours × rounds × (1 + probes) × (1 + √nodes)
//   cells   size of the grid
//   colours 1 + 0.25 per fill colour beyond the first
//   rounds  line-logic sweeps over the rows and columns (deep chains of
//           deductions take many)
//   probes  how often line logic got stuck and a cell had to be decided by
//           assuming a colour and finding a contradiction
//   nodes   search nodes when even that was not enough
// Linelog:   10 × Σ length^1.5 over the paths × colours × (1 + guesses)
//   longer paths count for more than many short ones; guesses are the
//   places where the solver had to try more than one path.
// Mosaic: the sum of its tiles' scores.
//
// For a feel (the seed puzzles): a 5x5 starter scores about 50 (nonogram)
// or 300 (linelog), a typical 15x15 a few thousand, the hardest seed
// nonogram (25x70, 161 probes) about 47 million.

import { solveNonogram } from './nonogramSolver.js';
import { solveLinelog } from './linelogSolver.js';
import { tilesOf, sliceGrid, swapBackground, backgroundsOf } from './tiles.js';
import { lineClues, column, toNumberGrid } from './grid.js';

// Largest stored score: the column is a BIGINT, but numbers above this are
// past what anyone could tell apart anyway.
export const MAX_SCORE = 1e15;

const clamp = n => Math.min(MAX_SCORE, Math.max(0, Math.round(n)));

const colourFactor = colours => 1 + 0.25 * Math.max(0, colours - 1);

/**
 * Score of one nonogram (no tiles) from its solver result.
 * @param {{ width: number, height: number, colours: number, rounds?: number, probes?: number, nodes?: number }} info
 */
export function nonogramScore ({ width, height, colours, rounds = 0, probes = 0, nodes = 0 }) {
  return clamp(width * height * colourFactor(colours) * Math.max(1, rounds) *
    (1 + probes) * (1 + Math.sqrt(nodes)));
}

/**
 * Score of one linelog (no tiles).
 * @param {{ lengths: number[], colours: number, guesses?: number }} info
 *   lengths: every path's number (1s included)
 */
export function linelogScore ({ lengths, colours, guesses = 0 }) {
  const paths = lengths.reduce((sum, n) => sum + n ** 1.5, 0);
  return clamp(10 * paths * colourFactor(colours) * (1 + guesses));
}

/** Path lengths of a linelog's numbers: one entry per path (a pair of n > 1, or a 1). */
export function pathLengths (information) {
  /** @type {number[]} */
  const lengths = [];
  const count = new Map();
  for (const row of information || []) {
    for (const cell of row || []) {
      const n = Number(cell) || 0;
      if (n === 1) lengths.push(1);
      else if (n > 1) count.set(n, (count.get(n) || 0) + 1);
    }
  }
  count.forEach((c, n) => { for (let i = 0; i < Math.floor(c / 2); i++) lengths.push(n); });
  return lengths;
}

const usedColours = grid => new Set(grid.flat().filter(v => v)).size;

function gridClues (grid) {
  const width = grid.length ? grid[0].length : 0;
  return {
    rowClues: grid.map(lineClues),
    columnClues: Array.from({ length: width }, (_, x) => lineClues(column(grid, x)))
  };
}

/** Nonogram score of a colour grid (0 = background), or null if not unique in time. */
export function scoreNonogramGrid (grid, { maxMillis = 3000 } = {}) {
  if (!grid.some(row => row.some(v => v))) return 0;
  const result = solveNonogram(gridClues(grid), { limit: 2, maxMillis });
  if (!result.complete || result.solutions.length !== 1) return null;
  return nonogramScore({ width: grid[0].length, height: grid.length, colours: usedColours(grid), ...result });
}

/** Linelog score from numbers and picture, or null if not unique in time. */
export function scoreLinelog (information, picture, { maxMillis = 3000 } = {}) {
  if (!picture.some(row => row.some(v => v))) return 0;
  const height = picture.length;
  const width = height ? picture[0].length : 0;
  const informationColors = information.map((row, y) => row.map((n, x) => (Number(n) ? picture[y][x] : 0)));
  const result = solveLinelog({ width, height, information, informationColors }, { target: picture, maxMillis });
  if (result.status !== 'unique') return null;
  return linelogScore({ lengths: pathLengths(information), colours: usedColours(picture), guesses: result.guesses });
}

/**
 * The score of a stored puzzle (data as saved), or null when the type has
 * none or the solver ran out of time. Mosaics: the sum over their tiles,
 * within `maxMillis` for all of them.
 * @param {string} type
 * @param {any} data
 */
export function puzzleScore (type, data, { maxMillis = 3000 } = {}) {
  if (type !== 'nonogram' && type !== 'linelog') return null;
  const solution = toNumberGrid(Array.isArray(data?.solution) ? data.solution : []);
  const height = Number(data?.height);
  const width = Number(data?.width);
  if (!solution.length || solution.length < height) return null;
  const picture = solution.slice(0, height).map(row => row.slice(0, width));
  const information = type === 'linelog'
    ? toNumberGrid(Array.isArray(data.information) ? data.information : []).slice(0, height).map(row => row.slice(0, width))
    : null;
  const scoreOf = (tile, millis) => {
    const part = tile ? sliceGrid(picture, tile) : picture;
    if (type === 'nonogram') {
      return scoreNonogramGrid(tile && backgrounds ? swapBackground(part, backgrounds[tile.index]) : part, { maxMillis: millis });
    }
    return scoreLinelog(tile ? sliceGrid(information, tile) : information, part, { maxMillis: millis });
  };
  const tiles = tilesOf(data);
  const backgrounds = tiles && type === 'nonogram' ? backgroundsOf(data, tiles.length) : null;
  if (!tiles) return scoreOf(null, maxMillis);
  const started = Date.now();
  let total = 0;
  for (const tile of tiles) {
    const left = maxMillis - (Date.now() - started);
    if (left <= 0) return null;
    const score = scoreOf(tile, left);
    if (score === null) return null;
    total += score;
  }
  return clamp(total);
}
