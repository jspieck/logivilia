// 3D nonogram: a box of cubes hides a model. A number on a cube's face says
// how many cubes of the line going into that face stay; a circle around it
// means they stand in two groups, a square in three or more. The player
// removes the cubes that do not belong; the finished model takes its colours.
//
// data: { width, height, depth, numColor, colors, solution, shown? }
//   solution[z][y][x]  0 = no cube, k = cube in colours[k - 1]; y runs down,
//                      z runs away from the viewer
//   colors             fill colours, then a background colour (as in the
//                      other types; not used here)
//   shown              which lines have a clue (1/0), by axis as in
//                      nonogram3dSolver.js linesOf; missing = all of them
// Players get the clues and `paint`: a colour for every cube of the box, also
// the ones to remove (that of the nearest model cube), so the board can
// colour the finished model without being told its shape.

import { isIntegerGrid, isPositiveInt } from './grid.js';
import { solveNonogram3d, linesOf, clueOf, MAX_SIDE } from './nonogram3dSolver.js';
import { readCells, wrongCells, nextHint } from './nonogram3dPlay.js';

const MIN_SIDE = 2;
const MAX_COLORS = 12;

const sizeOf = data => ({ width: Number(data.width), height: Number(data.height), depth: Number(data.depth) });

/** Rows and columns of the clue grids, by axis. */
const clueShape = ({ width, height, depth }) => ({ x: [depth, height], y: [depth, width], z: [height, width] });

/** The solution as one list, in the solver's cube order. */
export const flatSolution = solution => solution.flat(2).map(Number);

/**
 * The clues of a model, null where `shown` hides one.
 * @returns {import('./nonogram3dSolver.js').Clues3d}
 */
export function cluesFor (data) {
  const size = sizeOf(data);
  const cells = flatSolution(data.solution);
  const shape = clueShape(size);
  const blank = ([rows, columns]) => Array.from({ length: rows }, () => Array(columns).fill(null));
  const clues = { x: blank(shape.x), y: blank(shape.y), z: blank(shape.z) };
  for (const { axis, a, b, cells: line } of linesOf(size.width, size.height, size.depth)) {
    if (data.shown && !Number(data.shown[axis][a][b])) continue;
    clues[axis][a][b] = clueOf(line.map(c => cells[c] > 0));
  }
  return clues;
}

/** Colour (1..n) for every cube of the box: its own, or the nearest model cube's. */
function paintBox (data) {
  const { width, height, depth } = sizeOf(data);
  const paint = flatSolution(data.solution);
  const queue = paint.flatMap((v, i) => (v ? [i] : []));
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k];
    const x = i % width;
    const y = Math.floor(i / width) % height;
    const z = Math.floor(i / (width * height));
    const near = [];
    if (x > 0) near.push(i - 1);
    if (x < width - 1) near.push(i + 1);
    if (y > 0) near.push(i - width);
    if (y < height - 1) near.push(i + width);
    if (z > 0) near.push(i - width * height);
    if (z < depth - 1) near.push(i + width * height);
    for (const n of near) if (!paint[n]) { paint[n] = paint[i]; queue.push(n); }
  }
  return paint;
}

/** @type {import('../index').PuzzleTypePlugin<'nonogram3d'>} */
const nonogram3d = {
  type: 'nonogram3d',
  dataFields: ['width', 'height', 'depth', 'numColor', 'colors', 'solution', 'shown'],

  checkData (data) {
    const size = sizeOf(data);
    const { width, height, depth } = size;
    if (![width, height, depth].every(n => isPositiveInt(n, MAX_SIDE) && n >= MIN_SIDE)) {
      return `width, height and depth must be integers from ${MIN_SIDE} to ${MAX_SIDE}`;
    }
    if (!Array.isArray(data.colors) || data.colors.length < 2 || data.colors.length > MAX_COLORS + 1 ||
        !data.colors.every(c => typeof c === 'string')) {
      return `colors must be a list of 2 to ${MAX_COLORS + 1} colour strings`;
    }
    const maxValue = data.colors.length - 1;
    const { solution } = data;
    if (!Array.isArray(solution) || solution.length !== depth ||
        !solution.every(layer => isIntegerGrid(layer, height, width, maxValue))) {
      return 'solution must be a depth x height x width box of colour indices';
    }
    if (!flatSolution(solution).some(v => v > 0)) {
      return 'the model needs at least one cube';
    }
    if (data.shown !== undefined && data.shown !== null) {
      const shown = /** @type {any} */ (data.shown);
      const shape = clueShape(size);
      if (typeof shown !== 'object' ||
          !['x', 'y', 'z'].every(axis => isIntegerGrid(shown[axis], shape[axis][0], shape[axis][1], 1))) {
        return 'shown must have a 0/1 grid for each of x, y and z';
      }
    }
    return null;
  },

  computeClues (data) {
    const { solution, shown, ...rest } = data;
    return { ...rest, clues: cluesFor(data), paint: paintBox(data) };
  },

  // Share of the box settled (marked or removed), 0-100.
  // `state` is the board's save: { w, h, d, cells }.
  progressPercent (state) {
    const total = state ? Number(state.w) * Number(state.h) * Number(state.d) : 0;
    const cells = Number.isInteger(total) && total > 0 ? readCells(state, total) : null;
    return cells ? Math.round((cells.filter(v => v !== 0).length / total) * 100) : 0;
  },

  // `answer`: one entry per cube, 1 = stays, 0 = removed.
  validate (data, answer) {
    const solution = flatSolution(data.solution);
    return Array.isArray(answer) && answer.length === solution.length &&
      solution.every((v, i) => (v > 0 ? 1 : 0) === answer[i]);
  },

  // Player help (POST /puzzles/:id/assist), see nonogram3dPlay.js.
  // `state`: { cells }. Null if it does not fit the puzzle.
  assist (data, kind, state) {
    const solution = flatSolution(data.solution);
    const cells = readCells(state, solution.length);
    if (!cells) return null;
    if (kind === 'check') return { kind: 'check', wrong: wrongCells(solution, cells) };
    return nextHint({ ...sizeOf(data), clues: cluesFor(data) }, solution, cells);
  },

  // The shown clues must lead to exactly one model (then it is the stored one).
  checkSolvable (data, maxMillis = 3000) {
    const { status } = solveNonogram3d({ ...sizeOf(data), clues: cluesFor(data) }, { maxMillis });
    if (status === 'too-complex') return { code: 'PUZZLE_TOO_COMPLEX' };
    if (status === 'none') return { code: 'PUZZLE_INVALID' };
    if (status === 'ambiguous') return { code: 'PUZZLE_NOT_UNIQUE' };
    return null;
  }
};

export default nonogram3d;
