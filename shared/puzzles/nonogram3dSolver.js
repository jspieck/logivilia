// Solver for 3D nonograms (nonogram3d.js): a box of cubes, some of which
// belong to the model. A clue belongs to one line of cubes along x, y or z:
// [count, groups], where groups is 1 (all together), 2 (exactly two groups)
// or 3 (three groups or more). Lines without a clue say nothing.
//
// Cubes are numbered (z * height + y) * width + x. No Vue, no I/O.

/** Longest side of a box: a line's 2^n patterns are listed one by one. */
export const MAX_SIDE = 10;

export const UNKNOWN = 0;
export const FILLED = 1;
export const EMPTY = 2;

/** @typedef {[number, number]} Clue3d */
/** @typedef {{ x: (Clue3d | null)[][], y: (Clue3d | null)[][], z: (Clue3d | null)[][] }} Clues3d */
/** @typedef {{ axis: 'x' | 'y' | 'z', a: number, b: number, cells: number[] }} Line3d */

/**
 * Every line of the box. clues[axis][a][b] is its clue:
 * x lines by [z][y], y lines by [z][x], z lines by [y][x].
 * @returns {Line3d[]}
 */
export function linesOf (width, height, depth) {
  const at = (x, y, z) => (z * height + y) * width + x;
  const range = n => Array.from({ length: n }, (_, i) => i);
  /** @type {Line3d[]} */
  const lines = [];
  for (const z of range(depth)) for (const y of range(height)) lines.push({ axis: 'x', a: z, b: y, cells: range(width).map(x => at(x, y, z)) });
  for (const z of range(depth)) for (const x of range(width)) lines.push({ axis: 'y', a: z, b: x, cells: range(height).map(y => at(x, y, z)) });
  for (const y of range(height)) for (const x of range(width)) lines.push({ axis: 'z', a: y, b: x, cells: range(depth).map(z => at(x, y, z)) });
  return lines;
}

/** Clue of a line given as booleans: [cubes, groups (3 = three or more)]. */
export function clueOf (line) {
  let count = 0;
  let groups = 0;
  line.forEach((filled, i) => {
    if (!filled) return;
    count += 1;
    if (!line[i - 1]) groups += 1;
  });
  return /** @type {Clue3d} */ ([count, Math.min(groups, 3)]);
}

// Patterns (bit i = cube i filled) by length and clue, listed on first use.
/** @type {Map<string, number[]>} */
const patternCache = new Map();

function patternsFor (length, [count, groups]) {
  const key = `${length},${count},${groups}`;
  let list = patternCache.get(key);
  if (!list) {
    list = [];
    for (let bits = 0; bits < 1 << length; bits++) {
      const [c, g] = clueOf(Array.from({ length }, (_, i) => Boolean(bits >> i & 1)));
      if (c === count && g === groups) list.push(bits);
    }
    patternCache.set(key, list);
  }
  return list;
}

/**
 * What a line's clue says about its undecided cubes: { fill, empty } (cube
 * numbers), or null if nothing fits any more.
 * @param {ArrayLike<number>} state UNKNOWN / FILLED / EMPTY per cube
 * @param {number[]} cells
 * @param {Clue3d} clue
 */
export function deduceLine (state, cells, clue) {
  let filled = 0;
  let empty = 0;
  cells.forEach((cell, i) => {
    if (state[cell] === FILLED) filled |= 1 << i;
    else if (state[cell] === EMPTY) empty |= 1 << i;
  });
  let always = -1;
  let ever = 0;
  let any = false;
  for (const bits of patternsFor(cells.length, clue)) {
    if ((bits & filled) !== filled || bits & empty) continue;
    any = true;
    always &= bits;
    ever |= bits;
  }
  if (!any) return null;
  const open = cells.map((_, i) => i).filter(i => !((filled | empty) >> i & 1));
  return {
    fill: open.filter(i => always >> i & 1).map(i => cells[i]),
    empty: open.filter(i => !(ever >> i & 1)).map(i => cells[i])
  };
}

/** Finishing a line without thinking: a 0, a full line, or all its cubes known. */
const isEasy = (found, open) => found.fill.length === open || found.empty.length === open;
const EASY_COST = 0.25;

