// Runs the nonogram analysis off the main thread, so drawing in the editor
// never stutters while the solver works. Messages:
//   in:  { id, kind: 'analyze', grid, colourCount, tiles? }
//        { id, kind: 'fixes', grid, colourCount, cells, tiles? }
//   tiles: { width, height } for a mosaic (every tile checked on its own)
//   backgrounds: each tile's background value (tiles.js), or null
//   out: { id, result }
import { analyze, suggestFixes, analyzeTiles, suggestTileFixes } from '@shared/puzzles/nonogramEditor.js'

self.onmessage = ({ data }) => {
  const { id, kind, grid, colourCount, cells, tiles, backgrounds } = data
  try {
    let result
    if (kind === 'fixes') {
      result = tiles ? suggestTileFixes(grid, tiles, cells, { colourCount, backgrounds }) : suggestFixes(grid, cells, { colourCount })
    } else {
      result = tiles ? analyzeTiles(grid, tiles, { colourCount, backgrounds }) : analyze(grid, { colourCount })
    }
    self.postMessage({ id, result })
  } catch (error) {
    self.postMessage({ id, error: String(error) })
  }
}
