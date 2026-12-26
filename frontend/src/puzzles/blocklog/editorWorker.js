// Runs the blocklog generator off the main thread: on big pictures it takes
// several seconds, and drawing in the editor must not stutter. Messages:
//   in:  { id, kind: 'generate', picture, seed, maxArea }
//        { id, kind: 'layout', picture, information }
//        { id, kind: 'rate', information }  (difficulty score)
//   out: { id, result } or { id, error }
import { generateNumbers, layoutFor, scoreNumbers } from '@shared/puzzles/blocklogEditor.js'

self.onmessage = ({ data }) => {
  const { id, kind, picture, seed, maxArea, information } = data
  try {
    const result = kind === 'layout'
      ? layoutFor(picture, information)
      : kind === 'rate'
        ? scoreNumbers(information)
        : generateNumbers(picture, { seed, maxArea })
    self.postMessage({ id, result })
  } catch (error) {
    self.postMessage({ id, error: String(error) })
  }
}
