<template>
  <svg class="print-grid" :viewBox="`0 0 ${cols} ${rows}`" :style="{ width: `${cols * cell}mm` }"
       xmlns="http://www.w3.org/2000/svg" role="img" :aria-label="label">
    <template v-if="!solution">
      <!-- Clue areas: a light tint, lines continued from the grid. -->
      <rect :x="left" y="0" :width="width" :height="top" fill="#f3f3f7" />
      <rect x="0" :y="top" :width="left" :height="height" fill="#f3f3f7" />
      <line v-for="x in width - 1" :key="`cv${x}`" :x1="left + x" y1="0" :x2="left + x" :y2="top"
            stroke="#cfcfdb" :stroke-width="x % 5 === 0 ? 0.05 : 0.02" />
      <line v-for="y in height - 1" :key="`ch${y}`" x1="0" :y1="top + y" :x2="left" :y2="top + y"
            stroke="#cfcfdb" :stroke-width="y % 5 === 0 ? 0.05 : 0.02" />
      <g class="clues" font-family="'Source Sans 3', 'Source Sans Pro', Arial, sans-serif" font-weight="600"
         text-anchor="middle" dominant-baseline="central">
        <template v-for="clue in clueCells" :key="clue.key">
          <rect v-if="multi" :x="clue.x + 0.08" :y="clue.y + 0.08" width="0.84" height="0.84" rx="0.12" :fill="clue.fill" />
          <text :x="clue.x + 0.5" :y="clue.y + 0.53" :font-size="clue.n >= 10 ? 0.5 : 0.62" :fill="multi ? clue.text : '#111111'">{{ clue.n }}</text>
        </template>
      </g>
    </template>
    <g v-else>
      <template v-for="(row, y) in solution" :key="`s${y}`">
        <template v-for="(v, x) in row" :key="`s${y}-${x}`">
          <rect v-if="v" :x="x" :y="y" width="1" height="1" :fill="fillColour(puzzle.colors, v)" />
        </template>
      </template>
    </g>
    <line v-for="x in width + 1" :key="`v${x}`" :x1="left + x - 1" :y1="top" :x2="left + x - 1" :y2="top + height"
          :stroke="lineColour" :stroke-width="lineWidth(x - 1, width) * weight" stroke-linecap="square" />
    <line v-for="y in height + 1" :key="`h${y}`" :x1="left" :y1="top + y - 1" :x2="left + width" :y2="top + y - 1"
          :stroke="lineColour" :stroke-width="lineWidth(y - 1, height) * weight" stroke-linecap="square" />
  </svg>
</template>

<script setup>
// A nonogram for paper: the empty grid with its row and column clues, or
// (with `solution`) the finished picture, small, for the solution pages.
import { computed } from 'vue'
import { cellMm, fillColour, fillCount, textOn, lineWidth } from './printGeometry'

const props = defineProps({
  puzzle: { type: Object, required: true },
  // Grid of colour indices; draws the solution instead of the puzzle.
  solution: { type: Array, default: null },
  // Area the drawing must fit, in mm.
  maxWidth: { type: Number, default: 186 },
  maxHeight: { type: Number, default: 200 },
  maxCell: { type: Number, default: 9 }
})

const width = computed(() => Number(props.puzzle.width) || props.solution?.[0]?.length || 0)
const height = computed(() => Number(props.puzzle.height) || props.solution?.length || 0)
const rowClues = computed(() => props.puzzle.rowClues || [])
const columnClues = computed(() => props.puzzle.columnClues || [])
const multi = computed(() => fillCount(props.puzzle.colors) > 1)

const left = computed(() => (props.solution ? 0 : Math.max(1, ...rowClues.value.map(c => c.length))))
const top = computed(() => (props.solution ? 0 : Math.max(1, ...columnClues.value.map(c => c.length))))
const cols = computed(() => left.value + width.value)
const rows = computed(() => top.value + height.value)
const cell = computed(() => cellMm(cols.value, rows.value, { width: props.maxWidth, height: props.maxHeight, max: props.maxCell }))

// Thin lines stay visible on paper when the cells get small.
const weight = computed(() => Math.max(1, 2.2 / cell.value))
const lineColour = computed(() => (props.solution ? '#555566' : '#111111'))

const clueCells = computed(() => {
  const list = []
  const add = (x, y, [colour, n], key) => {
    const fill = fillColour(props.puzzle.colors, colour)
    list.push({ x, y, n, fill, text: textOn(fill), key })
  }
  rowClues.value.forEach((clues, y) => clues.forEach((clue, i) =>
    add(left.value - clues.length + i, top.value + y, clue, `r${y}-${i}`)))
  columnClues.value.forEach((clues, x) => clues.forEach((clue, i) =>
    add(left.value + x, top.value - clues.length + i, clue, `c${x}-${i}`)))
  return list
})

const label = computed(() => `${width.value} × ${height.value}`)
</script>
