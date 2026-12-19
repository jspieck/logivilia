<template>
  <article class="story-card" :class="[`k-${shownKind}`, { mini, out: stamped }]">
    <header class="story-card-head">
      <span>{{ t(`story.cardKinds.${shownKind}`) }}</span>
      <span>{{ card.id }}</span>
    </header>
    <div class="story-card-body">
      <h3>{{ card.title }}</h3>
      <p>{{ card.text }}</p>
      <p v-if="stamped && card.rebuttal" class="story-card-rebuttal">
        <strong>{{ t('story.refuted') }}:</strong> {{ card.rebuttal.text }}
      </p>
    </div>
    <span v-if="stamped" class="story-stamp" :class="{ fresh: freshStamp }">{{ t('story.stamp') }}</span>
  </article>
</template>

<script setup>
// A card of the Fallakte. A false lead looks like a Hinweis until it is
// refuted; then it turns red and gets the "widerlegt" stamp.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  card: { type: Object, required: true },
  stamped: { type: Boolean, default: false },
  mini: { type: Boolean, default: false },
  freshStamp: { type: Boolean, default: false }
})
const { t } = useI18n()

const shownKind = computed(() => {
  if (props.card.kind === 'falsch') return props.stamped ? 'falsch' : 'hinweis'
  return props.card.kind
})
</script>
