<template>
  <PuzzleOverview type="nonogram3d" :title="t('overview.nonogram3dTitle')" show-size />
</template>

<script setup>
// Keeps its own component name so App.vue's <keep-alive> caches it.
import { useI18n } from 'vue-i18n'
import PuzzleOverview from './PuzzleOverview.vue'

const { t } = useI18n()
</script>
