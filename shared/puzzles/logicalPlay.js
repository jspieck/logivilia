// Player-side Logikrätsel help, run on the server (the browser has no
// solution and no rules): "Prüfen" (wrong grid marks and table answers) and
// "Tipp" (the next step, with the clue it comes from when the puzzle's clues
// are formalised). Used by the logical plugin's `assist` (logical.js).
//
// Player state as sent by the board: { grid, table }
//   grid:  the helper grid of logicalGrid.js (EMPTY / NO / YES per cell)
//   table: one row per value of category 0, one answer (value text in the
//          stored language, or null) per other category

import { gridGeometry, isGrid, EMPTY, NO, YES } from './logicalGrid.js';
import { nextDeduction } from './logicalSolver.js';

/**
 * The player's state if it fits a puzzle with these attributes, else null.
 * @param {unknown} state
 * @param {{ values: unknown[] }[]} attributes
 */
export function readState (state, attributes) {
  if (!state || typeof state !== 'object' || !Array.isArray(attributes) || attributes.length < 2) return null;
  const n = attributes.length;
  const m = attributes[0].values.length;
  const geo = gridGeometry(n, m);
  const { grid, table } = /** @type {any} */ (state);
  if (!isGrid(grid, geo)) return null;
  if (!Array.isArray(table) || table.length !== m || !table.every(row => Array.isArray(row) && row.length === n - 1 &&
    row.every(cell => cell === null || (typeof cell === 'string' && cell.length <= 200)))) return null;
  return { geo, grid, table };
}

/** Categories and value indexes of grid cell (x, y). */
export function pairOfCell (geo, x, y) {
  const { m } = geo;
  return {
    row: { attr: geo.rowAttr(Math.floor(y / m)), v: y % m },
    col: { attr: geo.colAttr(Math.floor(x / m)), v: x % m }
  };
}

/** Grid cell of the pair (a, b) of two different categories, or null. */
export function cellOfPair (geo, a, b) {
  const { m, blocks } = geo;
  for (const [row, col] of [[a, b], [b, a]]) {
    const c = col.attr - 1;
    const r = row.attr === 0 ? 0 : geo.n - row.attr;
    if (c < 0 || c >= blocks || r < 0 || r >= blocks || geo.rowAttr(r) !== row.attr || r + c >= blocks) continue;
    return { x: c * m + col.v, y: r * m + row.v };
  }
  return null;
}

/** The marks of the grid as facts for the solver (logicalSolver.nextDeduction). */
export function gridFacts (geo, grid) {
  const facts = [];
  for (let y = 0; y < geo.size; y++) {
    for (let x = 0; x < geo.rowLength(y); x++) {
      const mark = grid[geo.idx(x, y)];
      if (mark === EMPTY) continue;
      const { row, col } = pairOfCell(geo, x, y);
      facts.push({ a: row, b: col, same: mark === YES });
    }
  }
  return facts;
}

/**
 * Whether two values belong together in the stored solution (compared as
 * text, so repeated values count for every copy).
 */
function truthOf (attributes, solution) {
  const text = (attr, v) => String(attributes[attr].values[v]);
  return (a, b) => solution.some(row => Array.isArray(row) &&
    String(row[a.attr]) === text(a.attr, a.v) && String(row[b.attr]) === text(b.attr, b.v));
}

/**
 * Wrong marks and answers: grid cells whose mark contradicts the solution,
 * and table answers ("i_j", as the board's inputs are keyed) that differ.
 * @returns {{ cells: { x: number, y: number }[], answers: string[] }}
 */
export function logicalMistakes ({ attributes, solution }, { geo, grid, table }) {
  const truth = truthOf(attributes, solution);
  const cells = [];
  for (let y = 0; y < geo.size; y++) {
    for (let x = 0; x < geo.rowLength(y); x++) {
      const mark = grid[geo.idx(x, y)];
      if (mark === EMPTY) continue;
      const { row, col } = pairOfCell(geo, x, y);
      if ((mark === YES) !== truth(row, col)) cells.push({ x, y });
    }
  }
  const answers = [];
  const first = attributes[0].values.map(String);
  table.forEach((row, i) => {
    const solved = solution.find(r => Array.isArray(r) && String(r[0]) === first[i]);
    row.forEach((answer, j) => {
      if (answer !== null && (!solved || String(solved[j + 1]) !== answer)) answers.push(`${i}_${j}`);
    });
  });
  return { cells, answers };
}

/**
 * The next help for the player. One of:
 *   { kind: 'error', cells }                 grid marks that are wrong
 *   { kind: 'grid' | 'clue' | 'combined' | 'contradiction', clue?, cells }
 *                                            cells: [{ x, y, value: YES | NO }]
 *                                            that follow (see nextDeduction)
 *   { kind: 'reveal', cells }                one pair of the solution (puzzles
 *                                            without formal rules, or when the
 *                                            solver finds no step)
 *   { kind: 'solved' }                       every pair is marked
 * @param {{ attributes: any[], solution: any[][], rules?: any[], hiddenAttributes?: any[] }} data
 * @param {ReturnType<typeof readState> & {}} state
 * @param {{ formalized: boolean }} options
 */
export function logicalHint (data, state, { formalized }) {
  const { geo, grid } = state;
  const mistakes = logicalMistakes(data, state);
  if (mistakes.cells.length) return { kind: 'error', cells: mistakes.cells };

  if (formalized) {
    const step = nextDeduction(
      { attributes: data.attributes, hiddenAttributes: data.hiddenAttributes, rules: data.rules },
      gridFacts(geo, grid)
    );
    const cells = step.facts
      .map(f => ({ ...cellOfPair(geo, f.a, f.b), value: f.same ? YES : NO }))
      .filter(cell => Number.isInteger(cell.x) && grid[geo.idx(cell.x, cell.y)] === EMPTY);
    if (step.kind !== 'none' && cells.length) {
      return step.kind === 'clue' ? { kind: 'clue', clue: step.clue, cells } : { kind: step.kind, cells };
    }
  }

  // One pair of the solution the player has not marked as such yet: the
  // first-category blocks first (they fill the answer table).
  const truth = truthOf(data.attributes, data.solution);
  for (let y = 0; y < geo.size; y++) {
    for (let x = 0; x < geo.rowLength(y); x++) {
      if (grid[geo.idx(x, y)] === YES) continue;
      const { row, col } = pairOfCell(geo, x, y);
      if (truth(row, col)) return { kind: 'reveal', cells: [{ x, y, value: YES }] };
    }
  }
  return { kind: 'solved' };
}
