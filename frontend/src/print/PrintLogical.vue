<template>
  <div class="print-logical">
    <template v-if="!solution">
      <p v-if="view.description" class="pl-description">{{ view.description }}</p>
      <ol class="pl-clues" :class="{ 'is-two-col': twoColumns }">
        <li v-for="(clue, i) in view.clues || []" :key="i">{{ clue }}</li>
      </ol>
      <p v-if="view.question" class="pl-question"><strong>{{ t('print.question') }}:</strong> {{ view.question }}</p>

      <div class="pl-work">
        <svg class="print-grid pl-grid" :viewBox="`0 0 ${W} ${H}`" :style="{ width: `${W * cell}mm` }"
             xmlns="http://www.w3.org/2000/svg" role="img" :aria-label="t('print.grid')"
             font-family="'Source Sans 3', 'Source Sans Pro', Arial, sans-serif">
          <!-- Category names and values, top and left. -->
          <g fill="#111111">
            <text v-for="c in blocks" :key="`ct${c}`" :x="gx + c * m + m / 2" y="0.55" text-anchor="middle"
                  dominant-baseline="central" font-weight="700" :font-size="nameSize(colAttr(c))">{{ attrs[colAttr(c)].name }}</text>
            <template v-for="c in blocks" :key="`cv${c}`">
              <text v-for="(value, i) in attrs[colAttr(c)].values" :key="i"
                    :transform="`translate(${gx + c * m + i + 0.5} ${gy - 0.2}) rotate(-90)`"
                    dominant-baseline="central" font-size="0.55">{{ value }}</text>
            </template>
            <text v-for="r in blocks" :key="`rt${r}`" :transform="`translate(0.55 ${gy + r * m + m / 2}) rotate(-90)`"
                  text-anchor="middle" dominant-baseline="central" font-weight="700" :font-size="nameSize(rowAttr(r))">{{ attrs[rowAttr(r)].name }}</text>
            <template v-for="r in blocks" :key="`rv${r}`">
              <text v-for="(value, i) in attrs[rowAttr(r)].values" :key="i" :x="gx - 0.2" :y="gy + r * m + i + 0.5"
                    text-anchor="end" dominant-baseline="central" font-size="0.55">{{ value }}</text>
            </template>
          </g>
          <!-- The staircase of blocks: every pair of categories meets once. -->
          <template v-for="r in blocks" :key="`b${r}`">
            <template v-for="c in blocks" :key="`b${r}-${c}`">
              <g v-if="r + c < B">
                <rect :x="gx + c * m" :y="gy + r * m" :width="m" :height="m" fill="#ffffff" />
                <line v-for="i in m - 1" :key="`v${i}`" :x1="gx + c * m + i" :y1="gy + r * m" :x2="gx + c * m + i" :y2="gy + (r + 1) * m"
                      stroke="#777788" stroke-width="0.03" />
                <line v-for="i in m - 1" :key="`h${i}`" :x1="gx + c * m" :y1="gy + r * m + i" :x2="gx + (c + 1) * m" :y2="gy + r * m + i"
                      stroke="#777788" stroke-width="0.03" />
                <rect :x="gx + c * m" :y="gy + r * m" :width="m" :height="m" fill="none" stroke="#111111" stroke-width="0.08" />
              </g>
            </template>
          </template>
        </svg>
      </div>
    </template>

    <table class="pl-table" :class="{ 'is-solution': solution }">
      <thead>
        <tr><th v-for="(a, j) in attrs" :key="j">{{ a.name }}</th></tr>
      </thead>
      <tbody>
        <tr v-for="(row, i) in tableRows" :key="i">
          <td v-for="(cellValue, j) in row" :key="j" :class="{ 'is-given': j === 0 }">{{ cellValue }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
// A logic puzzle for paper: story, clues and question, the helper grid
// (the same staircase as on screen, see @shared/puzzles/logicalGrid.js) and
// the answer table. With `solution`, only the filled-in table.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { localizeLogical } from '@shared/puzzles/logicalTranslation.js'
import { gridGeometry } from '@shared/puzzles/logicalGrid.js'
import { cellMm } from './printGeometry'

const props = defineProps({
  puzzle: { type: Object, required: true },
  // Rows of the stored solution (German values); draws the solved table.
  solution: { type: Array, default: null },
  maxWidth: { type: Number, default: 186 },
  maxHeight: { type: Number, default: 130 }
})

const { t, locale } = useI18n()
const localized = computed(() => localizeLogical(props.puzzle, locale.value))
const view = computed(() => localized.value.puzzle)
const attrs = computed(() => view.value.attributes || [])

const n = computed(() => attrs.value.length)
const m = computed(() => attrs.value[0]?.values?.length || 0)
const geo = computed(() => gridGeometry(n.value, m.value))
const B = computed(() => geo.value.blocks)
const blocks = computed(() => Array.from({ length: B.value }, (_, i) => i))
const colAttr = c => geo.value.colAttr(c)
const rowAttr = r => geo.value.rowAttr(r)

// Label space in cell units, from the longest value (about 0.3 units per
// character at font size 0.55).
const labelUnits = list => 0.6 + 0.3 * Math.max(1, ...list.map(v => String(v).length))
const leftValues = computed(() => blocks.value.flatMap(r => attrs.value[rowAttr(r)].values))
const topValues = computed(() => blocks.value.flatMap(c => attrs.value[colAttr(c)].values))
const gx = computed(() => 1.1 + labelUnits(leftValues.value))
const gy = computed(() => 1.1 + labelUnits(topValues.value))
const W = computed(() => gx.value + B.value * m.value + 0.1)
const H = computed(() => gy.value + B.value * m.value + 0.1)
const cell = computed(() => cellMm(W.value, H.value, { width: props.maxWidth, height: props.maxHeight, max: 5.4 }))

// A category name must fit across its block (m units).
const nameSize = attr => Math.min(0.6, (m.value * 0.95) / (0.55 * Math.max(String(attrs.value[attr]?.name || '').length, 1)))

const twoColumns = computed(() => {
  const clues = view.value.clues || []
  return clues.length > 6 && clues.every(c => c.length < 140)
})

// The answer table: the first category is given, the rest empty (or solved).
const tableRows = computed(() => {
  const first = attrs.value[0]?.values || []
  const original = props.puzzle.attributes?.[0]?.values || first
  return first.map((value, i) => {
    if (!props.solution) return [value, ...attrs.value.slice(1).map(() => '')]
    const row = props.solution.find(r => String(r[0]) === String(original[i])) || []
    return [value, ...attrs.value.slice(1).map((_, j) => localized.value.fromCanonical(j + 1, row[j + 1]) ?? '')]
  })
})
</script>

<style lang="scss" scoped>
.print-logical {
  font-size: 10pt;
  line-height: 1.38;
}

.pl-description {
  white-space: pre-line;
  margin: 0 0 3mm;
}

.pl-clues {
  margin: 0 0 3mm 5mm;
  padding: 0;

  li { margin-bottom: 1mm; break-inside: avoid; }

  &.is-two-col { columns: 2; column-gap: 8mm; }
}

.pl-question { margin: 0 0 4mm; }

.pl-work {
  display: flex;
  justify-content: center;
  margin-bottom: 4mm;
  break-inside: avoid;
}

.pl-table {
  border-collapse: collapse;
  margin: 0 auto;
  min-width: 60%;
  break-inside: avoid;

  th, td {
    border: 0.3mm solid #111111;
    padding: 1mm 3mm;
    text-align: left;
    min-width: 25mm;
    height: 6.8mm;
  }

  th { background: #eeeef4; font-weight: 700; }

  td.is-given { font-weight: 600; background: #f7f7fa; }

  &.is-solution {
    min-width: 0;
    font-size: 9pt;

    th, td { padding: 0.8mm 2mm; height: auto; min-width: 0; }
  }
}
</style>
