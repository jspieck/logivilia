// Nonogram solver (audit B6), multi-colour.
//
// Works only from the clues, never from a stored solution, so it can tell
// whether a puzzle has exactly one solution and whether that solution can be
// reached without guessing. It solves the way a player does: always the
// easiest move that tells something new. Every move adds its cost to `work`,
// which is what the difficulty is made of (difficultyScore.js).
//
//   1. fill    a line that can be finished completely (its blocks fill it, or
//              only empty cells are left): hardly any thought
//   2. overlap push all blocks of a line to one end, then to the other: cells
//              the same block covers both times are filled, cells no block
//              reaches are empty. More open blocks take more care.
//   3. line    anything else one line can tell, from all placements that still
//              fit (`solveLine`)
//   4. edge    a contradiction at the border: put a block in the outermost open
//              line, and the crossing lines (whose first block then starts
//              there) already clash with the line next to it
//   5. clash   any other contradiction: assume a colour in a cell and follow
//              the lines until one is impossible. The shortest chain counts.
//   6. agree   every colour a cell can still have leads to the same thing
//              somewhere else
//   7. search  if cells are still open, pick one, try each colour and follow
//              the lines. Stops after `limit` solutions, `maxNodes` search
//              nodes or `maxMillis` milliseconds (then `complete` is false).
//
// Cells are bit masks of the colours still possible: bit 0 = empty,
// bit k = colour k. Blocks of the same colour need at least one empty cell
// between them; blocks of different colours may touch.
//
// Assumptions are played in place and undone from a trail of changed cells.

/** @typedef {import('../index').ClueBlock} ClueBlock */

const EMPTY = 1; // mask of "empty" (bit 0)

function popcount (mask) {
  let n = 0;
  while (mask) {
    mask &= mask - 1;
    n += 1;
  }
  return n;
}

function lowestColour (mask) {
  let c = 0;
  while (!(mask & (1 << c))) {
    c += 1;
  }
  return c;
}

// Scratch buffers reused by solveLine (it is not re-entrant).
let scratch = new Uint8Array(0);
let scratchInt = new Int32Array(0);

/**
 * All colours each cell can take, given the line's clue blocks and current
 * masks. Returns null if no placement fits.
 * @param {number[]} masks current masks of the line's cells
 * @param {ClueBlock[]} blocks
 * @returns {number[] | null}
 */
