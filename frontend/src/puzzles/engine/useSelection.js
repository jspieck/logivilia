// Selecting cells in the editors: the tools "Auswahl" (rectangle) and
// "Zauberstab" (connected area), moving a selection by dragging it, and what
// SelectionBar.vue offers for it. Logic: shared/puzzles/gridSelection.js.
//
//   const selection = useSelection({ grid, tool, enabled, commit })
//   commit(grid, move)  move: { selected, moved, map, copy } when cells moved
//                       (a linelog moves its paths along), else undefined
//
// The editor passes pointer events on while selection.active is true, shows
// selection.preview (a grid, or null) instead of its own grid, and draws
// selection.outline(cellSize).

import { ref, shallowRef, computed, watch } from 'vue'
import { rectCells } from '@shared/puzzles/nonogramEditor.js'
import {
  connectedCells, sameColourCells, invertCells, recolourCells, transformCells, cellMaps, outlineOf
} from '@shared/puzzles/gridSelection.js'

export const SELECTION_TOOLS = [
  { id: 'select', label: 'editor.tools.select', icon: 'scan-outline', title: 'editor.tools.selectTitle' },
  { id: 'wand', label: 'editor.tools.wand', icon: 'color-wand-outline', title: 'editor.tools.wandTitle' }
]
const isSelectionTool = id => SELECTION_TOOLS.some(t => t.id === id)

export function useSelection ({ grid, tool, commit, enabled = () => true }) {
  const cells = shallowRef(new Set())
  const dragged = shallowRef(null) // { grid, selected } while a selection moves
  const adding = ref(false) // like holding Shift, for touch screens
  const clipboard = shallowRef(null)
  const width = computed(() => grid.value[0]?.length || 0)
  const active = computed(() => isSelectionTool(tool.value))
  const count = computed(() => cells.value.size)
  let drag = null

  const indexOf = ({ x, y }) => y * width.value + x
  const clear = () => { cells.value = new Set(); adding.value = false }
  watch(() => `${width.value}x${grid.value.length}`, clear)
  watch(active, (on) => { if (!on) clear() })

  // ---- pointer -------------------------------------------------------------

  const combine = (base, picked, mode) => {
    if (mode === 'new') return picked
    const next = new Set(base)
    for (const i of picked) mode === 'remove' ? next.delete(i) : next.add(i)
    return next
  }

  function start (pos, event) {
    const mode = event.altKey ? 'remove' : event.shiftKey || adding.value ? 'add' : 'new'
    if (tool.value === 'wand') {
      cells.value = combine(cells.value, connectedCells(grid.value, pos.x, pos.y), mode)
      drag = null
      return
    }
    drag = { from: pos, mode, base: cells.value, moving: mode === 'new' && cells.value.has(indexOf(pos)), map: null }
    if (!drag.moving) move(pos)
  }

  function move (pos) {
    if (!drag) return
    if (drag.moving) {
      drag.map = cellMaps.shift(pos.x - drag.from.x, pos.y - drag.from.y)
      dragged.value = transformCells(grid.value, drag.base, drag.map)
      return
    }
    drag.size = Math.max(drag.size || 0, Math.abs(pos.x - drag.from.x) + Math.abs(pos.y - drag.from.y))
    cells.value = combine(drag.base, new Set(rectCells(drag.from, pos).map(indexOf)), drag.mode)
  }

  function end () {
    const done = drag
    const result = dragged.value
    drag = null
    dragged.value = null
    if (!done) return
    if (done.moving) {
      if (result) take(result, done.map)
    } else if (done.mode === 'new' && !done.size && done.base.size) {
      clear() // a click beside the selection lets go of it
    }
  }

  // ---- actions -------------------------------------------------------------

  function take (result, map, copy = false) {
    const selected = cells.value
    cells.value = result.selected
    commit(result.grid, { selected, moved: result.selected, map, copy })
  }
  const transform = (map, options) => take(transformCells(grid.value, cells.value, map, options), map, options?.copy)

  const actions = {
    // The copy lands two cells further down and right, or up and left at the edge.
    duplicate () {
      const xs = [...cells.value].map(i => i % width.value)
      const ys = [...cells.value].map(i => Math.floor(i / width.value))
      const dx = Math.max(...xs) + 2 < width.value ? 2 : -Math.min(2, Math.min(...xs))
      const dy = Math.max(...ys) + 2 < grid.value.length ? 2 : -Math.min(2, Math.min(...ys))
      transform(cellMaps.shift(dx, dy), { copy: true })
    },
    flip: () => transform(cellMaps.flip(grid.value, cells.value)),
    rotate: () => transform(cellMaps.rotate(grid.value, cells.value)),
    sameColour () { cells.value = sameColourCells(grid.value, cells.value) },
    invert () { cells.value = invertCells(grid.value, cells.value) },
    erase: () => recolour(0),
    clear
  }

  function recolour (value) {
    if (cells.value.size) commit(recolourCells(grid.value, cells.value, value))
  }
  function copy () {
    clipboard.value = [...cells.value].map(i => {
      const x = i % width.value
      const y = Math.floor(i / width.value)
      return { x, y, value: grid.value[y][x] }
    })
  }
  function paste () {
    if (!clipboard.value) return
    const next = grid.value.map(row => [...row])
    const pasted = new Set()
    for (const { x, y, value } of clipboard.value) {
      if (next[y]?.[x] === undefined) continue // copied before the grid got smaller
      next[y][x] = value
      pasted.add(indexOf({ x, y }))
    }
    tool.value = 'select'
    commit(next)
    // After the tool change has been seen, or it would clear the selection.
    cells.value = pasted
  }

  const ARROWS = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }

  /** Handles a key press; true if it was one of the selection's. */
  function onKey (event) {
    if (!enabled()) return false
    const ctrl = event.ctrlKey || event.metaKey
    const key = event.key.toLowerCase()
    const any = cells.value.size > 0
    let run = null
    if (ctrl && key === 'a') run = () => { tool.value = 'select'; cells.value = new Set(grid.value.flat().keys()) }
    else if (ctrl && key === 'v' && clipboard.value) run = paste
    else if (ctrl && key === 'c' && any) run = copy
    else if (ctrl && key === 'x' && any) run = () => { copy(); recolour(0) }
    else if (!ctrl && any && (key === 'delete' || key === 'backspace')) run = () => recolour(0)
    else if (!ctrl && any && key === 'escape') run = clear
    else if (!ctrl && any && ARROWS[key]) run = () => transform(cellMaps.shift(...ARROWS[key]))
    if (!run) return false
    event.preventDefault()
    run()
    return true
  }

  return {
    cells,
    count,
    active,
    adding,
    toggleAdding: () => { adding.value = !adding.value },
    preview: computed(() => dragged.value?.grid || null),
    outline: size => outlineOf(dragged.value?.selected || cells.value, width.value, size),
    start,
    move,
    end,
    actions,
    recolour,
    clear,
    onKey
  }
}
