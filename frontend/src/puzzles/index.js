// Frontend registry of puzzle types: the shared plugin (shared/puzzles, the
// same code the backend runs) plus how the type is shown in the browser.
//
// A board component renders one puzzle and lets the player solve it:
//   props:  puzzle  - the puzzle as the API sends it (no solution)
//           submit  - async (answer) => boolean: records the solve for a
//                     logged-in player, or only checks it for guests
//   emits:  solved  - the player solved the puzzle
// PuzzlePage.vue provides the rest of the page (title, rating, comments).
// An optional adminPanel component (prop puzzleId) is shown below the board
// to Admins and the puzzle's author.
// Boards share pointer input, zoom and undo/redo via ./engine.

import { defineAsyncComponent } from 'vue'
import { plugins } from '@shared/puzzles/index.js'

const ui = {
  nonogram: {
    board: () => import('./nonogram/NonogramBoard.vue'),
    overviewPath: '/nonogram-overview',
    // Old link format, still redirected: /nonogramSolve/<old id>
    legacyPath: '/nonogramSolve/:id',
    showHeader: true
  },
  linelog: {
    board: () => import('./linelog/LinelogBoard.vue'),
    overviewPath: '/linelog-overview',
    legacyPath: '/linelogSolve/:id',
    showHeader: true
  },
  blocklog: {
    board: () => import('./blocklog/BlocklogBoard.vue'),
    overviewPath: '/blocklog-overview',
    showHeader: true
  },
  nonogram3d: {
    board: () => import('./nonogram3d/Nonogram3dBoard.vue'),
    overviewPath: '/nonogram3d-overview',
    showHeader: true,
    // A box to turn cannot be printed.
    printable: false
  },
  logical: {
    board: () => import('./logical/LogicalBoard.vue'),
    overviewPath: '/logical-overview',
    legacyPath: '/logicalSolve/:id',
    // LogicalDisplay shows the title and intro itself.
    showHeader: false,
    adminPanel: () => import('./logical/LogicalRulesPanel.vue')
  }
}

export const puzzleTypes = Object.fromEntries(
  Object.entries(plugins).map(([type, plugin]) => [type, {
    ...plugin,
    ...ui[type],
    component: defineAsyncComponent(ui[type].board),
    adminPanel: ui[type].adminPanel ? defineAsyncComponent(ui[type].adminPanel) : null
  }])
)

// Mosaics (data.tiles, shared/puzzles/tiles.js): a nonogram or linelog cut
// into tiles, solved one by one with the type's board.
const MosaicBoard = defineAsyncComponent(() => import('./mosaic/MosaicBoard.vue'))
export const isMosaic = (puzzle) => Boolean(puzzle && puzzle.tiles && (puzzle.type === 'nonogram' || puzzle.type === 'linelog'))

// Types whose finished picture an Admin can look at while reviewing
// (components/admin/SolutionPicture.vue).
export const hasSolutionPicture = (puzzle) => puzzle.type === 'linelog' || puzzle.type === 'blocklog'

/** The board component that plays `puzzle`. */
export function boardFor (puzzle) {
  return isMosaic(puzzle) ? MosaicBoard : getPuzzleType(puzzle.type).component
}

export function getPuzzleType (type) {
  const entry = puzzleTypes[type]
  if (!entry) {
    throw new Error(`Unknown puzzle type "${type}"`)
  }
  return entry
}

export const puzzlePath = (puzzle) => `/puzzle/${puzzle.id ?? puzzle}`

// The editor of a type: new puzzle, an own puzzle (by ID) or a server draft.
export const isPrintable = (type) => ui[type]?.printable !== false
export const createPath = (type) => `/${type}-create`
export const editPath = (puzzle) => `/${puzzle.type}-create/${puzzle.id}`
export const draftPath = (draft) => ({ path: createPath(draft.type), query: { draft: String(draft.id) } })
