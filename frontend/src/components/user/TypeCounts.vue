<template>
  <section class="ua-card">
    <h2>{{ title }}</h2>
    <div class="counts">
      <div v-for="type in PUZZLE_TYPES" :key="type" class="count" :style="{ '--type-color': TYPE_COLORS[type].main }">
        <div class="count-value">{{ counts?.[type] ?? 0 }}</div>
        <div class="count-label">{{ t(`creator.type.${type}`) }}</div>
      </div>
    </div>
  </section>
</template>

<script setup>
// One number per puzzle type (solved or created), in the type colours.
import { useI18n } from 'vue-i18n'
import { TYPE_COLORS, PUZZLE_TYPES } from '@/puzzles/typeColors'

defineProps({
  title: { type: String, required: true },
  counts: { type: Object, default: () => ({}) }
})

const { t } = useI18n()
</script>

<style lang="scss" scoped>
.counts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 14px;
}

.count {
  padding: 4px 16px;
  border-left: 1px solid #e6e3f2;

  &:first-child { border-left: none; padding-left: 0; }

  .count-value { font-size: 28px; font-weight: 800; line-height: 1; }
  .count-label {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
    color: #5b5f7a;
    margin-top: 6px;

    // Type colour as a small marker only.
    &::before {
      content: '';
      width: 8px;
      height: 8px;
      background: var(--type-color);
    }
  }
}

@media (max-width: 480px) {
  .counts { grid-template-columns: 1fr; gap: 12px; }
  .count { border-left: none; padding-left: 0; }
}
</style>