export function solveLine (masks, blocks) {
  const n = masks.length;
  const m = blocks.length;
  const stride = n + 1;
  const size = (m + 1) * stride;

  // State (j, i, s): blocks 0..j-1 are placed in cells [0, i); s = A if cell
  // i-1 is empty (or i = 0), s = B if block j-1 ends at cell i-1.
  // Buffer layout: fwdA, fwdB, bwdA, bwdB, placeA, placeB (each `size`).
  // placeA[j][i]: block j can start at cell i after an empty cell;
  // placeB[j][i]: the same right after block j-1 (needs a different colour).
  if (scratch.length < 6 * size) {
    scratch = new Uint8Array(6 * size * 2);
  }
  const buf = scratch;
  buf.fill(0, 0, 6 * size);
  const FA = 0;
  const FB = size;
  const BA = 2 * size;
  const BB = 3 * size;
  const PA = 4 * size;
  const PB = 5 * size;

  // cannot[i] = number of cells in [0, i) that cannot take the block's
  // colour, computed once per distinct colour.
  if (scratchInt.length < stride * 2) {
    scratchInt = new Int32Array(stride * 4);
  }
  const cannot = scratchInt;
  let lastColour = -1;
  // Placements per block; blocks of the same colour share the prefix sums,
  // so blocks are processed grouped by colour.
  const order = Array.from({ length: m }, (_, j) => j).sort((p, q) => blocks[p][0] - blocks[q][0]);
  for (const j of order) {
    const [colour, length] = blocks[j];
    if (colour !== lastColour) {
      lastColour = colour;
      const bit = 1 << colour;
      cannot[0] = 0;
      for (let i = 0; i < n; i++) {
        cannot[i + 1] = cannot[i] + ((masks[i] & bit) ? 0 : 1);
      }
    }
    const sameAsPrev = j > 0 && blocks[j - 1][0] === colour;
    const row = j * stride;
    for (let i = 0; i + length <= n; i++) {
      if (cannot[i + length] === cannot[i]) {
        buf[PA + row + i] = 1;
        if (!sameAsPrev && j > 0) {
          buf[PB + row + i] = 1;
        }
      }
    }
  }

  // Only states that leave room for the blocks before and after them can
  // be part of a placement: at cell i, j blocks are placed only if
  // need[j] <= i and needAfter[j] <= n - i. jFrom/jTo give that band per i.
  const need = new Int32Array(m + 1);
  for (let j = 0; j < m; j++) {
    need[j + 1] = need[j] + blocks[j][1] + (j > 0 && blocks[j - 1][0] === blocks[j][0] ? 1 : 0);
  }
  const needAfter = new Int32Array(m + 1);
  for (let j = m - 1; j >= 0; j--) {
    needAfter[j] = needAfter[j + 1] + blocks[j][1] + (j < m - 1 && blocks[j + 1][0] === blocks[j][0] ? 1 : 0);
  }
  if (need[m] > n) {
    return null;
  }
  const jFrom = new Int32Array(n + 1);
  const jTo = new Int32Array(n + 1);
  for (let i = 0, lo = 0, hi = 0; i <= n; i++) {
    while (lo < m && needAfter[lo] > n - i) {
      lo += 1;
    }
    while (hi < m && need[hi + 1] <= i) {
      hi += 1;
    }
    jFrom[i] = lo;
    jTo[i] = hi;
  }

  // Forward: which states can be reached from the start.
  buf[FA] = 1;
  for (let i = 0; i < n; i++) {
    const emptyOk = (masks[i] & EMPTY) !== 0;
    for (let j = jFrom[i]; j <= jTo[i]; j++) {
      const k = j * stride + i;
      const a = buf[FA + k];
      const b = buf[FB + k];
      if (!a && !b) {
        continue;
      }
      if (emptyOk) {
        buf[FA + k + 1] = 1;
      }
      if (j < m && ((a && buf[PA + k]) || (b && buf[PB + k]))) {
        buf[FB + (j + 1) * stride + i + blocks[j][1]] = 1;
      }
    }
  }
  const last = m * stride + n;
  if (!buf[FA + last] && !buf[FB + last]) {
    return null;
  }

  // Backward: from which states the rest of the line can be completed.
  buf[BA + last] = 1;
  buf[BB + last] = 1;
  for (let i = n - 1; i >= 0; i--) {
    const emptyOk = (masks[i] & EMPTY) !== 0;
    for (let j = jFrom[i]; j <= jTo[i]; j++) {
      const k = j * stride + i;
      const viaEmpty = emptyOk && buf[BA + k + 1] === 1;
      let afterA = viaEmpty;
      let afterB = viaEmpty;
      if (j < m) {
        const end = i + blocks[j][1];
        if (end <= n && buf[BB + (j + 1) * stride + end]) {
          afterA = afterA || buf[PA + k] === 1;
          afterB = afterB || buf[PB + k] === 1;
        }
      }
      buf[BA + k] = afterA ? 1 : 0;
      buf[BB + k] = afterB ? 1 : 0;
    }
  }

  // Colours used by some complete placement. Block colours are written as
  // range additions per colour (difference arrays) and summed afterwards.
  const result = new Array(n).fill(0);
  /** @type {Map<number, Int32Array>} */
  const coverage = new Map();
  for (let i = 0; i < n; i++) {
    const emptyOk = (masks[i] & EMPTY) !== 0;
    for (let j = jFrom[i]; j <= jTo[i]; j++) {
      const k = j * stride + i;
      const a = buf[FA + k];
      const b = buf[FB + k];
      if (!a && !b) {
        continue;
      }
      if (emptyOk && buf[BA + k + 1]) {
        result[i] |= EMPTY;
      }
      if (j < m && ((a && buf[PA + k]) || (b && buf[PB + k]))) {
        const [colour, length] = blocks[j];
        const end = i + length;
        if (buf[BB + (j + 1) * stride + end]) {
          let diff = coverage.get(colour);
          if (!diff) {
            diff = new Int32Array(n + 1);
            coverage.set(colour, diff);
          }
          diff[i] += 1;
          diff[end] -= 1;
        }
      }
    }
  }
  for (const [colour, diff] of coverage) {
    let running = 0;
    const bit = 1 << colour;
    for (let i = 0; i < n; i++) {
      running += diff[i];
      if (running > 0) {
        result[i] |= bit;
      }
    }
  }
  return result;
}

