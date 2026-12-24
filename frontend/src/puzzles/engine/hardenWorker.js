// Runs "Eindeutig machen" and "Schwerer machen" off the main thread. A worker
// of its own (engine/useHarden.js starts one per run), so stopping just ends
// it and the editor's checks never wait for it. Messages:
//   in:  { kind: 'unique', type: 'nonogram', grid, tiles?, backgrounds? }
//        { kind: 'harden', type: 'nonogram', grid, tiles?, backgrounds?, share, guess }
//        { kind: 'harden', type: 'linelog', picture, paths, tiles? }
//        { kind: 'harden', type: 'blocklog', picture, information }
//   out: { step } for every better version, then { result } (null: not managed) or { error }
import { makeUnique, hardenNonogram, hardenLinelog, hardenBlocklog } from '@shared/puzzles/harden.js'

self.onmessage = ({ data }) => {
  const { kind, type, tiles, backgrounds, share, guess } = data
  const onStep = step => self.postMessage({ step })
  try {
    let result
    if (kind === 'unique') result = makeUnique(data.grid, { tiles, backgrounds, onStep })
    else if (type === 'linelog') result = hardenLinelog(data.picture, data.paths, { tiles, onStep })
    else if (type === 'blocklog') result = hardenBlocklog(data.picture, data.information, { onStep })
    else result = hardenNonogram(data.grid, { tiles, backgrounds, share, guess, onStep })
    self.postMessage({ result })
  } catch (error) {
    self.postMessage({ error: String(error) })
  }
}
