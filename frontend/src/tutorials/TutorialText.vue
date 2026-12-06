<template>
  <component :is="tag">
    <template v-for="(part, i) in parts" :key="i">
      <strong v-if="part.bold">{{ part.text }}</strong>
      <template v-else>{{ part.text }}</template>
    </template>
  </component>
</template>

<script setup>
// A lesson Text in the current locale, with **bold** as the only markup
// (rendered as elements, never as HTML).
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { localized } from './index.js'

const props = defineProps({
  text: { type: [Object, String], default: '' },
  tag: { type: String, default: 'p' }
})

const { locale } = useI18n()

const parts = computed(() => localized(props.text, locale.value)
  .split(/(\*\*[^*]+\*\*)/)
  .filter(Boolean)
  .map(text => text.startsWith('**') && text.endsWith('**')
    ? { bold: true, text: text.slice(2, -2) }
    : { bold: false, text }))
</script>
