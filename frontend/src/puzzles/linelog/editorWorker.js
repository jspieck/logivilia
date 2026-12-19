// Runs the linelog analysis and generator off the main thread, so drawing in
// the editor never stutters while the solver works. Messages:
//   in:  { id, kind: 'analyze', picture, paths, tiles? }
//        { id, kind: 'generate', picture, paths, maxNumber, seed, tiles? }
//        { id, kind: 'layout', picture, information, tiles? }
//   tiles: { width, height } for a mosaic (every tile on its own)
//   out: { id, result } or { id, error }
import {
  analyze, generate, layoutFor, analyzeTiles, generateTiles, layoutForTiles
} from '@shared/puzzles/linelogEditor.js'

self.onmessage = ({ data }) => {
  const { id, kind, picture, paths, maxNumber, seed, information, tiles } = data
  try {
    let result
    if (kind === 'generate') {
      result = tiles ? generateTiles(picture, paths, tiles, { maxNumber, seed }) : generate(picture, paths, { maxNumber, seed })
    } else if (kind === 'layout') {
      result = tiles ? layoutForTiles(picture, information, tiles) : layoutFor(picture, information)
    } else {
      result = tiles ? analyzeTiles(picture, paths, tiles) : analyze(picture, paths)
    }
    self.postMessage({ id, result })
  } catch (error) {
    self.postMessage({ id, error: String(error) })
  }
}
