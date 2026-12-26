// Player-side blocklog help, run on the server (the browser has no solution):
// "Prüfen" (which rectangles are wrong) and "Tipp" (one rectangle to draw
// next). Used by the blocklog plugin's `assist` (blocklog.js); no Vue, no I/O.
//
// A player rectangle: { x, y, w, h } in cells. Puzzles are unique by layout,
// so a rectangle is right exactly when the solution has the same one.

/**
 * Is `state` a list of rectangles that fits a width x height board? Returns
 * the rectangles (x, y, w, h only) or null.
 * @param {unknown} state
 */
export function readRects (state, width, height) {
  const list = state && typeof state === 'object' ? /** @type {any} */ (state).rects : null;
  if (!Array.isArray(list) || list.length > width * height) return null;
  const rects = [];
  for (const r of list) {
    if (!r || ![r.x, r.y, r.w, r.h].every(Number.isInteger) || r.x < 0 || r.y < 0 ||
        r.w < 1 || r.h < 1 || r.x + r.w > width || r.y + r.h > height) return null;
    rects.push({ x: r.x, y: r.y, w: r.w, h: r.h });
  }
  return rects;
}

const key = r => `${r.x},${r.y},${r.w},${r.h}`;

/**
 * Indexes of the player's rectangles that are not in the solution layout.
 * @param {{ x: number, y: number, w: number, h: number }[]} layout
 * @param {{ x: number, y: number, w: number, h: number }[]} rects
 */
export function wrongRects (layout, rects) {
  const right = new Set(layout.map(key));
  const wrong = [];
  rects.forEach((r, k) => { if (!right.has(key(r))) wrong.push(k); });
  return wrong;
}

/**
 * The next help for the player. One of:
 *   { kind: 'error', rects: [k, ...] }        rectangles that are wrong
 *   { kind: 'rect', rect, color }             a rectangle of the solution to draw
 *                                             (color: stored encoding, 0 = background)
 *   { kind: 'solved' }                        every rectangle is drawn
 * The suggested rectangle is the first one logic places (`order`), so the
 * hint follows a path the player can retrace.
 * @param {{ layout: any[], order: number[], colors: number[] }} puzzle
 *   layout: the solution's rectangles in clue order; colors: per clue
 * @param {{ x: number, y: number, w: number, h: number }[]} rects
 */
export function nextRectHint ({ layout, order, colors }, rects) {
  const wrong = wrongRects(layout, rects);
  if (wrong.length) return { kind: 'error', rects: wrong };
  const drawn = new Set(rects.map(key));
  const sequence = [...order, ...layout.map((_, i) => i).filter(i => !order.includes(i))];
  // A 1 is a rectangle from the start; skip it unless only 1s are left.
  const missing = sequence.filter(i => !drawn.has(key(layout[i])));
  const next = missing.find(i => layout[i].w * layout[i].h > 1) ?? missing[0];
  if (next === undefined) return { kind: 'solved' };
  return { kind: 'rect', rect: { ...layout[next] }, color: colors[next] };
}

// One axis of a resize: [first, last] cell after dragging from `from` to `to`.
function resizeSpan (first, last, from, to) {
  if (last > first && from === last) return [first, Math.max(to, first)];
  if (last > first && from === first) return [Math.min(to, last), last];
  return [Math.min(first, to), Math.max(last, to)];
}

/**
 * Rectangle `r` after a drag that began in its cell `from` and is now at
 * `to`. A grabbed edge or corner follows the pointer both ways (down to one
 * cell); from anywhere else the rectangle only grows, towards the pointer.
 * @param {{ x: number, y: number, w: number, h: number }} r
 * @param {{ x: number, y: number }} from
 * @param {{ x: number, y: number }} to
 */
export function resizeRect (r, from, to) {
  const [left, right] = resizeSpan(r.x, r.x + r.w - 1, from.x, to.x);
  const [top, bottom] = resizeSpan(r.y, r.y + r.h - 1, from.y, to.y);
  return { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}

/**
 * Which edges of `r` a press on `cell` grabs (for the mouse cursor). A side
 * one cell wide has no single edge there: it grows either way.
 * @param {{ x: number, y: number, w: number, h: number }} r
 * @param {{ x: number, y: number }} cell
 */
export function grabbedEdges (r, cell) {
  return {
    left: r.w > 1 && cell.x === r.x,
    right: r.w > 1 && cell.x === r.x + r.w - 1,
    top: r.h > 1 && cell.y === r.y,
    bottom: r.h > 1 && cell.y === r.y + r.h - 1
  };
}
