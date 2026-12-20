// Nonogram (picture logic, multi-colour).
// data: { width, height, numColor, colors, solution, tiles?, tileBackgrounds? }
// Players get row and column clues; any grid that satisfies every clue is
// accepted, not only the stored solution.
// Mosaic (data.tiles, see tiles.js): the picture is cut into tiles, each a
// nonogram of its own; players get `tileClues` (one { rowClues, columnClues }
// per tile) instead of clues for the whole picture. With `tileBackgrounds`
// (tiles.js) a tile has its own background colour: its clues and answer use
// the tile's encoding, and its entry in tileClues adds `background` (the
// stored value) and `colors` (the tile's palette).

import { isGrid, isIntegerGrid, toNumberGrid, lineClues, sameClues, column, isPositiveInt } from './grid.js';
import { solveNonogram } from './nonogramSolver.js';
import { checkTiles, tilesOf, sliceGrid, checkEachTile, mosaicProgress, backgroundsOf, swapBackground, tileColors, checkTileBackgrounds } from './tiles.js';

const MAX_SIZE = 100;

// Time the uniqueness check may take when a puzzle is saved. It runs on the
// request thread; realistic 50x50 puzzles need well under a second.
const SOLVABLE_CHECK_MILLIS = 3000;

// The solution as the player sees it: only the declared height x width area
// counts (some older puzzles store extra rows), and colour values outside the
// palette count as empty. Returns null if the solution is smaller than declared.
export function normalizedSolution (data) {
  const raw = toNumberGrid(Array.isArray(data.solution) ? data.solution : []);
  const height = Number(data.height) || raw.length;
  const width = Number(data.width) || (raw.length ? raw[0].length : 0);
  const paletteSize = Array.isArray(data.colors) ? data.colors.length : Infinity;
  const solution = raw.slice(0, height).map(row =>
    row.slice(0, width).map(cell => (cell >= paletteSize ? 0 : cell))
  );
  if (solution.length !== height || solution.some(row => row.length !== width)) {
    return null;
  }
  return solution;
}

/**
 * True when `grid` matches every row and column clue. Used by the server
 * (with clues computed from the solution) and by the solve page (with the
 * clues it received), so both decide "solved" the same way.
 * @param {{ rowClues: import('../index').ClueBlock[][], columnClues: import('../index').ClueBlock[][] }} clues
 * @param {unknown} grid
 */
export function matchesClues ({ rowClues, columnClues }, grid) {
  const height = rowClues.length;
  const width = columnClues.length;
  if (!isGrid(grid, height, width)) {
    return false;
  }
  const submitted = toNumberGrid(/** @type {unknown[][]} */ (grid));
  return rowClues.every((clues, y) => sameClues(lineClues(submitted[y]), clues)) &&
    columnClues.every((clues, x) => sameClues(lineClues(column(submitted, x)), clues));
}

/** @param {number[]} line @param {import('../index').ClueBlock[]} clues */
export function lineMatches (line, clues) {
  return sameClues(lineClues(line), clues);
}

/** Row and column clues of a grid. */
function gridClues (grid) {
  const width = grid.length ? grid[0].length : 0;
  return {
    rowClues: grid.map(lineClues),
    columnClues: Array.from({ length: width }, (_, x) => lineClues(column(grid, x)))
  };
}

function clues (data) {
  const solution = normalizedSolution(data);
  if (!solution) {
    return { rowClues: [], columnClues: [] };
  }
  return gridClues(solution);
}

// Mosaic: the clues of every tile, in tile order. Null for an ordinary puzzle.
function tileClues (data) {
  const tiles = tilesOf(data);
  const solution = normalizedSolution(data);
  if (!tiles || !solution) return null;
  const backgrounds = backgroundsOf(data, tiles.length);
  return tiles.map(tile => {
    const b = backgrounds[tile.index];
    const clues = gridClues(swapBackground(sliceGrid(solution, tile), b));
    return b ? { ...clues, background: b, colors: tileColors(data.colors, b) } : clues;
  });
}

