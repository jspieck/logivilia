<template>
  <!-- Column clues, under the site header while the real ones are out of view -->
  <div v-if="view.columns" class="pinned-columns" :style="{ top: `${view.top}px`, left: `${view.areaLeft}px`, width: `${view.areaWidth}px` }">
    <svg :width="view.areaWidth" :height="columnHeight" :style="{ '--cell': `${cell}px` }">
      <rect :width="view.areaWidth" :height="columnHeight" class="pin-bg" />
      <g :transform="`translate(${view.gridX}, 0)`">
        <g v-for="line in columnLines" :key="line.index" :transform="`translate(${line.index * cell}, 0)`">
          <rect :width="cell" :height="columnHeight" class="clue-bg" :class="lineClass('column', line.index)" />
          <g v-for="(i, k) in line.shown" :key="i" class="clue" :transform="`translate(0, ${columnHeight - 2 - (line.shown.length - k) * cell})`"
             @click="emit('pick', 'column', line.index, i)" @contextmenu.prevent="emit('cross', 'column', line.index, i)">
            <rect v-if="multiColour" :width="cell - 2" :height="cell - 2" x="1" y="1" rx="3" :fill="colourOf(line.clues[i][0])" />
            <rect v-else :width="cell" :height="cell" fill="transparent" style="stroke: none" />
            <text :x="cell / 2" :y="cell / 2 + 1" :style="multiColour ? { fill: textColourOf(line.clues[i][0]) } : null">{{ line.clues[i][1] }}</text>
          </g>
          <!-- More open numbers above / below the ones shown -->
          <path v-if="line.before" class="more" :d="dots(cell / 2, columnHeight - 5 - line.shown.length * cell, true)" />
          <path v-if="line.after" class="more" :d="dots(cell / 2, columnHeight - 2.5, true)" />
          <path v-if="line.index % 5 === 0" :d="`M0 0V${columnHeight}`" class="clue-lines" />
        </g>
      </g>
      <rect v-if="view.rows" :width="rowWidth" :height="columnHeight" class="pin-bg" />
      <path :d="`M0 ${columnHeight - 0.5}H${view.areaWidth}`" class="pin-edge" />
    </svg>
  </div>

  <!-- Row clues, at the left edge of the scrolling grid area -->
  <div v-if="view.rows" class="pinned-rows">
    <div :style="{ top: `${gridTop}px` }">
      <svg :width="rowWidth" :height="height * cell" :style="{ '--cell': `${cell}px` }">
        <rect :width="rowWidth" :height="height * cell" class="pin-bg" />
        <g v-for="line in rowLines" :key="line.index" :transform="`translate(0, ${line.index * cell})`">
          <rect :width="rowWidth" :height="cell" class="clue-bg" :class="lineClass('row', line.index)" />
          <g v-for="(i, k) in line.shown" :key="i" class="clue" :transform="`translate(${rowWidth - 4 - (line.shown.length - k) * cell}, 0)`"
             @click="emit('pick', 'row', line.index, i)" @contextmenu.prevent="emit('cross', 'row', line.index, i)">
            <rect v-if="multiColour" :width="cell - 2" :height="cell - 2" x="1" y="1" rx="3" :fill="colourOf(line.clues[i][0])" />
            <rect v-else :width="cell" :height="cell" fill="transparent" style="stroke: none" />
            <text :x="cell / 2" :y="cell / 2 + 1" :style="multiColour ? { fill: textColourOf(line.clues[i][0]) } : null">{{ line.clues[i][1] }}</text>
          </g>
          <path v-if="line.before" class="more" :d="dots(rowWidth - 7 - line.shown.length * cell, cell / 2, false)" />
          <path v-if="line.after" class="more" :d="dots(rowWidth - 2.5, cell / 2, false)" />
          <path v-if="line.index % 5 === 0" :d="`M0 0H${rowWidth}`" class="clue-lines" />
        </g>
        <path :d="`M${rowWidth - 0.5} 0V${height * cell}`" class="pin-edge" />
      </svg>
    </div>
  </div>
</template>

<script setup>
// The clues of a nonogram that is scrolled so far that the real ones are out
// of view: up to three numbers per line at the top and left edge, those that
// matter for the part in view (relevantClues in shared/puzzles/nonogramPlay.js).
// Small dots stand for further open numbers.
//
// A component of its own, so scrolling re-renders only this and not the board.
// The columns are position: fixed and the rows position: sticky, so neither
// trembles while the page scrolls.
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { relevantClues } from '@shared/puzzles/nonogramPlay.js'

const MAX = 3

