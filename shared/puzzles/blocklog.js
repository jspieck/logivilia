// Blocklog (Block-a-Pix style): the grid is cut into rectangles; each holds
// exactly one number, which is its area (cells), and takes that number's
// colour. Background numbers make background rectangles. Together the
// rectangles paint a picture.
// data: { width, height, numColor, colors, information, solution }
// Players get the numbers and the colour of each, not the rectangles.
// Puzzles must be unique by layout and solvable without guessing is the aim
// (generateBlocklog in blocklogSolver.js makes such numbers from a picture).

import { isGrid, isIntegerGrid, toNumberGrid, isPositiveInt } from './grid.js';
import { solveBlocklog, paintLayout, cluesOf } from './blocklogSolver.js';
import { readRects, wrongRects, nextRectHint } from './blocklogPlay.js';

const MAX_SIZE = 100;

// Time the uniqueness check may take when a puzzle is saved (request thread).
const SOLVABLE_CHECK_MILLIS = 3000;

// Colour of every numbered cell (stored encoding), 0 elsewhere.
function informationColors (data) {
  const solution = toNumberGrid(Array.isArray(data.solution) ? data.solution : []);
  return (data.information || []).map((row, y) =>
    row.map((cell, x) => (Number(cell) !== 0 && solution[y] ? solution[y][x] || 0 : 0))
  );
}

// The solution layout and the order logic places it (for hints). Cached:
// cheap to find, but asked on every "Tipp".
const LAYOUT_CACHE_SIZE = 30;
/** @type {Map<string, any>} */
const layouts = new Map();

function solutionLayout (data) {
  const cacheKey = JSON.stringify(data.information);
  if (layouts.has(cacheKey)) return layouts.get(cacheKey);
  const result = solveBlocklog(data, { maxMillis: 3000 });
  const value = result.layouts.length ? { layout: result.layouts[0], order: result.order, clues: result.clues } : null;
  layouts.set(cacheKey, value);
  const oldest = layouts.keys().next().value;
  if (layouts.size > LAYOUT_CACHE_SIZE && oldest !== undefined) layouts.delete(oldest);
  return value;
}

/** @type {import('../index').PuzzleTypePlugin<'blocklog'>} */
const blocklog = {
  type: 'blocklog',
  dataFields: ['width', 'height', 'numColor', 'colors', 'information', 'solution'],

  checkData (data) {
    const width = Number(data.width);
    const height = Number(data.height);
    if (!isPositiveInt(width, MAX_SIZE) || !isPositiveInt(height, MAX_SIZE)) {
      return 'width and height must be integers from 1 to ' + MAX_SIZE;
    }
    if (!Array.isArray(data.colors) || data.colors.length < 2 ||
        !data.colors.every(c => typeof c === 'string')) {
      return 'colors must be a list of at least two colour strings';
    }
    if (!isIntegerGrid(data.information, height, width, width * height)) {
      return 'information must be a height x width grid of numbers';
    }
    if (!isIntegerGrid(data.solution, height, width, data.colors.length - 1)) {
      return 'solution must be a height x width grid of colour indices';
    }
    const area = cluesOf(data.information).reduce((sum, c) => sum + c.n, 0);
    if (area !== width * height) {
      return 'the numbers must add up to width x height';
    }
    return null;
  },

  computeClues (data) {
    const { solution, ...rest } = data;
    return { ...rest, informationColors: informationColors(data) };
  },

  // Share of cells covered by the player's rectangles, 0-100.
  // `state` is the board's save: { w, h, rects: [{ x, y, w, h }] }.
  progressPercent (state) {
    const total = state ? Number(state.w) * Number(state.h) : 0;
    if (!Number.isInteger(total) || total <= 0 || !Array.isArray(state.rects)) return 0;
    const covered = new Set();
    for (const r of state.rects) {
      if (!r || ![r.x, r.y, r.w, r.h].every(Number.isInteger)) continue;
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) covered.add(`${x},${y}`);
    }
    return Math.min(100, Math.round((covered.size / total) * 100));
  },

  // The coloured grid must equal the stored solution.
  validate (data, answer) {
    const solution = toNumberGrid(Array.isArray(data.solution) ? data.solution : []);
    const height = solution.length;
    const width = height ? solution[0].length : 0;
    if (!isGrid(answer, height, width)) {
      return false;
    }
    const submitted = toNumberGrid(/** @type {unknown[][]} */ (answer));
    return solution.every((row, y) => row.every((cell, x) => cell === submitted[y][x]));
  },

  // Player help (POST /puzzles/:id/assist): kind 'check' -> { wrong: rect
  // indexes }; kind 'hint' -> nextRectHint (blocklogPlay.js), or
  // { kind: 'unavailable' } if no layout was found.
  // `state`: { rects: [{ x, y, w, h }] }. Null if it does not fit the puzzle.
  assist (data, kind, state) {
    const rects = readRects(state, Number(data.width), Number(data.height));
    if (!rects) return null;
    const solved = solutionLayout(data);
    if (!solved) return { kind: 'unavailable' };
    if (kind === 'check') return { kind: 'check', wrong: wrongRects(solved.layout, rects) };
    const colours = informationColors(data);
    return nextRectHint({
      layout: solved.layout,
      order: solved.order,
      colors: solved.clues.map(c => colours[c.y][c.x])
    }, rects);
  },

  // The numbers must lead to exactly one layout, which paints the stored picture.
  checkSolvable (data, maxMillis = SOLVABLE_CHECK_MILLIS) {
    const result = solveBlocklog(data, { maxMillis });
    if (result.status === 'too-complex') return { code: 'PUZZLE_TOO_COMPLEX' };
    if (result.status === 'none') return { code: 'PUZZLE_INVALID' };
    const solution = toNumberGrid(data.solution);
    const colours = informationColors(data);
    const width = Number(data.width);
    const height = Number(data.height);
    const painted = paintLayout(width, height, result.clues, result.layouts[0], colours);
    if (result.status === 'ambiguous') {
      const other = paintLayout(width, height, result.clues, result.layouts[1], colours);
      const cells = painted.reduce((sum, row, y) => sum + row.filter((cell, x) => cell !== other[y][x]).length, 0);
      return { code: 'PUZZLE_NOT_UNIQUE', params: { cells } };
    }
    if (painted.some((row, y) => row.some((cell, x) => cell !== solution[y][x]))) {
      return { code: 'PUZZLE_INVALID' };
    }
    return null;
  }
};

export default blocklog;