/**
 * Line logic until nothing new follows; changes `state`. Returns the work it
 * took, or null on a contradiction.
 * @param {{ cells: number[], clue: Clue3d }[]} lines
 */
function propagate (state, lines, linesAt, start) {
  const queue = [...start];
  const queued = new Set(queue);
  let work = 0;
  for (let k = 0; k < queue.length; k++) {
    const index = queue[k];
    queued.delete(index);
    const { cells, clue } = lines[index];
    const open = cells.filter(c => state[c] === UNKNOWN).length;
    const found = deduceLine(state, cells, clue);
    if (!found) return null;
    if (!found.fill.length && !found.empty.length) continue;
    work += isEasy(found, open) ? EASY_COST : 1;
    for (const [list, value] of /** @type {[number[], number][]} */ ([[found.fill, FILLED], [found.empty, EMPTY]])) {
      for (const cell of list) {
        state[cell] = value;
        for (const other of linesAt[cell]) {
          if (other !== index && !queued.has(other)) { queued.add(other); queue.push(other); }
        }
      }
    }
  }
  return work;
}

/** The lines that have a clue, and for each cube the ones through it. */
function prepare ({ width, height, depth, clues }) {
  const lines = linesOf(width, height, depth)
    .map(line => ({ cells: line.cells, clue: clues[line.axis][line.a][line.b] }))
    .filter(/** @returns {line is { cells: number[], clue: Clue3d }} */ line => line.clue !== null);
  const total = width * height * depth;
  /** @type {number[][]} */
  const linesAt = Array.from({ length: total }, () => []);
  lines.forEach((line, i) => line.cells.forEach(cell => linesAt[cell].push(i)));
  return { lines, linesAt, total };
}

/**
 * Line logic alone, without trying anything out: fast whatever the clues.
 * Returns the work and the cubes left open (none = solvable without
 * guessing), or null if the clues contradict each other.
 * @param {{ width: number, height: number, depth: number, clues: Clues3d }} puzzle
 */
export function solveByLines (puzzle) {
  const { lines, linesAt, total } = prepare(puzzle);
  const state = new Uint8Array(total);
  const work = propagate(state, lines, linesAt, lines.map((_, i) => i));
  if (work === null) return null;
  const open = [];
  state.forEach((v, i) => { if (v === UNKNOWN) open.push(i); });
  return { work, open };
}

/**
 * Solves the puzzle from its clues.
 * status: 'unique' | 'ambiguous' | 'none' | 'too-complex'
 * logicalOnly: line logic alone finishes it. work: basis of the difficulty.
 * solutions: up to two, as lists of 0/1 per cube.
 * @param {{ width: number, height: number, depth: number, clues: Clues3d }} puzzle
 */
export function solveNonogram3d (puzzle, { maxMillis = 3000 } = {}) {
  const { lines, linesAt, total } = prepare(puzzle);
  const deadline = Date.now() + maxMillis;
  const state = new Uint8Array(total);
  const work = propagate(state, lines, linesAt, lines.map((_, i) => i));
  if (work === null) return { status: 'none', logicalOnly: false, work: 0, nodes: 0, solutions: [] };

  /** @type {number[][]} */
  const solutions = [];
  let nodes = 0;
  let outOfTime = false;
  const search = current => {
    // The open cube with the most clues tells the most.
    let pick = -1;
    for (let i = 0; i < total; i++) {
      if (current[i] === UNKNOWN && (pick === -1 || linesAt[i].length > linesAt[pick].length)) pick = i;
    }
    if (pick === -1) {
      solutions.push(Array.from(current, v => (v === FILLED ? 1 : 0)));
      return;
    }
    for (const value of [FILLED, EMPTY]) {
      if (solutions.length >= 2 || outOfTime) return;
      nodes += 1;
      if (Date.now() > deadline) { outOfTime = true; return; }
      const next = Uint8Array.from(current);
      next[pick] = value;
      if (propagate(next, lines, linesAt, linesAt[pick]) !== null) search(next);
    }
  };
  search(state);

  const status = solutions.length >= 2 ? 'ambiguous' : outOfTime ? 'too-complex' : solutions.length ? 'unique' : 'none';
  return { status, logicalOnly: nodes === 0, work, nodes, solutions };
}