const props = defineProps({
  rowClues: { type: Array, required: true },
  columnClues: { type: Array, required: true },
  cell: { type: Number, required: true },
  // Height of the real column clues: where the grid begins inside `area`.
  gridTop: { type: Number, required: true },
  multiColour: { type: Boolean, default: false },
  expanded: { type: Boolean, default: false },
  // The grid's <svg> and the box it scrolls in.
  grid: { type: Object, default: null },
  area: { type: Object, default: null },
  colourOf: { type: Function, required: true },
  textColourOf: { type: Function, required: true },
  // (axis, index, i) => is this clue crossed off?
  isDone: { type: Function, required: true },
  lineClass: { type: Function, required: true }
})
const emit = defineEmits(['pick', 'cross'])

const width = computed(() => props.columnClues.length)
const height = computed(() => props.rowClues.length)
const slots = lines => Math.min(MAX, Math.max(1, ...lines.map(c => c.length)))
const columnHeight = computed(() => slots(props.columnClues) * props.cell + 7)
const rowWidth = computed(() => slots(props.rowClues) * props.cell + 9)

const hidden = { rows: false, columns: false, top: 0, areaLeft: 0, areaWidth: 0, gridX: 0, fromX: 0, toX: 0, fromY: 0, toY: 0 }
const view = ref(hidden)

function measure () {
  const grid = props.grid?.getBoundingClientRect()
  const area = props.area?.getBoundingClientRect()
  if (!grid || !area) { view.value = hidden; return }
  const { cell } = props
  // The large view covers the site header; elsewhere it stays on top.
  const header = props.expanded ? null : document.querySelector('#mainContainer > .header')
  const top = Math.max(0, header?.getBoundingClientRect().bottom || 0)
  const h = columnHeight.value
  const w = rowWidth.value
  const right = area.left + props.area.clientWidth
  const rows = grid.left < area.left + w - 5
  const columns = grid.top < top + h - 3 && grid.bottom > top + h + cell
  const cellAt = (px, start, count) => Math.min(Math.max(Math.floor((px - start) / cell), 0), count - 1)
  view.value = {
    rows,
    columns,
    top,
    areaLeft: area.left,
    areaWidth: props.area.clientWidth,
    gridX: grid.left - area.left,
    // The cells in view, to pick the numbers that matter there.
    fromX: cellAt(area.left + (rows ? w : 0), grid.left, width.value),
    toX: cellAt(right - 1, grid.left, width.value),
    fromY: cellAt(top + (columns ? h : 0), grid.top, height.value),
    toY: cellAt(window.innerHeight - 1, grid.top, height.value)
  }
}

const pick = (axis, clues, index, length, from, to) => ({
  index, clues, ...relevantClues(clues, clues.map((_, i) => props.isDone(axis, index, i)), length, from, to, MAX)
})
const columnLines = computed(() => (view.value.columns
  ? props.columnClues.map((clues, x) => pick('column', clues, x, height.value, view.value.fromY, view.value.toY))
  : []))
const rowLines = computed(() => (view.value.rows
  ? props.rowClues.map((clues, y) => pick('row', clues, y, width.value, view.value.fromX, view.value.toX))
  : []))

const dots = (x, y, across) => [-4, 0, 4].map(d => `M${x + (across ? d : 0)} ${y + (across ? 0 : d)}h0`).join('')

let frame = 0
const schedule = () => {
  if (!frame) frame = requestAnimationFrame(() => { frame = 0; measure() })
}
watch(() => [props.cell, props.gridTop, props.expanded, props.grid, props.area], () => nextTick(schedule))

// Also when something above the board changes its height, without any scroll.
const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule)
onMounted(() => {
  // Capture: scroll events of the grid area and the large view don't bubble.
  window.addEventListener('scroll', schedule, { capture: true, passive: true })
  window.addEventListener('resize', schedule)
  resize?.observe(document.body)
  schedule()
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', schedule, { capture: true })
  window.removeEventListener('resize', schedule)
  resize?.disconnect()
  cancelAnimationFrame(frame)
})
</script>

<style lang="scss" scoped>
@import './clue.scss';

.pinned-columns {
  position: fixed;
  z-index: 10;
  overflow: hidden;
  box-shadow: 0 3px 6px rgba(0, 0, 0, 0.12);
}

// Sticks to the left edge of the scrolling area and takes no room itself.
.pinned-rows {
  position: sticky;
  left: 0;
  z-index: 2;
  width: 0;
  height: 0;

  > div { position: absolute; left: 0; }
}

svg {
  display: block;
  font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
  user-select: none;
  -webkit-user-select: none;
}

.pin-bg { fill: var(--clue-bg); }
.pin-edge { stroke: var(--line-strong); stroke-width: 1; fill: none; }
.more { stroke: var(--clue-text); stroke-width: 2; stroke-linecap: round; opacity: 0.55; pointer-events: none; }
</style>
