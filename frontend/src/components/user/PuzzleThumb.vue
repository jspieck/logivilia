<template>
  <div class="thumb" :style="{ '--thumb-bg': colors.soft, '--thumb-cell': colors.cell }" aria-hidden="true">
    <img v-if="puzzle.image" :src="puzzle.image" alt="" loading="lazy" />
    <div v-else class="thumb-grid" :style="{ gridTemplateColumns: `repeat(${size.cols}, ${cell}px)` }">
      <span v-for="n in size.cols * size.rows" :key="n"></span>
    </div>
  </div>
</template>

<script setup>
// Small picture of a puzzle for lists: the logic puzzle's image, else an
// empty grid in the puzzle's shape and type colour. Never the solution –
// it would give the puzzle away.
import { computed } from 'vue'
import { TYPE_COLORS } from '@/puzzles/typeColors'

const props = defineProps({
  puzzle: { type: Object, required: true }
})

const MAX_CELLS = 10

const size = computed(() => {
  const { width, height } = props.puzzle
  if (!width || !height) return { cols: 5, rows: 4 }
  const scale = Math.min(1, MAX_CELLS / Math.max(width, height))
  return { cols: Math.max(1, Math.round(width * scale)), rows: Math.max(1, Math.round(height * scale)) }
})

// Fits into the 110 px high box (with some air) and never gets huge.
const cell = computed(() => Math.max(4, Math.min(14, Math.floor(86 / size.value.rows) - 2)))

const colors = computed(() => {
  const type = TYPE_COLORS[props.puzzle.type] || TYPE_COLORS.logical
  return { soft: type.soft, cell: type.main }
})
</script>

<style lang="scss" scoped>
.thumb {
  height: 110px;
  background: var(--thumb-bg);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;

  img { width: 100%; height: 100%; object-fit: cover; }
}

.thumb-grid {
  display: grid;
  gap: 2px;

  span {
    aspect-ratio: 1;
    border-radius: 2px;
    background: var(--lv-surface, #ffffff);
    opacity: 0.8;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--thumb-cell) 25%, transparent);
  }
}
</style>
