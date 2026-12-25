// The drawing grid of the editors: its lines, the cell under the mouse and
// the small label beside it. Pointer input itself: useGridPointer.js.
//
//   const { hover, dragText, gridLines, labelAt, withHover } = useEditorGrid({ cell, width, height })
//   const gridHandlers = withHover(pointer)

import { ref, computed } from 'vue'

export function useEditorGrid ({ cell, width, height }) {
  const hover = ref(null) // { x, y } or null
  const dragText = ref('') // size of the rectangle being drawn

  const gridLines = computed(() => {
    const w = width.value * cell.value
    const h = height.value * cell.value
    let thin = ''
    let thick = ''
    for (let x = 0; x <= width.value; x++) {
      const d = `M ${x * cell.value} 0 V ${h} `
      if (x % 5 === 0 || x === width.value) thick += d; else thin += d
    }
    for (let y = 0; y <= height.value; y++) {
      const d = `M 0 ${y * cell.value} H ${w} `
      if (y % 5 === 0 || y === height.value) thick += d; else thin += d
    }
    return { thin, thick }
  })

  /**
   * Transform of the label for a cell: above it, and never past the grid's
   * edges. Inside a nested <svg> a label that sticks out would move the
   * box that pointer positions are measured from: the cell under the mouse
   * changes, the label moves, and so on (it flickered in the first column).
   */
  const LABEL_HALF = 30
  function labelAt ({ x, y }) {
    const middle = (x + 0.5) * cell.value
    const last = Math.max(LABEL_HALF, width.value * cell.value - LABEL_HALF)
    return `translate(${Math.min(last, Math.max(LABEL_HALF, middle))}, ${Math.max(y * cell.value - 12, 12)})`
  }

  function cellAt (event) {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.floor((event.clientX - rect.left) / cell.value)
    const y = Math.floor((event.clientY - rect.top) / cell.value)
    return x >= 0 && y >= 0 && x < width.value && y < height.value ? { x, y } : null
  }

  const withHover = pointer => ({
    ...pointer.handlers,
    pointermove (event) {
      if (!pointer.active.value && event.pointerType === 'mouse') hover.value = cellAt(event)
      pointer.handlers.pointermove(event)
    },
    pointerleave () { if (!pointer.active.value) hover.value = null }
  })

  return { hover, dragText, gridLines, labelAt, withHover }
}
