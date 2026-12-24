// "Eindeutig machen" and "Schwerer machen" for an editor or the Bildstudio
// (shared/puzzles/harden.js, in engine/hardenWorker.js).
//
//   const harden = useHarden({ key, apply })
//   key():        a string for the current draft; a result for a draft that
//                 has changed meanwhile is dropped
//   apply(step):  takes the new version over (grid, paths or numbers)
//
//   harden.run({ kind, type, ... })   starts (see hardenWorker.js)
//   harden.stop()                     ends "harden" with the best so far
//   harden.busy                       '', 'unique' or 'harden'
//   harden.live                       the best version while running, or null
//   harden.outcome                    { kind, ok, from, to, changed, before }, until the draft changes

import { ref, shallowRef, computed, onBeforeUnmount } from 'vue'

export function useHarden ({ key, apply }) {
  const busy = ref('')
  const live = shallowRef(null)
  const last = shallowRef(null)
  let worker = null
  let job = null

  function end () {
    worker?.terminate()
    worker = null
    busy.value = ''
    live.value = null
  }

  function finish (result) {
    const { message, startKey } = job
    end()
    if (key() !== startKey) return
    const better = !!result && (message.kind === 'unique' || result.score > result.before)
    if (better) apply(result)
    last.value = {
      key: key(),
      kind: message.kind,
      ok: better,
      from: result?.before ?? null,
      to: result?.score ?? null,
      changed: result?.changed ?? 0,
      before: better ? message.grid || null : null
    }
  }

  function run (message) {
    end()
    last.value = null
    // Plain copies: a reactive proxy cannot be sent to a worker.
    const plain = JSON.parse(JSON.stringify(message))
    job = { message: plain, startKey: key() }
    busy.value = message.kind
    worker = new Worker(new URL('./hardenWorker.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      if (data.step) live.value = data.step
      else finish(data.error ? null : data.result)
    }
    worker.onerror = () => finish(null)
    worker.postMessage(plain)
  }

  function stop () {
    if (!busy.value) return
    const best = live.value
    const { message } = job
    finish(best && message.grid && best.grid
      ? { ...best, changed: best.grid.reduce((sum, row, y) => sum + row.filter((v, x) => v !== message.grid[y][x]).length, 0) }
      : best)
  }

  onBeforeUnmount(end)

  const outcome = computed(() => (last.value && last.value.key === key() ? last.value : null))
  return { busy, live, outcome, run, stop, cancel: end }
}
