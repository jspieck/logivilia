<template>
  <div class="solution-picture" data-testid="solution-picture">
    <p v-if="error" class="error-text">{{ error }}</p>
    <p v-else-if="!source" class="muted">{{ t('common.loading') }}</p>
    <canvas
      v-else ref="canvas" class="picture" role="img" :aria-label="t('review.picture.label')"
      :width="width" :height="height" :style="{ width: `${width * cell}px` }"
    ></canvas>
  </div>
</template>

<script setup>
// The finished picture of a linelog or blocklog (mosaics too: the whole
// picture), without numbers, paths or grid lines, for the Admin's review.
// It needs the stored solution, which the API gives only to Admins and the
// author (GET /puzzles/:id/source).

import { ref, computed, onMounted, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '@/i18n'
import PuzzleService from '@/services/PuzzleService'

const props = defineProps({
  puzzleId: { type: Number, required: true }
})

// Longest side on screen; narrow screens scale it down (CSS).
const MAX_SIDE = 520
const MAX_CELL = 20

const { t } = useI18n()
const source = ref(null)
const error = ref('')
const canvas = ref(null)

const width = computed(() => Number(source.value.width))
const height = computed(() => Number(source.value.height))
const cell = computed(() => Math.max(1, Math.min(MAX_CELL, Math.floor(MAX_SIDE / Math.max(width.value, height.value)))))

// One canvas pixel per cell, enlarged by CSS: no seams between the cells.
// In `solution`, 0 is the background (last colour) and k is colors[k - 1].
function draw () {
  const { colors, solution } = source.value
  const ctx = canvas.value.getContext('2d')
  solution.forEach((row, y) => row.forEach((value, x) => {
    ctx.fillStyle = Number(value) === 0 ? colors[colors.length - 1] : colors[Number(value) - 1]
    ctx.fillRect(x, y, 1, 1)
  }))
}

onMounted(async () => {
  try {
    source.value = (await PuzzleService.source(props.puzzleId)).data
  } catch (err) {
    error.value = apiErrorMessage(err)
    return
  }
  await nextTick()
  if (canvas.value) draw()
})
</script>

<style lang="scss" scoped>
.solution-picture { margin: 12px 0; }

.picture {
  display: block;
  max-width: 100%;
  height: auto;
  image-rendering: pixelated;
  outline: 1px solid var(--lv-border-strong, #d1d5db);
}

.muted { color: var(--lv-muted, #6b7280); }
.error-text { color: var(--lv-danger-text, #b91c1c); }
</style>
