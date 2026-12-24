// Selecting cells in the puzzle editors (no Vue): what a selection covers,
// and moving, turning, mirroring or recolouring it.
//
// A selection is a Set of cell indexes (y * width + x). Grids are rows in the
// stored encoding (0 = background). A cell map takes (x, y) to [x, y] or to
// null (gone); it moves the selected cells, and a linelog's paths with them.

const sizeOf = grid => ({ height: grid.length, width: grid.length ? grid[0].length : 0 });

/** @typedef {(x: number, y: number) => number[] | null} CellMap */

/** The connected area of one colour around (x, y). */
export function connectedCells (grid, x, y) {
  const { width, height } = sizeOf(grid);
  const cells = new Set();
  if (grid[y]?.[x] === undefined) return cells;
  const target = grid[y][x];
  const stack = [y * width + x];
  while (stack.length) {
    const i = /** @type {number} */ (stack.pop());
    const cx = i % width;
    const cy = (i - cx) / width;
    if (cells.has(i) || grid[cy][cx] !== target) continue;
    cells.add(i);
    if (cx > 0) stack.push(i - 1);
    if (cx < width - 1) stack.push(i + 1);
    if (cy > 0) stack.push(i - width);
    if (cy < height - 1) stack.push(i + width);
  }
  return cells;
}

/** Every cell with a colour that occurs in the selection. */
export function sameColourCells (grid, selected) {
  const flat = grid.flat();
  const values = new Set([...selected].map(i => flat[i]));
  return new Set(flat.flatMap((value, i) => (values.has(value) ? [i] : [])));
}

/** Everything that is not selected. */
export const invertCells = (grid, selected) =>
  new Set(grid.flat().flatMap((_, i) => (selected.has(i) ? [] : [i])));

/** Selected cells set to `value`. */
export function recolourCells (grid, selected, value) {
  const { width } = sizeOf(grid);
  return grid.map((row, y) => row.map((v, x) => (selected.has(y * width + x) ? value : v)));
}

function boundsOf (grid, selected) {
  const { width } = sizeOf(grid);
  const box = { x0: Infinity, y0: Infinity, x1: -1, y1: -1 };
  for (const i of selected) {
    const x = i % width;
    const y = (i - x) / width;
    box.x0 = Math.min(box.x0, x);
    box.x1 = Math.max(box.x1, x);
    box.y0 = Math.min(box.y0, y);
    box.y1 = Math.max(box.y1, y);
  }
  return box;
}

/** Cell maps for transformCells; cells that leave the grid are dropped. */
export const cellMaps = {
  /** @returns {CellMap} */
  shift: (dx, dy) => (x, y) => [x + dx, y + dy],
  /** @returns {CellMap} mirrored left to right within its own box */
  flip: (grid, selected) => {
    const { x0, x1 } = boundsOf(grid, selected);
    return (x, y) => [x0 + x1 - x, y];
  },
  /** @returns {CellMap} a quarter turn clockwise, from the box's top left corner */
  rotate: (grid, selected) => {
    const { x0, y0, y1 } = boundsOf(grid, selected);
    return (x, y) => [x0 + y1 - y, y0 + x - x0];
  }
};

/**
 * Moves the selected cells with `map`; what they leave behind becomes
 * background, or stays with `copy`.
 * @param {number[][]} grid
 * @param {Set<number>} selected
 * @param {CellMap} map
 * @returns {{ grid: number[][], selected: Set<number> }}
 */
export function transformCells (grid, selected, map, { copy = false } = {}) {
  const { width, height } = sizeOf(grid);
  const next = copy ? grid.map(row => [...row]) : recolourCells(grid, selected, 0);
  const moved = new Set();
  for (const i of selected) {
    const x = i % width;
    const y = (i - x) / width;
    const to = map(x, y);
    if (!to || to[0] < 0 || to[1] < 0 || to[0] >= width || to[1] >= height) continue;
    next[to[1]][to[0]] = grid[y][x];
    moved.add(to[1] * width + to[0]);
  }
  return { grid: next, selected: moved };
}

/**
 * A linelog's paths after transformCells: paths wholly inside the selection
 * move along, the others stay unless a moved cell now lies on them. Paths
 * that no longer fit the picture are left to cleanPaths (linelogEditor.js).
 * @param {number[][][]} paths
 * @param {number} width
 * @param {Set<number>} selected cells before the move
 * @param {Set<number>} moved    cells after the move
 * @param {CellMap} map
 */
export function transformPaths (paths, width, selected, moved, map, { copy = false } = {}) {
  const inside = path => path.every(([x, y]) => selected.has(y * width + x));
  const along = paths.filter(inside).map(path => path.map(([x, y]) => map(x, y) || [-1, -1]));
  const stay = paths.filter(path => (copy || !inside(path)) && !path.some(([x, y]) => moved.has(y * width + x)));
  return [...along, ...stay];
}

/**
 * The cells plus their mirror images. `mode`: '' (none), 'v' (left and
 * right), 'h' (top and bottom) or 'vh' (both).
 */
export function mirrorCells (cells, width, height, mode) {
  let result = cells;
  if (mode.includes('v')) result = result.concat(result.map(c => ({ x: width - 1 - c.x, y: c.y })));
  if (mode.includes('h')) result = result.concat(result.map(c => ({ x: c.x, y: height - 1 - c.y })));
  return result;
}

/** SVG path of the selection's outline, with cells `size` px wide. */
export function outlineOf (selected, width, size) {
  let d = '';
  for (const i of selected) {
    const x = i % width;
    const y = (i - x) / width;
    if (!selected.has(i - width)) d += `M${x * size} ${y * size}h${size}`;
    if (!selected.has(i + width)) d += `M${x * size} ${(y + 1) * size}h${size}`;
    if (x === 0 || !selected.has(i - 1)) d += `M${x * size} ${y * size}v${size}`;
    if (x === width - 1 || !selected.has(i + 1)) d += `M${(x + 1) * size} ${y * size}v${size}`;
  }
  return d;
}
