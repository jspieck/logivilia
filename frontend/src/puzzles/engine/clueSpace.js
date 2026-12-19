// How many clue cells to keep free beside / above an editor grid, so the
// drawing does not move under the mouse while clue numbers come and go.
//
// The band is at least as wide as the clues need, at least `minimum`
// (half the line length, which fits every one-colour line, capped at CAP)
// and never narrower than before while the grid keeps its size: removing a
// number leaves the space, adding one only grows it past what fit already.

export const CAP = 8

/** Clue cells that fit every one-colour line of `lineLength` cells (capped). */
export const minimumSlots = lineLength => Math.max(1, Math.min(Math.ceil(Number(lineLength) / 2) || 1, CAP))

/**
 * @param {number} previous slots reserved so far (0 at the start)
 * @param {number} lineLength cells per line (the grid width for row clues)
 * @param {number} needed the longest clue list now
 * @param {boolean} [resized] the grid changed size: start afresh
 */
export function clueSlots (previous, lineLength, needed, resized = false) {
  return Math.max(resized ? 0 : previous, minimumSlots(lineLength), needed)
}
