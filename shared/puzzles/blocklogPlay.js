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
