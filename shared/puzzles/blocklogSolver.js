// Blocklog solver and generator (Block-a-Pix style): the grid is cut into
// rectangles, each holding exactly one number, which is its area. Every
// rectangle takes the colour of its number, so the layout paints a picture.
//
// Solving is exact cover with known pieces: each number has a list of
// candidate rectangles (right area, inside the grid, no other number inside).
// Logic, repeated until nothing changes:
//   - a number with one candidate left is placed; its cells are taken;
//   - candidates over taken cells are dropped;
//   - a cell only one number can still reach belongs to that number, so its
//     candidates must contain the cell;
//   - cells every candidate of a number covers are taken by that number.
// If logic stalls, `solveBlocklog` guesses (branching on the number with the
// fewest candidates) to count layouts. Puzzles are unique by layout.
//
// No Vue, no I/O: runs in the browser, the server and its worker threads.

/**
 * @typedef {{ x: number, y: number, w: number, h: number }} Rect
 * @typedef {{ x: number, y: number, n: number }} Clue
 */

/** Numbers of `information` (row-major order). */
export function cluesOf (information) {
  /** @type {Clue[]} */
  const clues = [];
  (information || []).forEach((row, y) => (row || []).forEach((value, x) => {
    const n = Number(value);
    if (Number.isInteger(n) && n > 0) clues.push({ x, y, n });
  }));
  return clues;
}

/** All rectangles of area `clue.n` through the clue that hold no other number. */
function candidatesFor (clue, width, height, clueAt) {
  /** @type {Rect[]} */
  const list = [];
  for (let w = 1; w <= Math.min(clue.n, width); w++) {
    if (clue.n % w !== 0) continue;
    const h = clue.n / w;
    if (h > height) continue;
    for (let y0 = Math.max(0, clue.y - h + 1); y0 <= Math.min(clue.y, height - h); y0++) {
      for (let x0 = Math.max(0, clue.x - w + 1); x0 <= Math.min(clue.x, width - w); x0++) {
        let ok = true;
        for (let y = y0; y < y0 + h && ok; y++) {
          for (let x = x0; x < x0 + w; x++) {
            if ((x !== clue.x || y !== clue.y) && clueAt[y * width + x] !== -1) { ok = false; break; }
          }
        }
        if (ok) list.push({ x: x0, y: y0, w, h });
      }
    }
  }
  return list;
}

const cellsOf = (rect, width) => {
  const cells = [];
  for (let y = rect.y; y < rect.y + rect.h; y++) {
    for (let x = rect.x; x < rect.x + rect.w; x++) cells.push(y * width + x);
  }
  return cells;
};

const covers = (rect, x, y) => x >= rect.x && y >= rect.y && x < rect.x + rect.w && y < rect.y + rect.h;

/**
 * A solving state: candidates per clue, owner per cell (-1 = open).
 * @param {number} width @param {number} height @param {Clue[]} clues
 */
function initialState (width, height, clues) {
  const clueAt = new Array(width * height).fill(-1);
  clues.forEach((c, i) => { clueAt[c.y * width + c.x] = i; });
  return {
    candidates: clues.map(c => candidatesFor(c, width, height, clueAt)),
    owner: clueAt.slice(),
    placed: clues.map(() => false)
  };
}

const copyState = s => ({ candidates: s.candidates.map(list => list.slice()), owner: s.owner.slice(), placed: s.placed.slice() });

/**
 * Applies the logic until nothing changes. Returns false on a contradiction.
 * `order` (optional) collects the clue indexes in the order they got placed,
 * `effort` (optional) counts the deductions: once per sweep for each number
 * that lost candidates, gained cells or got placed.
 * @param {any} state @param {number} width @param {number} height @param {Clue[]} clues
 * @param {number[] | null} [order] @param {{ deductions: number } | null} [effort]
 */
