<template>
  <ComingSoon :title="t('userArea.tabs.achievements')" :text="t('userArea.achievements.soon')" />
</template>

<script setup>
// Erfolge – filled in Phase 4 (see docs/USER_AREA_PLAN.md).
import { useI18n } from 'vue-i18n'
import ComingSoon from './ComingSoon.vue'

const { t } = useI18n()
</script>
