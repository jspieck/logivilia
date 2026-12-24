// "Eindeutig machen" and "Schwerer machen" in the editors (no Vue). Slow on
// purpose: they run in a Web Worker (engine/hardenWorker.js) and report every
// better version through `onStep`, so stopping early keeps the best so far.
//
// Nonograms get harder by moving cells along the edges of the picture's
// areas. Linelogs and blocklogs keep the picture: other numbers for it are
// tried, and the hardest set wins. What counts is always the score of
// difficultyScore.js, and exactly one solution must be left.

import { cluesOf, analyze as analyzeNonogram } from './nonogramEditor.js';
import { solveNonogram } from './nonogramSolver.js';
import { analyze as analyzeLinelog, analyzeTiles, generate, generateTiles } from './linelogEditor.js';
import { generateNumbers } from './blocklogEditor.js';
import { solveBlocklog, randomFrom } from './blocklogSolver.js';
import { blocklogScore } from './difficultyScore.js';
import { tileLayout, sliceGrid, swapBackground } from './tiles.js';

// Largest numbers to try, in turn. Smaller blocks take more steps and score
// higher; 2 is left out, as a picture full of dominoes is long, not hard.
const BLOCK_AREAS = [4, 3, 6, 8];
// For paths no length wins everywhere.
const PATH_LENGTHS = [12, 4, 20, 8];

const copy = grid => grid.map(row => [...row]);
const isEmpty = grid => !grid.some(row => row.some(Boolean));

/** Number of cells that differ. */
export const changedCells = (a, b) =>
  a.reduce((sum, row, y) => sum + row.filter((value, x) => value !== b[y][x]).length, 0);

/** The parts a picture is solved in: its tiles, or the whole of it. */
function partsOf (grid, tiles, backgrounds) {
  const width = grid.length ? grid[0].length : 0;
  const whole = { index: 0, x: 0, y: 0, width, height: grid.length };
  return (tiles ? tileLayout(width, grid.length, tiles) : [whole])
    .map(tile => ({ ...tile, background: Number(backgrounds?.[tile.index]) || 0 }));
}
const readPart = (grid, part) => swapBackground(sliceGrid(grid, part), part.background);
function writePart (grid, part, cells) {
  swapBackground(cells, part.background).forEach((row, y) => row.forEach((value, x) => { grid[part.y + y][part.x + x] = value; }));
}

/** One nonogram: disputed cells take the other solution's value until one solution is left. */
function uniquePart (cells, deadline, onStep) {
  const grid = copy(cells);
  const random = randomFrom(1);
  while (Date.now() < deadline) {
    const result = solveNonogram(cluesOf(grid), { limit: 2, maxMillis: Math.max(50, Math.min(3000, deadline - Date.now())) });
    if (result.solutions.length < 2) return result.complete && result.solutions.length === 1 ? grid : null;
    const key = JSON.stringify(grid);
    const other = result.solutions.find(s => JSON.stringify(s) !== key) || result.solutions[1];
    const disputed = [];
    grid.forEach((row, y) => row.forEach((value, x) => { if (other[y][x] !== value) disputed.push([x, y]); }));
    const [x, y] = disputed[Math.floor(random() * disputed.length)];
    grid[y][x] = other[y][x];
    onStep(grid);
  }
  return null;
}

/**
 * Changes as few cells as it finds until a nonogram has one solution.
 * @param {number[][]} grid
 * @param {{ tiles?: { width: number, height: number } | null, backgrounds?: number[] | null, maxMillis?: number,
 *   onStep?: (step: { grid: number[][] }) => void }} [options]
 * @returns {{ grid: number[][], changed: number } | null} null: not managed in time
 */
export function makeUnique (grid, { tiles = null, backgrounds = null, maxMillis = 20000, onStep = () => {} } = {}) {
  const result = copy(grid);
  const deadline = Date.now() + maxMillis;
  for (const part of partsOf(grid, tiles, backgrounds)) {
    const cells = readPart(result, part);
    if (isEmpty(cells)) continue;
    const unique = uniquePart(cells, deadline, () => {});
    if (!unique) return null;
    writePart(result, part, unique);
    onStep({ grid: copy(result) });
  }
  return { grid: result, changed: changedCells(result, grid) };
}

/** One nonogram, harder; `onBetter` gets every improvement. */
function hardenPart (start, { share, guess, deadline, seed }, onBetter) {
  const height = start.length;
  const width = start[0].length;
  const most = Math.max(1, Math.round(width * height * share / 100));
  const random = randomFrom(seed);
  const pick = n => Math.floor(random() * n);
  const first = analyzeNonogram(start, { maxMillis: 1500 });
  if (first.status !== 'unique') return null;
  let best = start;
  let score = first.score;
  while (Date.now() < deadline) {
    const grid = copy(best);
    // One to three cells on an edge take their neighbour's colour.
    for (let left = 1 + pick(3), tries = 0; left > 0 && tries < 200; tries++) {
      const x = pick(width);
      const y = pick(height);
      const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][pick(4)];
      const value = grid[y + dy]?.[x + dx];
      if (value === undefined || value === grid[y][x]) continue;
      grid[y][x] = value;
      left--;
    }
    // The hardest unique puzzles lie right beside ambiguous ones: settle a
    // few disputed cells before giving a try up.
    let result = null;
    for (let fix = 0; fix < 5 && changedCells(grid, start) <= most; fix++) {
      result = analyzeNonogram(grid, { maxMillis: 200 });
      if (result.status !== 'ambiguous') break;
      const { x, y } = result.cells[pick(result.cells.length)];
      grid[y][x] = result.other[y][x];
    }
    if (result?.status !== 'unique' || result.score <= score || changedCells(grid, start) > most) continue;
    if (!guess && result.technique === 'search') continue;
    best = grid;
    score = result.score;
    onBetter(best, score);
  }
  return { grid: best, score };
}

