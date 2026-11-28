<template>
  <div class="loading-blocks" role="status" aria-live="polite" aria-busy="true">
    <span class="loading-text">{{ t('common.loading') }}</span>
    <template v-if="visible">
      <div
        v-for="(row, r) in rows" :key="r" class="loading-row"
        :class="{ 'is-many': row.length > 2, 'is-two': row.length === 2 }"
        :style="{ '--cols': row.length }"
      >
        <div v-for="(height, i) in row" :key="i" class="loading-block" :style="{ height: `${height}px` }"></div>
      </div>
    </template>
  </div>
</template>

<script setup>
// Grey placeholders in the rough shape of a tab while its data loads. They
// only appear after a short delay, so a fast answer does not flash; screen
// readers hear "Wird geladen …" at once.
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'

defineProps({
  /** One array of block heights (px) per row, e.g. [[120], [80, 80, 80, 80]]. */
  rows: { type: Array, default: () => [[160], [90, 90, 90], [240]] }
})

const { t } = useI18n()
const visible = ref(false)
let timer = null
onMounted(() => { timer = setTimeout(() => { visible.value = true }, 200) })
onBeforeUnmount(() => clearTimeout(timer))
</script>

<style lang="scss" scoped>
.loading-blocks {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.loading-text {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.loading-row {
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  gap: 16px;
}

.loading-block {
  border-radius: 12px;
  border: 1px solid var(--lv-border, #e6e3f2);
  background: var(--lv-surface, #ffffff);
  animation: loading-pulse 1.4s ease-in-out infinite;
}

@keyframes loading-pulse {
  50% { opacity: 0.55; }
}

@media (prefers-reduced-motion: reduce) {
  .loading-block { animation: none; }
}

@media (max-width: 640px) {
  .loading-row.is-many { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .loading-row.is-two { grid-template-columns: minmax(0, 1fr); }
}
</style>
