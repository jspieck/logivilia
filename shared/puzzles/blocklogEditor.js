// Blocklog editor logic (no Vue): numbers for a painted picture, the layout of
// saved numbers, and what the side panel says about them.
//
// A draft is a picture (rows, stored encoding: 0 = background, k = colour k)
// plus, once generated, the numbers (`information`, same size, 0 = empty).
// The numbers belong to the picture they were made for: any change to the
// picture drops them, and "Zahlen erzeugen" makes new ones.

import { generateBlocklog, solveBlocklog, paintLayout, cluesOf } from './blocklogSolver.js';
import { blocklogScore, difficultyLevel } from './difficultyScore.js';

/** Default for the biggest block the generator makes. */
export const DEFAULT_MAX_AREA = 12;
export const MIN_MAX_AREA = 2;
export const MAX_MAX_AREA = 30;

const sizeOf = picture => ({ height: picture.length, width: picture.length ? picture[0].length : 0 });

/** Rectangles of the layout, each with its number's cell (row-major order). */
const withClues = (clues, layout) => layout.map((rect, i) => ({ ...rect, n: clues[i].n, cx: clues[i].x, cy: clues[i].y }));

/**
 * Numbers for a picture, solvable by logic alone (generateBlocklog).
 * @param {number[][]} picture
 * @param {{ seed?: number, maxArea?: number }} [options]
 * @returns {{ information: number[][], rects: { x: number, y: number, w: number, h: number, n: number, cx: number, cy: number }[] }}
 */
export function generateNumbers (picture, { seed = 1, maxArea = DEFAULT_MAX_AREA } = {}) {
  const area = Math.min(MAX_MAX_AREA, Math.max(MIN_MAX_AREA, Math.round(Number(maxArea) || DEFAULT_MAX_AREA)));
  const { information, layout } = generateBlocklog(picture, { seed, maxArea: area });
  return { information, rects: withClues(cluesOf(information), layout) };
}

/**
 * The rectangles saved numbers make, if they make exactly one layout that
 * paints `picture`; null otherwise (or if no answer came in time).
 * @param {number[][]} picture
 * @param {(number|string)[][]} information
 */
export function layoutFor (picture, information, { maxMillis = 5000 } = {}) {
  const { width, height } = sizeOf(picture);
  const result = solveBlocklog({ width, height, information }, { maxMillis });
  if (result.status !== 'unique') return null;
  const colours = information.map((row, y) => row.map((n, x) => (Number(n) ? picture[y][x] : 0)));
  const painted = paintLayout(width, height, result.clues, result.layouts[0], colours);
  if (painted.some((row, y) => row.some((value, x) => value !== picture[y][x]))) return null;
  return withClues(result.clues, result.layouts[0]);
}

/** Counts for the side panel: blocks, 1s and the biggest number. */
export function statsOf (information) {
  const numbers = cluesOf(information).map(c => c.n);
  return {
    blocks: numbers.length,
    ones: numbers.filter(n => n === 1).length,
    max: numbers.length ? Math.max(...numbers) : 0
  };
}

/**
 * Suggested difficulty 1-5 from the work it takes to solve the numbers
 * (difficultyScore.js), or null if they are not unique (in time).
 * @param {(number|string)[][]} information
 */
export function suggestDifficulty (information, { maxMillis = 5000 } = {}) {
  const { width, height } = sizeOf(information);
  const result = solveBlocklog({ width, height, information }, { maxMillis });
  return result.status === 'unique' ? difficultyLevel(blocklogScore(result)) : null;
}

/** Same size as the picture and numbers that add up to its area. */
export function numbersFit (picture, information) {
  const { width, height } = sizeOf(picture);
  if (!Array.isArray(information) || information.length !== height ||
      !information.every(row => Array.isArray(row) && row.length === width)) return false;
  return cluesOf(information).reduce((sum, c) => sum + c.n, 0) === width * height;
}