/** The open cell with the fewest remaining colours, or null if all are decided. */
function pickCell (cells) {
  let best = null;
  let bestCount = Infinity;
  for (let y = 0; y < cells.length; y++) {
    for (let x = 0; x < cells[y].length; x++) {
      const count = popcount(cells[y][x]);
      if (count > 1 && count < bestCount) {
        best = [y, x];
        bestCount = count;
        if (count === 2) {
          return best;
        }
      }
    }
  }
  return best;
}

/** What each kind of move costs (difficultyScore.js turns the sum into points). */
export const COST = {
  fill: 0.5,
  overlap: 1,
  // Per open block beyond the first, for overlap and line moves.
  block: 0.25,
  // A line move costs this many times an overlap.
  line: 2,
  edge: 3,
  // Also for "agree".
  clash: 6,
  // Per line followed inside a clash.
  chain: 2,
  // Times the square root of the search nodes: branches repeat each other.
  search: 60
};


// Lines followed before a contradiction is given up, in rounds: a player
// finds the short chains first.
const CHAIN_LIMITS = [2, 3, 5, 8, 12, 20, 40, Infinity];

// Looking for the shortest chain costs far more than taking any. After this
// many solved lines the solver takes what it finds first. Counted in lines, not
// in time, so a puzzle gets the same `work` on every computer.
const CAREFUL_LINES = 4000;

// Line states whose answer is kept, per line (bounds the memory).
const REMEMBERED = 5000;

/**
 * Leftmost start of each block, or null if they do not fit.
 * @param {number[]} masks @param {ClueBlock[]} blocks
 */
function leftmost (masks, blocks) {
  const n = masks.length;
  const m = blocks.length;
  const stride = n + 1;
  // rest[j * stride + i]: blocks j.. fit into the cells i.. (cell i is free to start at).
  const rest = new Uint8Array((m + 1) * stride);
  rest[m * stride + n] = 1;
  for (let i = n - 1; i >= 0 && (masks[i] & EMPTY); i--) rest[m * stride + i] = 1;
  const canStart = (j, i) => {
    const [colour, length] = blocks[j];
    const end = i + length;
    if (end > n) return false;
    for (let k = i; k < end; k++) if (!(masks[k] & (1 << colour))) return false;
    if (j + 1 < m && blocks[j + 1][0] === colour) {
      return end < n && (masks[end] & EMPTY) !== 0 && rest[(j + 1) * stride + end + 1] === 1;
    }
    return rest[(j + 1) * stride + end] === 1;
  };
  for (let j = m - 1; j >= 0; j--) {
    for (let i = n - 1; i >= 0; i--) {
      if (((masks[i] & EMPTY) && rest[j * stride + i + 1]) || canStart(j, i)) rest[j * stride + i] = 1;
    }
  }
  if (!rest[0]) return null;
  const starts = [];
  let i = 0;
  for (let j = 0; j < m; j++) {
    while (!canStart(j, i)) i += 1;
    starts.push(i);
    i += blocks[j][1] + (j + 1 < m && blocks[j + 1][0] === blocks[j][0] ? 1 : 0);
  }
  return starts;
}

/** What pushing the blocks to both ends tells: narrowed masks and the number of blocks still loose. */
function overlap (masks, blocks) {
  const n = masks.length;
  const left = leftmost(masks, blocks);
  const mirrored = leftmost([...masks].reverse(), [...blocks].reverse());
  if (!left || !mirrored) return null;
  const right = mirrored.reverse().map((start, j) => n - start - blocks[j][1]);
  const reach = new Array(n).fill(EMPTY);
  const sure = new Array(n).fill(0);
  let open = 0;
  blocks.forEach(([colour, length], j) => {
    if (left[j] !== right[j]) open += 1;
    for (let i = left[j]; i < right[j] + length; i++) reach[i] |= 1 << colour;
    for (let i = right[j]; i < left[j] + length; i++) sure[i] = 1 << colour;
  });
  return { masks: masks.map((mask, i) => mask & (sure[i] || reach[i])), open };
}

const decided = mask => (mask & (mask - 1)) === 0;
const differs = (a, b) => a.some((mask, i) => mask !== b[i]);

/**
 * The easiest thing one line tells: null if nothing, false if the line is
 * impossible.
 * @param {number[]} masks @param {ClueBlock[]} blocks
 * @returns {{ kind: 'fill' | 'overlap' | 'line', cost: number, masks: number[] } | null | false}
 */
