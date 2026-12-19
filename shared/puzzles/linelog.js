// Linelog (number paths): numbered cells are joined by paths whose length
// equals the number; a path's colour is the colour of its two endpoints.
// data: { width, height, numColor, colors, information, solution }
// Players get the numbers and the colour of each numbered cell, not the paths.
// Mosaic (data.tiles, see tiles.js): the picture is cut into tiles; no path
// crosses a tile border, so every tile is a linelog of its own (the numbers
// stay one grid, the board cuts out its tile).

import { isGrid, isIntegerGrid, toNumberGrid, isPositiveInt } from './grid.js';
import { solveLinelog } from './linelogSolver.js';
import { readPaths, wrongPaths, nextPathHint } from './linelogPlay.js';
import { checkTiles, tilesOf, sliceGrid, checkEachTile, mosaicProgress } from './tiles.js';

/**
 * The data of one tile of a mosaic as an ordinary linelog, or null if the
 * puzzle has no such tile.
 */
export function tileData (data, index) {
  const tiles = tilesOf(data);
  const tile = tiles && Number.isInteger(index) ? tiles[index] : null;
  if (!tile) return null;
  const { tiles: _tiles, ...rest } = data;
  return {
    ...rest,
    width: tile.width,
    height: tile.height,
    information: sliceGrid(data.information || [], tile),
    solution: sliceGrid(data.solution || [], tile)
  };
}

const MAX_SIZE = 100;

// Time the uniqueness check may take when a puzzle is saved (request thread).
const SOLVABLE_CHECK_MILLIS = 3000;

// Hints need one path layout of the solution. Finding it takes up to a few
// seconds on big puzzles, so the last layouts are kept (per process; the
// server runs this in its worker threads, which live as long as it does).
const LAYOUT_MILLIS = 4000;
const LAYOUT_CACHE_SIZE = 30;
/** @type {Map<string, number[][][] | null>} */
const layouts = new Map();

function layoutOf (data, solution) {
  const key = JSON.stringify([data.information, solution]);
  const cached = layouts.get(key);
  if (cached !== undefined) {
    layouts.delete(key);
    layouts.set(key, cached);
    return cached;
  }
  const result = solveLinelog(linelog.computeClues(data), { target: solution, layoutOnly: true, maxMillis: LAYOUT_MILLIS });
  const layout = result.status === 'unique' && result.paths ? result.paths : null;
  layouts.set(key, layout);
  const oldest = layouts.keys().next().value;
  if (layouts.size > LAYOUT_CACHE_SIZE && oldest !== undefined) layouts.delete(oldest);
  return layout;
}

// Colour of every numbered cell (stored encoding), 0 elsewhere.
function informationColors (data) {
  const solution = toNumberGrid(Array.isArray(data.solution) ? data.solution : []);
  return (data.information || []).map((row, y) =>
    row.map((cell, x) => (Number(cell) !== 0 && solution[y] ? solution[y][x] || 0 : 0))
  );
}

/** @type {import('../index').PuzzleTypePlugin<'linelog'>} */
const linelog = {
  type: 'linelog',
  dataFields: ['width', 'height', 'numColor', 'colors', 'information', 'solution', 'tiles'],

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
    return checkTiles(data);
  },

  computeClues (data) {
    const { solution, ...rest } = data;
    return { ...rest, informationColors: informationColors(data) };
  },

  // Share of cells covered by the player's paths, 0-100.
  // `state` is the board's save: { w, h, paths: [{ cells: [[x, y], ...] }] }.
  progressPercent (state) {
    if (state && state.mosaic) return mosaicProgress(state, tile => linelog.progressPercent(tile));
    const total = state ? Number(state.w) * Number(state.h) : 0;
    if (!Number.isInteger(total) || total <= 0 || !Array.isArray(state.paths)) return 0;
    const covered = new Set();
    for (const path of state.paths) {
      for (const cell of (path && Array.isArray(path.cells) ? path.cells : [])) {
        if (Array.isArray(cell)) covered.add(`${cell[0]},${cell[1]}`);
      }
    }
    return Math.min(100, Math.round((covered.size / total) * 100));
  },

  // The coloured grid must equal the stored solution. A puzzle with a second
  // valid path layout would reject it; the solver (audit B6) should rule
  // such puzzles out when they are created.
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

  // Player help (POST /puzzles/:id/assist): kind 'check' -> { wrong: path
  // indexes }; kind 'hint' -> nextPathHint (linelogPlay.js), or
  // { kind: 'unavailable' } if no layout was found in time.
  // `state`: { paths: [{ color (stored encoding), cells }] }. Null if the
  // state does not fit the puzzle. Mosaic: `state.tile` is the tile's index
  // and the paths are in the tile's own coordinates.
  assist (data, kind, state) {
    if (tilesOf(data)) {
      const tile = tileData(data, state && typeof state === 'object' ? /** @type {any} */ (state).tile : undefined);
      return tile ? /** @type {any} */ (linelog).assist(tile, kind, state) : null;
    }
    const width = Number(data.width);
    const height = Number(data.height);
    const paths = readPaths(state, width, height);
    if (!paths) return null;
    const solution = toNumberGrid(Array.isArray(data.solution) ? data.solution : []);
    if (kind === 'check') return { kind: 'check', wrong: wrongPaths(solution, paths) };
    const wrong = wrongPaths(solution, paths);
    if (wrong.length) return { kind: 'error', paths: wrong };
    const layout = layoutOf(data, solution);
    if (!layout) return { kind: 'unavailable' };
    return nextPathHint({ information: data.information, solution, layout }, paths);
  },

  // The numbers must lead to exactly one picture, the stored one. Mosaic:
  // in every tile on its own (a path across a border makes a tile invalid).
  checkSolvable (data, maxMillis = SOLVABLE_CHECK_MILLIS) {
    const tiles = tilesOf(data);
    if (tiles) {
      return checkEachTile(tiles, (tile, millis) => /** @type {any} */ (linelog).checkSolvable(tileData(data, tile.index), millis));
    }
    const solution = toNumberGrid(data.solution);
    const clues = linelog.computeClues(data);
    // First: can the numbers draw the stored picture at all?
    const layout = solveLinelog(clues, { target: solution, layoutOnly: true, maxMillis });
    if (layout.status === 'none') {
      return { code: 'PUZZLE_INVALID' };
    }
    const result = solveLinelog(clues, { target: solution, maxMillis });
    if (result.status === 'too-complex') {
      return { code: 'PUZZLE_TOO_COMPLEX' };
    }
    if (result.status === 'none') {
      return { code: 'PUZZLE_INVALID' };
    }
    if (result.status === 'ambiguous') {
      const other = /** @type {number[][]} */ (result.other);
      const cells = solution.reduce((sum, row, y) => sum + row.filter((cell, x) => cell !== other[y][x]).length, 0);
      return { code: 'PUZZLE_NOT_UNIQUE', params: { cells } };
    }
    return null;
  }
};

export default linelog;
