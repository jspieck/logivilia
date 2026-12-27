// Editing 3D nonograms (nonogram3d.js): choosing which clues to show, finding
// what keeps a model from being solvable by logic, and the drawing helpers of
// the editor. A model here is `solution[z][y][x]` in the stored encoding
// (0 = no cube, k = colour k). No Vue, no I/O; nothing changes its input.

import { solveByLines, linesOf, MAX_SIDE } from './nonogram3dSolver.js';
import { randomFrom } from './blocklogSolver.js';
import { cluesFor } from './nonogram3d.js';
import { nonogram3dScore } from './difficultyScore.js';

export { MAX_SIDE };
export const MIN_SIDE = 2;
export const MAX_FILLS = 12;
/** Share of the lines that show a clue: slider range and default. */
export const MIN_KEEP = 0.3;
export const DEFAULT_KEEP = 0.6;

/** @typedef {number[][][]} Model */

const range = n => Array.from({ length: n }, (_, i) => i);

export const blankModel = (width, height, depth) =>
  range(depth).map(() => range(height).map(() => Array(width).fill(0)));

/** { width, height, depth } of a model. */
export const sizeOfModel = model => ({ width: model[0][0].length, height: model[0].length, depth: model.length });

/** A model of the given size, each cube from `at(x, y, z)`. */
const build = ({ width, height, depth }, at) =>
  range(depth).map(z => range(height).map(y => range(width).map(x => at(x, y, z))));

const cubeAt = (model, x, y, z) => model[z]?.[y]?.[x] ?? 0;

export const isEmptyModel = model => !model.flat(2).some(Boolean);

// ---------------------------------------------------------------------------
// Layers: one slice of the box as a flat grid to draw on.
// Axis 2 (front): seen from the front. Axis 1 (top): seen from above, the
// front at the bottom. Axis 0 (side): seen from the right, the front on the
// left.
// ---------------------------------------------------------------------------

/** Cube { x, y, z } behind a cell of layer `index`. */
export function cubeOfCell ({ depth }, axis, index, cell) {
  if (axis === 2) return { x: cell.x, y: cell.y, z: index };
  if (axis === 1) return { x: cell.x, y: index, z: depth - 1 - cell.y };
  return { x: index, y: cell.y, z: cell.x };
}

/** Columns and rows of a layer's grid. */
export function layerShape ({ width, height, depth }, axis) {
  if (axis === 2) return { columns: width, rows: height };
  return axis === 1 ? { columns: width, rows: depth } : { columns: depth, rows: height };
}

/** @returns {number[][]} */
export function layerOf (model, axis, index) {
  const size = sizeOfModel(model);
  const { columns, rows } = layerShape(size, axis);
  return range(rows).map(y => range(columns).map(x => {
    const cube = cubeOfCell(size, axis, index, { x, y });
    return cubeAt(model, cube.x, cube.y, cube.z);
  }));
}

/** The model with cubes set: [{ x, y, z }] to `value`; cubes outside are skipped. */
export function setCubes (model, cubes, value) {
  const next = model.map(layer => layer.map(row => [...row]));
  for (const { x, y, z } of cubes) if (next[z]?.[y]?.[x] !== undefined) next[z][y][x] = value;
  return next;
}

export function withLayer (model, axis, index, grid) {
  const size = sizeOfModel(model);
  const next = model.map(layer => layer.map(row => [...row]));
  grid.forEach((row, y) => row.forEach((value, x) => {
    const cube = cubeOfCell(size, axis, index, { x, y });
    next[cube.z][cube.y][cube.x] = value;
  }));
  return next;
}

/** The cubes plus their mirror images left and right. */
export function mirrorCubes (cubes, width) {
  return cubes.flatMap(c => [c, { ...c, x: width - 1 - c.x }]);
}

// ---------------------------------------------------------------------------
// The whole model
// ---------------------------------------------------------------------------

/** Moves the model; what leaves the box is gone. */
export const shiftModel = (model, dx, dy, dz) =>
  build(sizeOfModel(model), (x, y, z) => cubeAt(model, x - dx, y - dy, z - dz));

/** A quarter turn around the upright axis (width and depth swap). */
export function turnModel (model) {
  const { width, height, depth } = sizeOfModel(model);
  return build({ width: depth, height, depth: width }, (x, y, z) => cubeAt(model, z, y, depth - 1 - x));
}

export function flipModel (model) {
  const { width } = sizeOfModel(model);
  return build(sizeOfModel(model), (x, y, z) => cubeAt(model, width - 1 - x, y, z));
}

/** First and last used place along x, y and z: [[from, to], ...], or null for an empty model. */
function usedSpace (model) {
  const cubes = [];
  model.forEach((layer, z) => layer.forEach((row, y) => row.forEach((v, x) => { if (v) cubes.push([x, y, z]); })));
  if (!cubes.length) return null;
  return [0, 1, 2].map(axis => {
    const places = cubes.map(c => c[axis]);
    return [Math.min(...places), Math.max(...places)];
  });
}

/**
 * Another box size. Width and depth change around the middle, height at the
 * top (things stand on the ground), but only empty room is cut away as long
 * as the model still fits.
 */
export function resizeModel (model, size) {
  const old = sizeOfModel(model);
  const used = usedSpace(model);
  const offset = (axis, wanted, side) => {
    if (!used) return wanted;
    const [from, to] = used[axis];
    return to - from >= side ? wanted : Math.min(side - 1 - to, Math.max(-from, wanted));
  };
  const dx = offset(0, Math.floor((size.width - old.width) / 2), size.width);
  const dy = offset(1, size.height - old.height, size.height);
  const dz = offset(2, Math.floor((size.depth - old.depth) / 2), size.depth);
  return build(size, (x, y, z) => cubeAt(model, x - dx, y - dy, z - dz));
}

