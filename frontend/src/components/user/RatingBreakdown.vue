<template>
  <div class="rating">
    <div class="rating-total">
      <div class="rating-value">{{ rating.count ? decimal(rating.average, locale) : '–' }}</div>
      <div class="rating-stars" aria-hidden="true">{{ starLine }}</div>
      <div class="ua-muted small">{{ t('userArea.creator.ratingCount', { n: integer(rating.count, locale) }, rating.count) }}</div>
    </div>
    <div class="rating-bars">
      <div v-for="s in [5, 4, 3, 2, 1]" :key="s" class="rating-row">
        <span class="strong">{{ s }}★</span>
        <div class="track" role="img" :aria-label="t('userArea.creator.ratingBar', { stars: s, n: rating.counts[s - 1] })">
          <div class="fill" :style="{ width: share(rating.counts[s - 1]) }"></div>
        </div>
        <span class="ua-muted count">{{ rating.counts[s - 1] }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
// Average rating with the number of 1…5 star ratings as bars; used by
// "Meine Rätsel" (all own puzzles) and the statistics of one puzzle.
// rating: { average, count, counts: [1★, 2★, 3★, 4★, 5★] }
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { decimal, integer } from './format'

const props = defineProps({
  rating: { type: Object, required: true }
})

const { t, locale } = useI18n()

const most = computed(() => Math.max(1, ...props.rating.counts))
const share = n => `${(n / most.value) * 100}%`
const starLine = computed(() => {
  if (!props.rating.count) return '☆☆☆☆☆'
  const full = Math.round(props.rating.average)
  return '★'.repeat(full) + '☆'.repeat(5 - full)
})
</script>

<style lang="scss" scoped>
@use '../../styles/user-area-vars' as ua;

.rating { display: flex; gap: 20px; align-items: center; flex-wrap: wrap; }
.rating-value { font-size: 44px; font-weight: 800; line-height: 1; }
.rating-stars { color: var(--lv-warning-text, #7a5200); font-weight: 700; }
.rating-bars { flex: 1 1 180px; display: flex; flex-direction: column; gap: 6px; }

.rating-row {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) 36px;
  gap: 8px;
  align-items: center;
  font-size: 13px;
}

.track { height: 10px; background: var(--lv-surface-3, #ece9f6); border-radius: 999px; overflow: hidden; }
.fill { height: 100%; background: ua.$ua-amber; }
.count { text-align: right; }
.small { font-size: 13px; }
.strong { font-weight: 700; }
</style>
