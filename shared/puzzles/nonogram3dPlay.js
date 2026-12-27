// Playing a 3D nonogram: reading a saved or submitted state, "Prüfen",
// "Tipp", and whether the cubes left standing fit the clues. Used by the
// plugin's `assist` (nonogram3d.js) and by the board; no Vue, no I/O.
//
// A player's state is a list with one entry per cube: 0 = untouched,
// 1 = marked as part of the model, 2 = removed (the solver's encoding).

import { linesOf, clueOf, deduceLine, UNKNOWN, FILLED, EMPTY } from './nonogram3dSolver.js';

/** The state's cubes if it fits a box of `total` cubes, else null. */
export function readCells (state, total) {
  const cells = state && typeof state === 'object' ? /** @type {any} */ (state).cells : null;
  return Array.isArray(cells) && cells.length === total && cells.every(v => v === UNKNOWN || v === FILLED || v === EMPTY)
    ? /** @type {number[]} */ (cells)
    : null;
}

/** Cubes marked but not in the model, or removed though they are. */
export function wrongCells (solution, cells) {
  const wrong = [];
  cells.forEach((v, i) => {
    if ((v === FILLED && !solution[i]) || (v === EMPTY && solution[i])) wrong.push(i);
  });
  return wrong;
}

/**
 * The next help for the player. One of:
 *   { kind: 'error', cells }                     cubes that are wrong
 *   { kind: 'line', axis, a, b, line, fill, empty }  a line whose clue settles cubes
 *   { kind: 'cell', fill, empty }                one cube of the solution (no line helps)
 *   { kind: 'solved' }                           every cube is settled
 * Lines that let the player remove cubes come first, simple clues before
 * others.
 * @param {{ width: number, height: number, depth: number, clues: import('./nonogram3dSolver.js').Clues3d }} puzzle
 * @param {ArrayLike<number>} solution 0/1 per cube
 * @param {number[]} cells
 */
export function nextHint ({ width, height, depth, clues }, solution, cells) {
  const wrong = wrongCells(solution, cells);
  if (wrong.length) return { kind: 'error', cells: wrong };
  if (!cells.some((v, i) => v !== EMPTY && !solution[i])) return { kind: 'solved' };
  let best = null;
  let bestRank = Infinity;
  for (const line of linesOf(width, height, depth)) {
    const clue = clues[line.axis][line.a][line.b];
    const found = clue && deduceLine(cells, line.cells, clue);
    if (!clue || !found || (!found.fill.length && !found.empty.length)) continue;
    const open = line.cells.filter(c => cells[c] === UNKNOWN).length;
    const rank = (found.empty.length ? 0 : 10) + (found.fill.length + found.empty.length === open ? 0 : 3) + clue[1];
    if (rank >= bestRank) continue;
    bestRank = rank;
    best = { kind: 'line', axis: line.axis, a: line.a, b: line.b, line: line.cells, ...found };
  }
  if (best) return best;
  const open = cells.findIndex((v, i) => v === UNKNOWN && !solution[i]);
  return { kind: 'cell', fill: [], empty: [open] };
}

/**
 * How a line stands: 'done' (the cubes left fit its clue), 'short' (too few
 * left, so one was removed by mistake) or 'open'.
 * @param {ArrayLike<number>} cells
 * @param {number[]} line
 * @param {import('./nonogram3dSolver.js').Clue3d} clue
 */
export function lineStatus (cells, line, clue) {
  const [count, groups] = clueOf(line.map(c => cells[c] !== EMPTY));
  if (count < clue[0]) return 'short';
  return count === clue[0] && groups === clue[1] ? 'done' : 'open';
}
