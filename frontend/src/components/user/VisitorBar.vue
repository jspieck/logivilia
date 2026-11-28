<template>
  <div class="visitor-bar">
    <div class="ua-container bar-row">
      <div class="numbers">
        <span><strong>{{ createdTotal }}</strong> <span class="ua-muted">{{ t('userArea.visitor.ownPuzzles', createdTotal) }}</span></span>
      </div>
      <!-- Follow and report arrive in Phase 5 (see docs/USER_AREA_PLAN.md). -->
      <button type="button" class="ua-btn is-primary" disabled :title="t('userArea.comingSoon')">
        {{ t('userArea.visitor.follow') }}
      </button>
      <button
        type="button"
        class="ua-btn report"
        disabled
        :title="t('userArea.comingSoon')"
        :aria-label="t('userArea.visitor.reportLabel')"
      >{{ t('userArea.visitor.report') }}</button>
    </div>
  </div>
</template>

<script setup>
// Bar under the header on someone else's profile: a few numbers, Folgen and
// Melden (both disabled until Phase 5).
import { useI18n } from 'vue-i18n'

defineProps({
  user: { type: Object, required: true },
  createdTotal: { type: Number, default: 0 }
})

const { t } = useI18n()
</script>

<style lang="scss" scoped>
.visitor-bar {
  background: #fff;
  border-bottom: 1px solid #e6e3f2;
}

.bar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  padding-top: 12px;
  padding-bottom: 12px;
}

.numbers {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  flex-grow: 1;
  font-size: 15px;
}

.report { color: #5b5f7a; font-size: 14px; font-weight: 600; }
</style>
