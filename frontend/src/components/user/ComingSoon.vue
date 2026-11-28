<template>
  <section class="ua-card coming-soon">
    <h2>{{ title }}</h2>
    <p class="ua-muted">{{ text || t('userArea.comingSoonText') }}</p>
  </section>
</template>

<script setup>
// Placeholder for parts of the user area that later phases fill in.
import { useI18n } from 'vue-i18n'

defineProps({
  title: { type: String, required: true },
  text: { type: String, default: '' }
})

const { t } = useI18n()
</script>

<style scoped>
.coming-soon p { margin: 8px 0 0; font-size: 15px; }
</style>