/**
 * A harder version of a nonogram that is unique already.
 * @param {number[][]} grid
 * @param {{ share?: number, guess?: boolean, tiles?: { width: number, height: number } | null, backgrounds?: number[] | null,
 *   maxMillis?: number, onStep?: (step: { grid: number[][], score: number, before: number }) => void }} [options]
 *   share: how many percent of the cells may change; guess: also accept
 *   puzzles that line logic and contradictions alone do not solve
 * @returns {{ grid: number[][], score: number, before: number, changed: number } | null} null: not unique to begin with
 */
export function hardenNonogram (grid, { share = 3, guess = false, tiles = null, backgrounds = null, maxMillis = 8000, onStep = () => {} } = {}) {
  const parts = partsOf(grid, tiles, backgrounds).filter(part => !isEmpty(readPart(grid, part)));
  const result = copy(grid);
  const deadline = Date.now() + maxMillis;
  let before = 0;
  let score = 0;
  for (let i = 0; i < parts.length; i++) {
    const cells = readPart(grid, parts[i]);
    const first = analyzeNonogram(cells, { maxMillis: 1500 });
    if (first.status !== 'unique') return null;
    before = Math.max(before, first.score);
  }
  for (let i = 0; i < parts.length; i++) {
    const now = Date.now();
    const made = hardenPart(readPart(grid, parts[i]), {
      share, guess, seed: i + 7, deadline: now + Math.max(0, deadline - now) / (parts.length - i)
    }, (cells, better) => {
      writePart(result, parts[i], cells);
      onStep({ grid: copy(result), score: Math.max(before, score, better), before });
    });
    if (!made) return null;
    score = Math.max(score, made.score); // a mosaic is as hard as its hardest tile
  }
  return { grid: result, score, before, changed: changedCells(result, grid) };
}

/**
 * Harder numbers for a linelog's picture.
 * @param {number[][]} picture
 * @param {number[][][]} paths the current paths (kept if nothing beats them)
 * @param {{ tiles?: { width: number, height: number } | null, maxMillis?: number,
 *   onStep?: (step: { paths: number[][][], score: number, before: number }) => void }} [options]
 * @returns {{ paths: number[][][], score: number, before: number } | null}
 */
export function hardenLinelog (picture, paths, { tiles = null, maxMillis = 20000, onStep = () => {} } = {}) {
  const check = list => /** @type {any} */ (tiles ? analyzeTiles(picture, list, tiles) : analyzeLinelog(picture, list));
  const first = check(paths);
  if (first.status !== 'unique') return null;
  const deadline = Date.now() + maxMillis;
  let best = { paths, score: first.score };
  for (let seed = 1; Date.now() < deadline; seed++) {
    const maxNumber = PATH_LENGTHS[seed % PATH_LENGTHS.length];
    const millis = Math.max(300, Math.min(tiles ? maxMillis / 2 : 6000, deadline - Date.now()));
    const made = tiles
      ? generateTiles(picture, [], tiles, { maxNumber, seed: seed * 101, maxMillis: millis })
      : generate(picture, [], { maxNumber, seed: seed * 101, maxMillis: millis });
    const result = check(made.paths);
    if (result.status !== 'unique' || result.score <= best.score) continue;
    best = { paths: made.paths, score: result.score };
    onStep({ ...best, before: first.score });
  }
  return { ...best, before: first.score };
}

/**
 * Harder numbers for a blocklog's picture (always solvable by logic alone).
 * @param {number[][]} picture
 * @param {number[][]} information the current numbers
 * @param {{ maxMillis?: number, onStep?: (step: { numbers: any, score: number, before: number }) => void }} [options]
 * @returns {{ numbers: any, score: number, before: number } | null} numbers: null if nothing beat the current ones
 */
export function hardenBlocklog (picture, information, { maxMillis = 12000, onStep = () => {} } = {}) {
  const size = { height: picture.length, width: picture[0].length };
  const scoreOf = numbers => {
    const result = solveBlocklog({ ...size, information: numbers }, { maxMillis: 3000 });
    return result.status === 'unique' ? blocklogScore(result) : null;
  };
  const before = scoreOf(information);
  if (before === null) return null;
  const deadline = Date.now() + maxMillis;
  let best = { numbers: /** @type {any} */ (null), score: before };
  for (let seed = 1; Date.now() < deadline; seed++) {
    const numbers = generateNumbers(picture, { seed: seed * 101, maxArea: BLOCK_AREAS[seed % BLOCK_AREAS.length] });
    const score = scoreOf(numbers.information);
    if (score === null || score <= best.score) continue;
    best = { numbers, score };
    onStep({ ...best, before });
  }
  return { ...best, before };
}