function propagate (state, width, height, clues, order = null, effort = null) {
  const { candidates, owner, placed } = state;
  const cellCount = width * height;
  let changed = true;
  while (changed) {
    changed = false;
    /** @type {Set<number>} */
    const news = new Set();

    // Drop candidates over cells another number owns.
    for (let i = 0; i < clues.length; i++) {
      if (placed[i]) continue;
      const before = candidates[i].length;
      candidates[i] = candidates[i].filter(rect => cellsOf(rect, width).every(c => owner[c] === -1 || owner[c] === i));
      if (!candidates[i].length) return false;
      if (candidates[i].length !== before) { changed = true; news.add(i); }
    }

    // Who can still reach each open cell.
    /** @type {number[][]} */
    const reach = Array.from({ length: cellCount }, () => []);
    for (let i = 0; i < clues.length; i++) {
      if (placed[i]) continue;
      for (const rect of candidates[i]) {
        for (const c of cellsOf(rect, width)) {
          const list = reach[c];
          if (list[list.length - 1] !== i) list.push(i);
        }
      }
    }
    for (let c = 0; c < cellCount; c++) {
      if (owner[c] !== -1 && placed[owner[c]]) continue;
      const list = reach[c];
      if (!list.length) return false;
      if (list.length === 1) {
        const i = list[0];
        const x = c % width;
        const y = Math.floor(c / width);
        const before = candidates[i].length;
        candidates[i] = candidates[i].filter(rect => covers(rect, x, y));
        if (!candidates[i].length) return false;
        if (owner[c] === -1) { owner[c] = i; changed = true; news.add(i); }
        if (candidates[i].length !== before) { changed = true; news.add(i); }
      }
    }

    // Cells all candidates of a number share; a single candidate gets placed.
    for (let i = 0; i < clues.length; i++) {
      if (placed[i]) continue;
      const list = candidates[i];
      let x0 = 0; let y0 = 0; let x1 = width; let y1 = height;
      for (const rect of list) {
        x0 = Math.max(x0, rect.x); y0 = Math.max(y0, rect.y);
        x1 = Math.min(x1, rect.x + rect.w); y1 = Math.min(y1, rect.y + rect.h);
      }
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const c = y * width + x;
          if (owner[c] === -1) { owner[c] = i; changed = true; news.add(i); } else if (owner[c] !== i) return false;
        }
      }
      if (list.length === 1) {
        placed[i] = true;
        if (order) order.push(i);
        changed = true;
        news.add(i);
      }
    }
    if (effort) effort.deductions += news.size;
  }
  return true;
}

const layoutOf = (state) => state.candidates.map(list => list[0]);
const isDone = state => state.placed.every(Boolean);

/**
 * Solves a blocklog from its numbers.
 * @param {{ width: number | string, height: number | string, information: any[][] }} puzzle
 * @param {{ limit?: number, maxNodes?: number, maxMillis?: number }} [options]
 * @returns {{ status: 'unique' | 'ambiguous' | 'none' | 'too-complex', logicalOnly: boolean,
 *   layouts: Rect[][], order: number[], clues: Clue[], deductions: number, nodes: number }}
 *   layouts: up to `limit` (default 2) layouts, rects in the order of `clues`;
 *   order: clue indexes in the order logic alone places them (for hints);
 *   deductions, nodes: logic steps and search nodes (difficultyScore.js).
 */
export function solveBlocklog (puzzle, options = {}) {
  const width = Number(puzzle.width);
  const height = Number(puzzle.height);
  const clues = cluesOf(puzzle.information);
  const limit = options.limit ?? 2;
  const maxNodes = options.maxNodes ?? 200000;
  const deadline = Date.now() + (options.maxMillis ?? 5000);
  const result = { status: /** @type {any} */ ('none'), logicalOnly: false, layouts: /** @type {Rect[][]} */ ([]), order: /** @type {number[]} */ ([]), clues, deductions: 0, nodes: 0 };

  const area = clues.reduce((sum, c) => sum + c.n, 0);
  if (!clues.length || area !== width * height) return result;

  const start = initialState(width, height, clues);
  if (!propagate(start, width, height, clues, result.order, result)) return result;
  if (isDone(start)) {
    result.status = 'unique';
    result.logicalOnly = true;
    result.layouts = [layoutOf(start)];
    return result;
  }

  let nodes = 0;
  let aborted = false;
  const search = (state) => {
    if (result.layouts.length >= limit || aborted) return;
    if (++nodes > maxNodes || (nodes % 256 === 0 && Date.now() > deadline)) { aborted = true; return; }
    let best = -1;
    for (let i = 0; i < clues.length; i++) {
      if (!state.placed[i] && (best === -1 || state.candidates[i].length < state.candidates[best].length)) best = i;
    }
    for (const rect of state.candidates[best]) {
      const next = copyState(state);
      next.candidates[best] = [rect];
      if (!propagate(next, width, height, clues)) continue;
      if (isDone(next)) result.layouts.push(layoutOf(next));
      else search(next);
      if (result.layouts.length >= limit || aborted) return;
    }
  };
  search(start);
  result.nodes = nodes;

  if (result.layouts.length >= 2) result.status = 'ambiguous';
  else if (aborted) result.status = 'too-complex';
  else result.status = result.layouts.length ? 'unique' : 'none';
  return result;
}

