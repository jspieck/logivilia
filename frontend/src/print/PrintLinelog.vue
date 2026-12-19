<template>
  <svg class="print-grid" :viewBox="`0 0 ${width} ${height}`" :style="{ width: `${width * cell}mm` }"
       xmlns="http://www.w3.org/2000/svg" role="img" :aria-label="label">
    <g v-if="solution">
      <template v-for="(row, y) in solution" :key="`s${y}`">
        <template v-for="(v, x) in row" :key="`s${y}-${x}`">
          <rect v-if="v" :x="x" :y="y" width="1" height="1" :fill="fillColour(puzzle.colors, v)" />
        </template>
      </template>
    </g>
    <line v-for="x in width + 1" :key="`v${x}`" :x1="x - 1" y1="0" :x2="x - 1" :y2="height"
          :stroke="solution ? '#555566' : '#111111'" :stroke-width="lineWidth(x - 1, width) * weight" stroke-linecap="square" />
    <line v-for="y in height + 1" :key="`h${y}`" x1="0" :y1="y - 1" :x2="width" :y2="y - 1"
          :stroke="solution ? '#555566' : '#111111'" :stroke-width="lineWidth(y - 1, height) * weight" stroke-linecap="square" />
    <g font-family="'Source Sans 3', 'Source Sans Pro', Arial, sans-serif" font-weight="700"
       text-anchor="middle" dominant-baseline="central">
      <template v-for="c in numbers" :key="c.key">
        <circle v-if="multi && !solution" :cx="c.x + 0.5" :cy="c.y + 0.5" r="0.4" :fill="c.fill" />
        <text :x="c.x + 0.5" :y="c.y + 0.53" :font-size="c.n >= 10 ? 0.5 : 0.6"
              :fill="solution ? textOn(c.fill) : multi ? c.text : '#111111'">{{ c.n }}</text>
      </template>
    </g>
  </svg>
</template>

<script setup>
// A linelog for paper: the grid with its numbers (in their colour when the
// puzzle has several), or (with `solution`) the coloured result.
import { computed } from 'vue'
import { cellMm, fillColour, fillCount, textOn, lineWidth } from './printGeometry'

const props = defineProps({
  puzzle: { type: Object, required: true },
  solution: { type: Array, default: null },
  maxWidth: { type: Number, default: 186 },
  maxHeight: { type: Number, default: 200 },
  maxCell: { type: Number, default: 10 }
})

const width = computed(() => Number(props.puzzle.width) || 0)
const height = computed(() => Number(props.puzzle.height) || 0)
const multi = computed(() => fillCount(props.puzzle.colors) > 1)
const cell = computed(() => cellMm(width.value, height.value, { width: props.maxWidth, height: props.maxHeight, max: props.maxCell }))
const weight = computed(() => Math.max(1, 2.2 / cell.value))

const numbers = computed(() => {
  const list = []
  const info = props.puzzle.information || []
  const colours = props.puzzle.informationColors || []
  info.forEach((row, y) => row.forEach((value, x) => {
    const n = Number(value)
    if (!n) return
    const fill = fillColour(props.puzzle.colors, Number(colours[y]?.[x]) || Number(props.solution?.[y]?.[x]) || 1)
    list.push({ x, y, n, fill, text: textOn(fill), key: `${x}-${y}` })
  }))
  return list
})

const label = computed(() => `${width.value} × ${height.value}`)
</script>