export function lineMove (masks, blocks) {
  const easy = overlap(masks, blocks);
  if (!easy) return false;
  if (masks.every(decided)) return null;
  const effort = COST.overlap + COST.block * Math.max(0, easy.open - 1);
  if (differs(easy.masks, masks)) {
    if (easy.masks.every(decided)) return { kind: 'fill', cost: COST.fill, masks: easy.masks };
    return { kind: 'overlap', cost: effort, masks: easy.masks };
  }
  const all = solveLine(masks, blocks);
  if (!all) return false;
  return differs(all, masks) ? { kind: 'line', cost: COST.line * effort, masks: all } : null;
}

/**
 * Solves a nonogram from its clues, easiest moves first (see the top).
 * @param {{ rowClues: ClueBlock[][], columnClues: ClueBlock[][] }} clues
 * @param {{ limit?: number, maxNodes?: number, maxMillis?: number }} [options]
 *   limit: stop after this many solutions (2 proves "not unique").
 *   maxNodes, maxMillis: work budget; `complete` is false if it ran out.
 * @returns {import('../index').SolveResult<'nonogram'>}
 */
export function solveNonogram ({ rowClues, columnClues }, { limit = 2, maxNodes = 200000, maxMillis = 5000 } = {}) {
  const deadline = Date.now() + maxMillis;
  const height = rowClues.length;
  const width = columnClues.length;
  let colours = 0;
  for (const line of [...rowClues, ...columnClues]) for (const [colour] of line) colours = Math.max(colours, colour);
  const full = (1 << (colours + 1)) - 1;
  const cells = Array.from({ length: height }, () => new Array(width).fill(full));

  let work = 0;
  let nodes = 0;
  const moves = { fill: 0, overlap: 0, line: 0, edge: 0, clash: 0, agree: 0, chain: 0 };
  /** @type {number[][][]} */
  const solutions = [];
  const result = (technique, complete) => ({
    solutions,
    logicalOnly: complete && solutions.length === 1 && technique !== 'search',
    technique,
    steps: moves.fill + moves.overlap + moves.line,
    complete,
    work,
    moves,
    nodes
  });

  // Lines are numbered: rows 0..height-1, then the columns.
  const count = height + width;
  const cluesOf = id => (id < height ? rowClues[id] : columnClues[id - height]);
  const read = id => (id < height ? cells[id] : cells.map(row => row[id - height]));
  const crossing = (id, i) => (id < height ? height + i : i);
  const place = (id, i) => (id < height ? [id, i] : [i, id - height]);
  const allDecided = () => cells.every(row => row.every(decided));

  // The move each line offers; undefined = has to be looked at again.
  /** @type {(ReturnType<typeof lineMove> | undefined)[]} */
  const offers = new Array(count).fill(undefined);
  // When each line last changed for good, to know which trials are still valid.
  let version = 0;
  const changedAt = new Int32Array(count);

  /** Narrows a cell for good. */
  const narrow = (y, x, mask) => {
    cells[y][x] = mask;
    version += 1;
    for (const id of [y, height + x]) {
      changedAt[id] = version;
      offers[id] = undefined;
    }
  };

  // ---- Assumptions ----

  /** @type {number[]} y, x and the old mask of every changed cell */
  const trail = [];
  const assume = (y, x, mask) => {
    trail.push(y, x, cells[y][x]);
    cells[y][x] = mask;
  };
  /** Undoes the changes after the first `length` entries of the trail. */
  const undo = (length = 0) => {
    for (let i = trail.length - 3; i >= length; i -= 3) cells[trail[i]][trail[i + 1]] = trail[i + 2];
    trail.length = length;
  };

  // Trials meet the same lines in the same state over and over, and solving
  // lines is nearly all of the work: remember the answers per line.
  /** @type {Map<string, number[] | null>[]} */
  const known = Array.from({ length: count }, () => new Map());
  let linesSolved = 0;
  const solveRemembered = (id, line) => {
    const key = String.fromCharCode(...line);
    let next = known[id].get(key);
    if (next === undefined) {
      next = solveLine(line, cluesOf(id));
      linesSolved += 1;
      if (known[id].size >= REMEMBERED) known[id].clear();
      known[id].set(key, next);
    }
    return next;
  };

  /** Solves a line inside an assumption: the positions it changed, or null if it is impossible. */
  const follow = id => {
    const line = read(id);
    const next = solveRemembered(id, line);
    if (!next) return null;
    /** @type {number[]} */
    const changed = [];
    const before = id < height ? [...line] : line;
    next.forEach((mask, i) => {
      if (mask === before[i]) return;
      const [y, x] = place(id, i);
      changed.push(i);
      assume(y, x, mask);
    });
    return changed;
  };

  /**
   * Assumes a colour and follows the lines, at most `limit` that tell
   * something. The caller undoes it.
   * chain: how many did; failed: one was impossible; ended: nothing was left to follow.
   */
  const play = (y, x, option, limit = Infinity) => {
    const lines = new Set();
    assume(y, x, option);
    const queue = [y, height + x];
    const waiting = new Set(queue);
    let chain = 0;
    for (let at = 0; at < queue.length; at++) {
      if (chain >= limit) return { chain, failed: false, ended: false, lines };
      const id = queue[at];
      waiting.delete(id);
      lines.add(id);
      const changed = follow(id);
      if (!changed) return { chain: chain + 1, failed: true, ended: true, lines };
      if (changed.length) chain += 1;
      for (const i of changed) {
        const other = crossing(id, i);
        if (!waiting.has(other)) {
          waiting.add(other);
          queue.push(other);
        }
      }
    }
    return { chain, failed: false, ended: true, lines };
  };

  const optionsOf = mask => {
    const options = [];
    for (let c = 0; c <= colours; c++) if (mask & (1 << c)) options.push(1 << c);
    return options;
  };

  // ---- Moves that need more than one line: each returns whether it told something ----

  const edgeMove = () => {
    const open = id => !read(id).every(decided);
    const rows = Array.from({ length: height }, (_, y) => y).filter(open);
    const columns = Array.from({ length: width }, (_, x) => height + x).filter(open);
    // [outermost open line, the way to the line next to it], from all four sides.
    const sides = [[rows[0], 1], [rows[rows.length - 1], -1], [columns[0], 1], [columns[columns.length - 1], -1]];
    for (const [id, step] of sides) {
      const next = id + step;
      if (id < height ? next < 0 || next >= height : next < height || next >= count) continue;
      for (let i = 0; i < (id < height ? width : height); i++) {
        const [y, x] = place(id, i);
        if (decided(cells[y][x])) continue;
        for (const option of optionsOf(cells[y][x])) {
          assume(y, x, option);
          const changed = follow(id);
          const clash = !changed ||
            [i, ...changed].some(k => follow(crossing(id, k)) === null) ||
            follow(next) === null;
          undo();
          if (!clash) continue;
          narrow(y, x, cells[y][x] & ~option);
          moves.edge += 1;
          work += COST.edge;
          return true;
        }
      }
    }
    return false;
  };

  // Trials so far, per cell and colour. A trial comes out the same as long as
  // none of the lines it read has changed.
  /** @type {Map<number, { chain: number, limit: number, version: number, lines: Set<number> }>} */
  const trials = new Map();

  /** Lines followed until an assumption fails, or 0 if it does not within `limit`. */
  const clashAfter = (y, x, option, limit) => {
    const key = (y * width + x) * (full + 1) + option;
    const before = trials.get(key);
    if (before && [...before.lines].every(id => changedAt[id] <= before.version)) {
      if (before.chain) return before.chain <= limit ? before.chain : 0;
      if (before.limit >= limit) return 0;
    }
    const { chain, failed, ended, lines } = play(y, x, option, limit);
    undo();
    trials.set(key, { chain: failed ? chain : 0, limit: ended ? Infinity : limit, version, lines });
    return failed ? chain : 0;
  };

  const givenUp = () => linesSolved > CAREFUL_LINES || Date.now() > deadline;

  const clashMove = () => {
    let shortest = 1;
    for (const limit of CHAIN_LIMITS) {
      /** @type {{ y: number, x: number, option: number, chain: number } | null} */
      let best = null;
      // Until the shortest chain this round can have is found.
      for (let y = 0; y < height && !(best && best.chain <= shortest); y++) {
        if (givenUp()) return false;
        for (let x = 0; x < width; x++) {
          if (decided(cells[y][x])) continue;
          for (const option of optionsOf(cells[y][x])) {
            const most = best ? best.chain - 1 : limit;
            const chain = most > 0 ? clashAfter(y, x, option, most) : 0;
            if (chain) best = { y, x, option, chain };
          }
        }
      }
      if (best) {
        narrow(best.y, best.x, cells[best.y][best.x] & ~best.option);
        moves.clash += 1;
        moves.chain += best.chain;
        work += COST.clash + COST.chain * best.chain;
        return true;
      }
      shortest = limit + 1;
    }
    return false;
  };

  // Goes round the grid cell by cell. A cell's answer only changes when the
  // grid does, so cells looked at since the last change are skipped.
  let cursor = 0;
  const lookedAt = new Int32Array(height * width).fill(-1);

  /**
   * Plays every colour of a cell to the end and keeps what all that do not
   * fail have in common (which includes ruling out the ones that fail).
   */
  const agreeMove = () => {
    for (let k = 0; k < height * width; k++, cursor++) {
      const at = cursor % (height * width);
      const y = Math.floor(at / width);
      const x = at % width;
      if (decided(cells[y][x]) || lookedAt[at] === version) continue;
      if (Date.now() > deadline) return false;
      lookedAt[at] = version;
      /** @type {Map<number, { mask: number, hits: number }>} what each changed cell can still be */
      const seen = new Map();
      let successes = 0;
      let failures = 0;
      let failedChain = 0;
      let chains = 0;
      for (const option of optionsOf(cells[y][x])) {
        const { chain, failed } = play(y, x, option);
        chains += chain;
        if (failed) {
          failures += 1;
          failedChain += chain;
        } else {
          successes += 1;
          const touched = new Set();
          for (let i = 0; i < trail.length; i += 3) touched.add(trail[i] * width + trail[i + 1]);
          for (const cell of touched) {
            const entry = seen.get(cell) || { mask: 0, hits: 0 };
            entry.mask |= cells[Math.floor(cell / width)][cell % width];
            entry.hits += 1;
            seen.set(cell, entry);
          }
        }
        undo();
      }
      let news = false;
      if (!successes) {
        narrow(y, x, 0); // no colour left: the lines will say it is impossible
        news = true;
      }
      for (const [cell, { mask, hits }] of seen) {
        const yy = Math.floor(cell / width);
        const xx = cell % width;
        const narrowed = cells[yy][xx] & mask;
        if (hits === successes && narrowed !== cells[yy][xx]) {
          narrow(yy, xx, narrowed);
          news = true;
        }
      }
      if (!news) continue;
      const chain = failures ? failedChain : chains;
      moves[failures ? 'clash' : 'agree'] += 1;
      moves.chain += chain;
      work += COST.clash + COST.chain * chain;
      return true;
    }
    return false;
  };

  // ---- Logic ----

  while (true) {
    if (Date.now() > deadline) return result('search', false);
    let best = -1;
    let cheapest = Infinity;
    for (let id = 0; id < count; id++) {
      let offer = offers[id];
      if (offer === undefined) offer = offers[id] = lineMove(read(id), cluesOf(id));
      if (offer === false) return result(moves.edge + moves.clash + moves.agree ? 'contradiction' : 'line', true);
      if (offer && offer.cost < cheapest) {
        best = id;
        cheapest = offer.cost;
      }
    }
    if (best !== -1) {
      const offer = /** @type {{ kind: 'fill' | 'overlap' | 'line', cost: number, masks: number[] }} */ (offers[best]);
      const line = [...read(best)];
      offer.masks.forEach((mask, i) => {
        if (mask === line[i]) return;
        const [y, x] = place(best, i);
        narrow(y, x, mask);
      });
      moves[offer.kind] += 1;
      work += offer.cost;
      continue;
    }
    if (allDecided()) {
      solutions.push(cells.map(row => row.map(lowestColour)));
      return result(moves.edge + moves.clash + moves.agree ? 'contradiction' : 'line', true);
    }
    if (!givenUp() && (edgeMove() || clashMove())) continue;
    if (!agreeMove()) break;
  }
  if (Date.now() > deadline) return result('search', false);

  // ---- Search ----

  let exhausted = true;
  const visit = () => {
    if (solutions.length >= limit || !exhausted) return;
    nodes += 1;
    if (nodes > maxNodes || ((nodes & 63) === 0 && Date.now() > deadline)) {
      exhausted = false;
      return;
    }
    const cell = pickCell(cells);
    if (!cell) {
      solutions.push(cells.map(row => row.map(lowestColour)));
      return;
    }
    const [y, x] = cell;
    for (const option of optionsOf(cells[y][x])) {
      const before = trail.length;
      if (!play(y, x, option).failed) visit();
      undo(before);
      if (solutions.length >= limit || !exhausted) return;
    }
  };
  visit();
  work += COST.search * Math.sqrt(nodes);
  return result('search', exhausted || solutions.length >= limit);
}
