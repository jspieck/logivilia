<template>
  <div class="palette" :class="{ large }" role="radiogroup" :aria-label="t('nonogram.colour')">
    <button
      v-for="(entry, i) in palette"
      :key="entry.value"
      class="swatch"
      :class="{ active: modelValue === entry.value }"
      :style="{ backgroundColor: entry.color }"
      :title="entry.value === DOT ? t('nonogram.markEmpty') : t('nonogram.colourN', { n: i + 1 })"
      :aria-label="entry.value === DOT ? t('nonogram.dot') : t('nonogram.colourN', { n: i + 1 })"
      role="radio"
      :aria-checked="modelValue === entry.value"
      @click="emit('update:modelValue', entry.value)"
    ><span v-if="entry.value === DOT" class="swatch-dot"></span></button>
  </div>
</template>

<script setup>
// The colours of a nonogram and the dot (marks a cell as surely empty), in
// the toolbar or, `large`, in the floating bar on touch screens.
import { useI18n } from 'vue-i18n'
import { DOT } from '@shared/puzzles/nonogramPlay.js'

defineProps({
  // [{ value, color }], the dot last
  palette: { type: Array, required: true },
  modelValue: { type: Number, required: true },
  large: { type: Boolean, default: false }
})
const emit = defineEmits(['update:modelValue'])
const { t } = useI18n()
</script>

<style lang="scss" scoped>
.palette {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 1px 3px;
}

.swatch {
  position: relative;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid rgba(0, 0, 0, 0.2);
  cursor: pointer;
  transition: transform 0.12s ease;

  &:hover { transform: scale(1.08); }

  &.active {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
}

.large {
  // Many colours make a second row next to the buttons.
  flex-wrap: wrap;
  gap: 6px;
  padding: 4px;

  .swatch { width: 31px; height: 31px; }
}

.swatch-dot {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #374151;
  transform: translate(-50%, -50%);
}
</style>