/**
 * The colour grid (stored encoding) a layout paints: each rectangle gets the
 * colour of its number in `clueColors` (stored encoding, 0 = background).
 */
export function paintLayout (width, height, clues, layout, clueColors) {
  const grid = Array.from({ length: height }, () => new Array(width).fill(0));
  layout.forEach((rect, i) => {
    const colour = Number(clueColors?.[clues[i].y]?.[clues[i].x]) || 0;
    for (let y = rect.y; y < rect.y + rect.h; y++) {
      for (let x = rect.x; x < rect.x + rect.w; x++) grid[y][x] = colour;
    }
  });
  return grid;
}

// ---------------------------------------------------------------------------
// Generator: picture -> numbers
// ---------------------------------------------------------------------------

/** Small seeded random generator (mulberry32), so a seed gives the same puzzle. */
export function randomFrom (seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Cuts each colour region of `solution` into rectangles: grows a rectangle
 * from the first free cell (random target size up to `maxArea`), right and
 * down while the colour stays the same.
 */
function cutIntoRects (solution, maxArea, random) {
  const height = solution.length;
  const width = solution[0].length;
  const used = Array.from({ length: height }, () => new Array(width).fill(false));
  /** @type {Rect[]} */
  const rects = [];
  const free = (x, y, colour) => x < width && y < height && !used[y][x] && solution[y][x] === colour;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (used[y][x]) continue;
      const colour = solution[y][x];
      // Widest run to the right, then a random width and as many rows as fit.
      let maxW = 0;
      while (free(x + maxW, y, colour)) maxW++;
      const target = 1 + Math.floor(random() * maxArea);
      const w = 1 + Math.floor(random() * Math.min(maxW, target));
      let h = 1;
      const rowFree = (yy) => { for (let k = 0; k < w; k++) if (!free(x + k, yy, colour)) return false; return true; };
      while (w * (h + 1) <= target && rowFree(y + h)) h++;
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) used[yy][xx] = true;
      rects.push({ x, y, w, h });
    }
  }
  return rects;
}

/** Splits a rectangle in two along its longer side (random position). */
function splitRect (rect, random) {
  if (rect.w >= rect.h && rect.w > 1) {
    const k = 1 + Math.floor(random() * (rect.w - 1));
    return [{ ...rect, w: k }, { ...rect, x: rect.x + k, w: rect.w - k }];
  }
  if (rect.h > 1) {
    const k = 1 + Math.floor(random() * (rect.h - 1));
    return [{ ...rect, h: k }, { ...rect, y: rect.y + k, h: rect.h - k }];
  }
  return [rect];
}

const informationFor = (width, height, rects, spots) => {
  const information = Array.from({ length: height }, () => new Array(width).fill(0));
  rects.forEach((rect, i) => { information[spots[i].y][spots[i].x] = rect.w * rect.h; });
  return information;
};

/** True when logic alone places every number. */
function solvesByLogic (width, height, information) {
  const clues = cluesOf(information);
  const state = initialState(width, height, clues);
  return propagate(state, width, height, clues) && isDone(state);
}

/** The union of two rectangles if it is a rectangle itself, else null. */
function unionRect (a, b) {
  if (a.y === b.y && a.h === b.h && (a.x + a.w === b.x || b.x + b.w === a.x)) {
    return { x: Math.min(a.x, b.x), y: a.y, w: a.w + b.w, h: a.h };
  }
  if (a.x === b.x && a.w === b.w && (a.y + a.h === b.y || b.y + b.h === a.y)) {
    return { x: a.x, y: Math.min(a.y, b.y), w: a.w, h: a.h + b.h };
  }
  return null;
}