/**
 * Room for one more cube beyond the box: moves the model over if the far side
 * is empty, else makes the box longer. `side` is 1 (after the last place of
 * `axis`) or -1 (before the first). { model, moved: how far the cubes moved
 * along the axis }, or null if the box is full.
 */
export function makeRoom (model, axis, side) {
  const size = sizeOfModel(model);
  const key = ['width', 'height', 'depth'][axis];
  const [from, to] = usedSpace(model)?.[axis] || [0, 0];
  const move = by => shiftModel(model, ...[0, 1, 2].map(i => (i === axis ? by : 0)));
  if (side < 0 && to < size[key] - 1) return { model: move(1), moved: 1 };
  if (side > 0 && from > 0) return { model: move(-1), moved: -1 };
  if (size[key] >= MAX_SIDE) return null;
  const moved = side < 0 ? 1 : 0;
  const by = [0, 1, 2].map(i => (i === axis ? moved : 0));
  return { model: build({ ...size, [key]: size[key] + 1 }, (x, y, z) => cubeAt(model, x - by[0], y - by[1], z - by[2])), moved };
}

/** The box cut down to the model (not below MIN_SIDE). */
export function trimModel (model) {
  const used = usedSpace(model);
  if (!used) return model;
  const { width, height, depth } = sizeOfModel(model);
  const [from, length] = [[], []];
  [width, height, depth].forEach((side, axis) => {
    const [low, high] = used[axis];
    length[axis] = Math.max(MIN_SIDE, high - low + 1);
    from[axis] = Math.min(low, side - length[axis]);
  });
  return build({ width: length[0], height: length[1], depth: length[2] },
    (x, y, z) => cubeAt(model, x + from[0], y + from[1], z + from[2]));
}

/** Drops colour `value`: its cubes go, higher colours move down. */
export const removeModelColour = (model, value) =>
  model.map(layer => layer.map(row => row.map(v => (v === value ? 0 : v > value ? v - 1 : v))));

// ---------------------------------------------------------------------------
// Clues
// ---------------------------------------------------------------------------

const puzzleOf = (model, shown = null) => {
  const size = sizeOfModel(model);
  return { ...size, clues: cluesFor({ ...size, solution: model, shown }) };
};

const shownOf = clues => Object.fromEntries(['x', 'y', 'z'].map(axis => [axis, clues[axis].map(row => row.map(c => (c ? 1 : 0)))]));

/** @returns {{ lines: number, clues: number }} */
export function countShown (shown) {
  const flat = [shown.x, shown.y, shown.z].flat(2);
  return { lines: flat.length, clues: flat.filter(Boolean).length };
}

/**
 * Rates given clues. { status: 'ready', shown, score } or
 * { status: 'stuck', cells } with the cubes logic cannot settle.
 */
export function rateClues (model, shown) {
  const result = solveByLines(puzzleOf(model, shown));
  if (!result) return { status: 'stuck', cells: [] };
  if (result.open.length) return { status: 'stuck', cells: result.open };
  return { status: 'ready', shown, score: nonogram3dScore(result) };
}

/**
 * Chooses the clues to show: starts with all of them and takes clues away in
 * random order while line logic still solves the puzzle, down to the share
 * `keep`. Result as rateClues; 'stuck' if not even all clues are enough.
 * After `maxMillis` it keeps the clues it has.
 * @param {Model} model
 */
export function chooseClues (model, { seed = 1, keep = DEFAULT_KEEP, maxMillis = 5000 } = {}) {
  const puzzle = puzzleOf(model);
  const { clues } = puzzle;
  const full = solveByLines(puzzle);
  if (!full || full.open.length) return { status: 'stuck', cells: full ? full.open : [] };
  const deadline = Date.now() + maxMillis;
  const random = randomFrom(seed);
  const order = linesOf(puzzle.width, puzzle.height, puzzle.depth)
    .map(line => ({ line, r: random() })).sort((a, b) => a.r - b.r);
  let left = order.length;
  for (const { line: { axis, a, b } } of order) {
    if (left <= order.length * keep || Date.now() > deadline) break;
    const clue = clues[axis][a][b];
    clues[axis][a][b] = null;
    if (solveByLines(puzzle)?.open.length === 0) left -= 1;
    else clues[axis][a][b] = clue;
  }
  return rateClues(model, shownOf(clues));
}

/**
 * Single cubes to add or remove so that logic solves the model, those that
 * settle it first: [{ x, y, z, value }] (value 0 = remove). `cells` are the
 * open cubes of a 'stuck' result.
 */
export function suggestFixes (model, cells, { limit = 5, maxMillis = 5000 } = {}) {
  const { width, height, depth } = sizeOfModel(model);
  const deadline = Date.now() + maxMillis;
  const fixes = [];
  for (const i of cells) {
    if (fixes.length >= limit || Date.now() > deadline) break;
    const x = i % width;
    const y = Math.floor(i / width) % height;
    const z = Math.floor(i / (width * height));
    let value = 0;
    if (!cubeAt(model, x, y, z)) {
      // A new cube takes a neighbour's colour; one in mid-air is no help.
      value = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
        .map(([dx, dy, dz]) => (z + dz < depth ? cubeAt(model, x + dx, y + dy, z + dz) : 0)).find(Boolean) || 0;
      if (!value) continue;
    }
    const next = setCubes(model, [{ x, y, z }], value);
    if (!isEmptyModel(next) && solveByLines(puzzleOf(next))?.open.length === 0) fixes.push({ x, y, z, value });
  }
  return fixes;
}