/** True when every tile of `grid` matches that tile's clues. */
function matchesTiles (data, grid) {
  const tiles = tilesOf(data);
  const all = tileClues(data);
  if (!tiles || !all || !isGrid(grid, Number(data.height), Number(data.width))) return false;
  const submitted = toNumberGrid(/** @type {unknown[][]} */ (grid));
  const backgrounds = backgroundsOf(data, tiles.length);
  return tiles.every(tile => matchesClues(all[tile.index], swapBackground(sliceGrid(submitted, tile), backgrounds[tile.index])));
}

/** @returns {import('../index').ApiError | null} */
function solvableProblem (puzzleClues, maxMillis) {
  const result = solveNonogram(puzzleClues, { limit: 2, maxMillis });
  if (!result.complete) {
    return { code: 'PUZZLE_TOO_COMPLEX' };
  }
  if (result.solutions.length > 1) {
    const [a, b] = result.solutions;
    const cells = a.reduce((sum, row, y) => sum + row.filter((cell, x) => cell !== b[y][x]).length, 0);
    return { code: 'PUZZLE_NOT_UNIQUE', params: { cells } };
  }
  return null;
}

/** @type {import('../index').PuzzleTypePlugin<'nonogram'>} */
const nonogram = {
  type: 'nonogram',
  dataFields: ['width', 'height', 'numColor', 'colors', 'solution', 'tiles', 'tileBackgrounds'],

  checkData (data) {
    if (!isPositiveInt(data.width, MAX_SIZE) || !isPositiveInt(data.height, MAX_SIZE)) {
      return 'width and height must be integers from 1 to ' + MAX_SIZE;
    }
    if (!Array.isArray(data.colors) || data.colors.length < 2 ||
        !data.colors.every(c => typeof c === 'string')) {
      return 'colors must be a list of at least two colour strings';
    }
    const height = Number(data.height);
    const width = Number(data.width);
    const solution = Array.isArray(data.solution)
      ? data.solution.slice(0, height).map(row => (Array.isArray(row) ? row.slice(0, width) : row))
      : null;
    if (!solution || !isIntegerGrid(solution, height, width, data.colors.length - 1)) {
      return 'solution must be a height x width grid of colour indices';
    }
    if (!solution.some(row => row.some(cell => cell !== 0))) {
      return 'solution must have at least one filled cell';
    }
    return checkTiles(data) || checkTileBackgrounds(data);
  },

  computeClues (data) {
    const { solution, ...rest } = data;
    const tiles = tileClues(data);
    if (tiles) {
      return { ...rest, rowClues: [], columnClues: [], tileClues: tiles };
    }
    return { ...rest, ...clues(data) };
  },

  // Share of cells the player has decided (filled or marked empty), 0-100.
  // `state` is the board's save: { w, h, cells } with -1 for undecided.
  progressPercent (state) {
    if (state && state.mosaic) return mosaicProgress(state, tile => nonogram.progressPercent(tile));
    const cells = state && Array.isArray(state.cells) ? state.cells : [];
    if (!cells.length) return 0;
    const decided = cells.filter(c => Number.isInteger(c) && c !== -1).length;
    return Math.round((decided / cells.length) * 100);
  },

  validate (data, answer) {
    if (!normalizedSolution(data)) {
      return false;
    }
    if (tilesOf(data)) {
      return matchesTiles(data, answer);
    }
    return matchesClues(clues(data), answer);
  },

  // Mosaic: every tile must be unique on its own (the time is shared).
  checkSolvable (data) {
    const solution = normalizedSolution(data);
    if (!solution) {
      return { code: 'PUZZLE_INVALID' };
    }
    const tiles = tilesOf(data);
    if (tiles) {
      const all = /** @type {ReturnType<typeof gridClues>[]} */ (tileClues(data));
      return checkEachTile(tiles, (tile, maxMillis) => solvableProblem(all[tile.index], maxMillis));
    }
    return solvableProblem(clues(data), SOLVABLE_CHECK_MILLIS);
  },

  solve (puzzleClues, options) {
    return solveNonogram(puzzleClues, options);
  }
};

export default nonogram;