/**
 * Makes a logic-solvable layout harder: joins neighbouring rectangles of the
 * same colour (and moves numbers) as long as logic still solves it. Fewer,
 * bigger blocks; fewer 1s.
 */
function mergeRects (solution, rects, spots, maxArea, random) {
  const height = solution.length;
  const width = solution[0].length;
  const colourOf = rect => solution[rect.y][rect.x];
  let changed = true;
  for (let pass = 0; pass < 6 && changed; pass++) {
    changed = false;
    const order = rects.map((_, i) => i).sort(() => random() - 0.5);
    for (const i of order) {
      if (!rects[i]) continue;
      for (let j = 0; j < rects.length; j++) {
        if (j === i || !rects[j] || colourOf(rects[i]) !== colourOf(rects[j])) continue;
        const union = unionRect(rects[i], rects[j]);
        if (!union || union.w * union.h > maxArea) continue;
        const keptRects = rects.filter((r, k) => r && k !== i && k !== j);
        const keptSpots = spots.filter((_, k) => rects[k] && k !== i && k !== j);
        let accepted = false;
        for (let attempt = 0; attempt < 3 && !accepted; attempt++) {
          const spot = randomSpot(union, random);
          const tryRects = [...keptRects, union];
          const trySpots = [...keptSpots, spot];
          if (solvesByLogic(width, height, informationFor(width, height, tryRects, trySpots))) {
            rects = tryRects;
            spots = trySpots;
            accepted = true;
          }
        }
        if (accepted) { changed = true; break; }
      }
    }
  }
  return { rects, spots };
}

const randomSpot = (rect, random) => ({
  x: rect.x + Math.floor(random() * rect.w),
  y: rect.y + Math.floor(random() * rect.h)
});

/**
 * Makes the numbers for a picture so that logic alone (no guessing) finds
 * the one layout. Starts from big rectangles and splits those logic could
 * not place, until it can; a grid of 1s always works, so it ends.
 * @param {number[][]} solution stored encoding (0 = background)
 * @param {{ seed?: number, maxArea?: number, maxRounds?: number }} [options]
 * @returns {{ information: number[][], layout: Rect[] }}
 */
export function generateBlocklog (solution, options = {}) {
  const height = solution.length;
  const width = height ? solution[0].length : 0;
  const random = randomFrom(options.seed ?? 1);
  const maxArea = options.maxArea ?? 12;
  let rects = cutIntoRects(solution, maxArea, random);
  let spots = rects.map(rect => randomSpot(rect, random));

  for (let round = 0; round < (options.maxRounds ?? 400); round++) {
    const information = informationFor(width, height, rects, spots);
    const clues = cluesOf(information);
    const state = initialState(width, height, clues);
    const ok = propagate(state, width, height, clues);
    if (ok && isDone(state)) {
      ({ rects, spots } = mergeRects(solution, rects, spots, maxArea, random));
      const merged = informationFor(width, height, rects, spots);
      return { information: merged, layout: cluesOf(merged).map(c => /** @type {Rect} */ (rects.find(rect => covers(rect, c.x, c.y)))) };
    }
    // Rectangles logic left open: move their number first, split if that was tried.
    const open = new Set();
    clues.forEach((c, i) => { if (!state.placed[i]) open.add(`${c.x},${c.y}`); });
    const next = [];
    const nextSpots = [];
    rects.forEach((rect, i) => {
      const key = `${spots[i].x},${spots[i].y}`;
      if (!open.has(key) || rect.w * rect.h === 1) { next.push(rect); nextSpots.push(spots[i]); return; }
      if (random() < 0.4) { next.push(rect); nextSpots.push(randomSpot(rect, random)); return; }
      for (const part of splitRect(rect, random)) { next.push(part); nextSpots.push(randomSpot(part, random)); }
    });
    rects = next;
    spots = nextSpots;
  }
  // Fallback: every cell its own 1.
  rects = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) rects.push({ x, y, w: 1, h: 1 });
  spots = rects.map(rect => ({ x: rect.x, y: rect.y }));
  return { information: informationFor(width, height, rects, spots), layout: rects };
}
