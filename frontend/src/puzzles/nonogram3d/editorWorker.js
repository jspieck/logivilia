// Chooses and rates the clues of a 3D nonogram off the main thread, so drawing
// never stutters (shared/puzzles/nonogram3dEditor.js). Messages:
//   in:  { id, kind: 'choose', model, seed, keep }
//        { id, kind: 'rate', model, shown }
//        { id, kind: 'fixes', model, cells }
//   out: { id, result } or { id, error }
import { chooseClues, rateClues, suggestFixes } from '@shared/puzzles/nonogram3dEditor.js'

self.onmessage = ({ data }) => {
  const { id, kind, model } = data
  try {
    const result = kind === 'fixes'
      ? suggestFixes(model, data.cells)
      : kind === 'rate' ? rateClues(model, data.shown) : chooseClues(model, { seed: data.seed, keep: data.keep })
    self.postMessage({ id, result })
  } catch (error) {
    self.postMessage({ id, error: String(error) })
  }
}
