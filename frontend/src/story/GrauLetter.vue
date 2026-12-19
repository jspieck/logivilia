<template>
  <div class="story-overlay" @keydown.esc="$emit('done')">
    <div class="story-letter-wrap">
      <div class="story-letter" :class="{ flipped }">
        <div class="story-letter-face front" :aria-hidden="flipped">
          <p>{{ letter.salutation }}</p>
          <p v-for="(paragraph, i) in letter.paragraphs" :key="i">{{ paragraph }}</p>
          <p class="story-letter-sign">{{ letter.signature }}</p>
        </div>
        <div class="story-letter-face back" :aria-hidden="!flipped">
          <!-- Placeholder for the map piece on the back (real art later). -->
          <svg viewBox="0 0 300 200" role="img" :aria-label="letter.back.shows">
            <rect width="300" height="200" rx="6" class="map-paper" />
            <path d="M0 140 C 40 120, 60 150, 100 130 S 160 90, 190 110 S 250 150, 300 120 L300 200 L0 200 Z" class="map-sea" />
            <path d="M0 140 C 40 120, 60 150, 100 130 S 160 90, 190 110 S 250 150, 300 120" class="map-coast" />
            <g transform="translate(200 62)">
              <path d="M-8 44 L-5 0 L5 0 L8 44 Z" class="map-tower" />
              <rect x="-7" y="-10" width="14" height="10" class="map-lamp" />
              <path d="M-9 -10 L0 -20 L9 -10 Z" class="map-tower" />
            </g>
            <path d="M200 112 C 170 80, 120 70, 80 60 S 20 40, 0 30" class="map-route" />
            <text x="150" y="190" text-anchor="middle" class="map-label">{{ t('story.mapPiece', { n: letter.back.mapPiece }) }}</text>
          </svg>
          <p class="story-letter-back-text">{{ letter.back.shows }}</p>
        </div>
      </div>
      <div class="story-letter-actions">
        <button ref="flipButton" type="button" class="button" @click="flipped = !flipped">
          {{ flipped ? t('story.letterFront') : t('story.letterFlip') }}
        </button>
        <button type="button" class="button is-primary story-main-button" @click="$emit('done')">{{ t('story.letterKeep') }}</button>
      </div>
    </div>
  </div>
</template>

<script setup>
// Meister Grau's letter; turn it over for the map piece on its back.
import { nextTick, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

defineProps({ letter: { type: Object, required: true } })
defineEmits(['done'])
const { t } = useI18n()
const flipped = ref(false)
const flipButton = ref(null)
onMounted(() => nextTick(() => flipButton.value?.focus()))
</script>
