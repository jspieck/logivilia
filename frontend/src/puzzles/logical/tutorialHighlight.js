// Tutorial support of the logic grid board ("Lernen", frontend/src/tutorials/).
// Lessons name grid cells by the two values that meet there; these helpers
// turn that into grid positions (layout: shared/puzzles/logicalGrid.js) and
// build the state the board reports. Used by LogicalDisplay / LogicGrid and
// by the lessons in frontend/src/tutorials/logical.js.
//
// Highlight shape (a lesson step's `highlight`; every part optional):
//   {
//     clues:  [0, 2],              clue indexes (0-based) to read
//     cells:  [[a, va, b, vb]],    grid cells: value va of category a meets
//                                  value vb of category b (value indexes)
//     values: [[a, va]],           the whole grid lines of these values
//     blocks: [[a, b]],            the whole block of categories a and b
//     table:  true,                the answer table
//     check:  true                 the "Lösung prüfen" button
//   }
//
// Reported state (tutorial.report(state)), after every change:
//   { n, m,                        categories, values per category
//     grid: number[],              the helper grid, EMPTY 0 / NO 1 / YES 2,
//                                  index y * (n - 1) * m + x
//     table: (number | null)[][] } per value of category 0, per category
//                                  1 .. n-1: the chosen value's index or null

import { gridGeometry } from '@shared/puzzles/logicalGrid.js'

/** Grid position { x, y } where value va of category a meets vb of b, or null. */
export function pairCell (geo, a, va, b, vb) {
  for (const [row, rv, col, cv] of [[a, va, b, vb], [b, vb, a, va]]) {
    const c = col - 1
    const r = row === 0 ? 0 : geo.n - row
    if (c < 0 || c >= geo.blocks || r < 0 || r >= geo.blocks || geo.rowAttr(r) !== row || r + c >= geo.blocks) continue
    if (rv < 0 || rv >= geo.m || cv < 0 || cv >= geo.m) return null
    return { x: c * geo.m + cv, y: r * geo.m + rv }
  }
  return null
}

/** Block position { bx, by } (in blocks) of categories a and b, or null. */
export function pairBlock (geo, a, b) {
  const cell = pairCell(geo, a, 0, b, 0)
  return cell ? { bx: Math.floor(cell.x / geo.m), by: Math.floor(cell.y / geo.m) } : null
}

/** The mark (EMPTY / NO / YES) of a value pair in a reported state, or null. */
export function markOf (state, a, va, b, vb) {
  if (!state || !Array.isArray(state.grid)) return null
  const geo = gridGeometry(state.n, state.m)
  const cell = pairCell(geo, a, va, b, vb)
  return cell ? state.grid[geo.idx(cell.x, cell.y)] : null
}

/** The state to report: grid copy and the answers as value indexes. */
export function tutorialState (geo, grid, inputs, attributes) {
  const table = []
  for (let i = 0; i < geo.m; i++) {
    const row = []
    for (let j = 0; j < geo.n - 1; j++) {
      const value = inputs[`${i}_${j}`]
      const index = value == null ? -1 : attributes[j + 1].values.map(String).indexOf(String(value))
      row.push(index < 0 ? null : index)
    }
    table.push(row)
  }
  return { n: geo.n, m: geo.m, grid: [...grid], table }
}
