// Difficulty of all four puzzle types, from one thing only: the work it takes
// to solve them. Grid size, number of colours and path lengths are not
// factors. A bigger or more colourful puzzle is only harder if it really
// needs more steps, and then the steps already say so.
//
//   work  = STEP x steps + CONTRADICTION x contradictions + chain
//           + SEARCH x sqrt(search)
//   score = 10 x work
//
//   steps           deductions that told something new:
//                   nonogram  a row or column that decided cells
//                   linelog   a path to find, plus log2 of the routes it could
//                             take in the empty grid (each doubling of the
//                             routes is one more thing to rule out)
//                   blocklog  a number that lost places, gained cells or got
//                             its block
//                   logical   a clue, or the table itself, ruling something out
//   contradictions  how often that got stuck, and something had to be assumed
//                   and seen to fail
//   chain           the steps followed inside those assumptions: a clash after
//                   two steps is easy to see, one after forty is not
//   search          places where the solver had to choose and try. As a square
//                   root, because the branches of a search repeat each other.
//
// The solvers count all this themselves, so the editors (their Web Workers)
// and the server (its worker threads) get the same number.
//
// A mosaic is as hard as its hardest tile: every tile is a puzzle of its own,
// so more of them take longer but are not harder.
//
// The score has no upper limit (the creators' high score, stored for nonograms
// and linelogs). The difficulty 1-5 suggested in the editors and the review
// is the same score in five levels (difficultyLevel).

import { solveNonogram } from './nonogramSolver.js';
import { solveLinelog } from './linelogSolver.js';
import { tilesOf, sliceGrid, swapBackground, backgroundsOf } from './tiles.js';
import { lineClues, column, toNumberGrid } from './grid.js';

// Largest stored score: the column is a BIGINT, but numbers above this are
// past what anyone could tell apart anyway.
export const MAX_SCORE = 1e15;

// Using a clue or finding a route takes about twice as long as reading one
// line of a nonogram or placing one block.
const STEP = { nonogram: 1, linelog: 2, blocklog: 1, logical: 2 };
const CONTRADICTION = 5;
const SEARCH = 30;

/** Scores at which difficulty 2, 3, 4 and 5 begin. */
export const LEVEL_BOUNDS = [350, 700, 1300, 3000];

/** Difficulty 1-5 of a score. */
export const difficultyLevel = score => 1 + LEVEL_BOUNDS.filter(bound => score >= bound).length;

/**
 * @param {keyof typeof STEP} type
 * @param {{ steps: number, contradictions?: number, chain?: number, search?: number }} effort
 */
function scoreFrom (type, { steps, contradictions = 0, chain = 0, search = 0 }) {
  const work = STEP[type] * steps + CONTRADICTION * contradictions + chain + SEARCH * Math.sqrt(Math.max(0, search));
  return Math.min(MAX_SCORE, Math.max(1, Math.round(10 * work)));
}

/**
 * Score of one nonogram (no tiles) from its solver result.
 * @param {{ deductions?: number, probes?: number, probeChain?: number, nodes?: number }} result
 */
export function nonogramScore ({ deductions = 0, probes = 0, probeChain = 0, nodes = 0 }) {
  return scoreFrom('nonogram', { steps: deductions, contradictions: probes, chain: probeChain, search: nodes });
}

/**
 * Score of one linelog (no tiles) from its solver result (with `countRoutes`).
 * @param {{ routes?: number[], guesses?: number }} result
 */
export function linelogScore ({ routes = [], guesses = 0 }) {
  return scoreFrom('linelog', { steps: routes.reduce((sum, n) => sum + 1 + Math.log2(Math.max(1, n)), 0), search: guesses });
}

/**
 * Score of a blocklog from its solver result.
 * @param {{ deductions: number, nodes?: number }} result
 */
export function blocklogScore ({ deductions, nodes = 0 }) {
  return scoreFrom('blocklog', { steps: deductions, search: nodes });
}

/**
 * Score of a logical from its solver result. (Its first search node only
 * reads off the finished table.)
 * @param {{ deductions: number, contradictions?: number, chain?: number, nodes?: number }} result
 */
export function logicalScore ({ deductions, contradictions = 0, chain = 0, nodes = 0 }) {
  return scoreFrom('logical', { steps: deductions, contradictions, chain, search: nodes - 1 });
}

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
  return nonogramScore(result);
}

/** Linelog score from numbers and picture, or null if not unique in time. */
export function scoreLinelog (information, picture, { maxMillis = 3000 } = {}) {
  if (!picture.some(row => row.some(v => v))) return 0;
  const height = picture.length;
  const width = height ? picture[0].length : 0;
  const informationColors = information.map((row, y) => row.map((n, x) => (Number(n) ? picture[y][x] : 0)));
  const result = solveLinelog({ width, height, information, informationColors }, { target: picture, maxMillis, countRoutes: true });
  if (result.status !== 'unique') return null;
  return linelogScore(result);
}

/**
 * The score of a stored puzzle (data as saved), or null when the type stores
 * none or the solver ran out of time. Mosaics: their hardest tile, within
 * `maxMillis` for all of them.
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
  let hardest = 0;
  for (const tile of tiles) {
    const left = maxMillis - (Date.now() - started);
    if (left <= 0) return null;
    const score = scoreOf(tile, left);
    if (score === null) return null;
    hardest = Math.max(hardest, score);
  }
  return hardest;
}
