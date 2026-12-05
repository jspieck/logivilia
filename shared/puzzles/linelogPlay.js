// Player-side linelog help, run on the server (the browser has no solution):
// "Prüfen" (which paths are wrong) and "Tipp" (one path to draw next).
// Used by the linelog plugin's `assist` (linelog.js); no Vue, no I/O.
//
// A player path: { color, cells: [[x, y], ...] } with `color` in the stored
// encoding (k = colour k, as in the solution). cells[0] is a number.

/** Number grid of `information`, 0 where there is no number. */
const numberAt = (information, x, y) => Number(information?.[y]?.[x]) || 0;

/**
 * Is `state` a list of paths that fits a width x height board? Returns the
 * paths (colour and cells only) or null.
 * @param {unknown} state
 */
export function readPaths (state, width, height) {
  const list = state && typeof state === 'object' ? /** @type {any} */ (state).paths : null;
  if (!Array.isArray(list) || list.length > width * height) return null;
  const paths = [];
  for (const path of list) {
    if (!path || !Number.isInteger(path.color) || path.color < 0 || !Array.isArray(path.cells) ||
        path.cells.length < 1 || path.cells.length > width * height) return null;
    for (const cell of path.cells) {
      if (!Array.isArray(cell) || !Number.isInteger(cell[0]) || !Number.isInteger(cell[1]) ||
          cell[0] < 0 || cell[1] < 0 || cell[0] >= width || cell[1] >= height) return null;
    }
    paths.push({ color: path.color, cells: path.cells.map(([x, y]) => [x, y]) });
  }
  return paths;
}

/**
 * Indexes of the paths that cannot be part of the solution: some cell of
 * the path has a different colour in the solution picture. (Puzzles are
 * unique by picture, so a path of the right colour may still take another
 * route than the author's and be fine.)
 * @param {number[][]} solution stored encoding
 * @param {{ color: number, cells: number[][] }[]} paths
 */
export function wrongPaths (solution, paths) {
  const wrong = [];
  paths.forEach((path, k) => {
    if (path.cells.some(([x, y]) => (Number(solution[y]?.[x]) || 0) !== path.color)) wrong.push(k);
  });
  return wrong;
}

/** Both ends on numbers, as long as the number. */
const isComplete = (path, information) => {
  if (path.cells.length < 2) return false;
  const [fx, fy] = path.cells[0];
  const [lx, ly] = path.cells[path.cells.length - 1];
  const length = numberAt(information, fx, fy);
  return length === path.cells.length && numberAt(information, lx, ly) === length && (fx !== lx || fy !== ly);
};

/** Order-independent key of a path's two ends. */
const endsKey = cells => {
  const a = cells[0].join(',');
  const b = cells[cells.length - 1].join(',');
  return a < b ? `${a}|${b}` : `${b}|${a}`;
};

/**
 * The next help for the player. One of:
 *   { kind: 'error', paths: [k, ...] }       paths that are wrong (see wrongPaths)
 *   { kind: 'path', color, cells }           a path of the solution still to draw
 *   { kind: 'solved' }                       every pair is connected
 * The suggested path is the shortest missing one that does not run over
 * the player's finished paths (if every missing one does, the shortest of
 * them), so a hint never asks to undo correct work if it can avoid it.
 * @param {{ information: any[][], solution: number[][], layout: number[][][] }} puzzle
 *   layout: one path layout that draws the solution (solveLinelog, layoutOnly)
 * @param {{ color: number, cells: number[][] }[]} paths
 */
export function nextPathHint ({ information, solution, layout }, paths) {
  const wrong = wrongPaths(solution, paths);
  if (wrong.length) return { kind: 'error', paths: wrong };

  const finished = paths.filter(path => isComplete(path, information));
  const done = new Set(finished.map(path => endsKey(path.cells)));
  const covered = new Set(finished.flatMap(path => path.cells.map(cell => cell.join(','))));

  const missing = layout
    .filter(cells => cells.length > 1 && !done.has(endsKey(cells)))
    .map(cells => ({ cells, overlaps: cells.some(cell => covered.has(cell.join(','))) }))
    .sort((p, q) => Number(p.overlaps) - Number(q.overlaps) || p.cells.length - q.cells.length ||
      p.cells[0][1] - q.cells[0][1] || p.cells[0][0] - q.cells[0][0]);
  if (!missing.length) return { kind: 'solved' };
  const { cells } = missing[0];
  const [x, y] = cells[0];
  return { kind: 'path', color: Number(solution[y]?.[x]) || 0, cells: cells.map(([cx, cy]) => [cx, cy]) };
}
