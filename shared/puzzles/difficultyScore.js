// Difficulty of all puzzle types, from one thing only: the work it takes
// to solve them. Grid size, number of colours and path lengths are not
// factors. A bigger or more colourful puzzle is only harder if it really
// needs more steps, and then the steps already say so.
//
//   work  = STEP x steps + CONTRADICTION x contradictions + chain
//           + SEARCH x sqrt(search)
//   score = 10 x work
//
// The nonogram solver works like a person, easiest moves first, and adds up
// what they cost (finishing a full line is cheap, a long chain to a
// contradiction is not; COST in nonogramSolver.js). That sum is its work. The
// other solvers count:
//
//   steps           deductions that told something new:
//                   linelog   a path to find, plus log2 of the routes it could
//                             take in the empty grid (each doubling of the
//                             routes is one more thing to rule out)
//                   blocklog  a number that lost places, gained cells or got
//                             its block
//                   nonogram3d  a line whose clue settled cubes (a quarter if
//                             it is finished without thinking, like a 0)
//                   logical   a clue, or the table itself, ruling something out
//   contradictions  how often that got stuck, and something had to be assumed
//                   and seen to fail
//   chain           the steps followed inside those assumptions: a clash after
//                   two steps is easy to see, one after forty is not
//   search          places where the solver had to choose and try. As a square
//                   root, because the branches of a search repeat each other.
//
// The editors (their Web Workers) and the server (its worker threads) run the
// same code, so they get the same number.
//
// A mosaic is as hard as its hardest tile: every tile is a puzzle of its own,
// so more of them take longer but are not harder.
//
// The score has no upper limit (the creators' high score, stored for the
// SCORED_TYPES). Their difficulty 1-5 is the same score in five ranges
// (difficultyLevel): the server sets it on save, nobody picks it. Logicals
// keep the difficulty their author chose, as not all of them have formal rules.

import { solveNonogram } from './nonogramSolver.js';
import { solveLinelog } from './linelogSolver.js';
import { solveBlocklog } from './blocklogSolver.js';
import { solveNonogram3d } from './nonogram3dSolver.js';
import { cluesFor } from './nonogram3d.js';
import { tilesOf, sliceGrid, swapBackground, backgroundsOf } from './tiles.js';
import { lineClues, column, toNumberGrid } from './grid.js';

// Largest stored score: the column is a BIGINT, but numbers above this are
// past what anyone could tell apart anyway.
export const MAX_SCORE = 1e15;

/** Types with a stored score, and a difficulty 1-5 that follows from it. */
export const SCORED_TYPES = ['nonogram', 'linelog', 'blocklog', 'nonogram3d'];

// Using a clue or finding a route takes about twice as long as placing one
// block. A nonogram step is one overlap move (nonogramSolver.js); 2 puts its
// scores on the same ranges as the other types.
const STEP = { nonogram: 2, linelog: 2, blocklog: 1, nonogram3d: 2, logical: 2 };
const CONTRADICTION = 5;
const SEARCH = 30;

/** Scores at which difficulty 2, 3, 4 and 5 begin. */
export const LEVEL_BOUNDS = [350, 700, 1300, 3000];

/** Lowest and highest score of a difficulty 1-5 (5 has no upper end: null). */
export const levelRange = level => [level === 1 ? 0 : LEVEL_BOUNDS[level - 2], level === 5 ? null : LEVEL_BOUNDS[level - 1] - 1];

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
 * @param {{ work?: number }} result
 */
export function nonogramScore ({ work = 0 }) {
  return scoreFrom('nonogram', { steps: work });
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
 * Score of a 3D nonogram from its solver result.
 * @param {{ work: number, nodes?: number }} result
 */
export function nonogram3dScore ({ work, nodes = 0 }) {
  return scoreFrom('nonogram3d', { steps: work, search: nodes });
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

/** Blocklog score from its numbers, or null if not unique in time. */
export function scoreBlocklog (information, { maxMillis = 3000 } = {}) {
  const height = information.length;
  const width = height ? information[0].length : 0;
  const result = solveBlocklog({ width, height, information }, { maxMillis });
  return result.status === 'unique' ? blocklogScore(result) : null;
}

/**
 * The score of a stored puzzle (data as saved), or null when the type stores
 * none or the solver ran out of time. Mosaics: their hardest tile, within
 * `maxMillis` for all of them.
 * @param {string} type
 * @param {any} data
 */
export function puzzleScore (type, data, { maxMillis = 3000 } = {}) {
  if (!SCORED_TYPES.includes(type)) return null;
  if (type === 'nonogram3d') {
    const result = solveNonogram3d({ width: Number(data.width), height: Number(data.height), depth: Number(data.depth), clues: cluesFor(data) }, { maxMillis });
    return result.status === 'unique' ? nonogram3dScore(result) : null;
  }
  const solution = toNumberGrid(Array.isArray(data?.solution) ? data.solution : []);
  const height = Number(data?.height);
  const width = Number(data?.width);
  if (!solution.length || solution.length < height) return null;
  const picture = solution.slice(0, height).map(row => row.slice(0, width));
  const information = type !== 'nonogram'
    ? toNumberGrid(Array.isArray(data.information) ? data.information : []).slice(0, height).map(row => row.slice(0, width))
    : null;
  if (type === 'blocklog') return scoreBlocklog(/** @type {any} */ (information), { maxMillis });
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
