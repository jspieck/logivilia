<template>
  <div>
    <h2 class="section-title">Nachtzug nach Weidenau</h2>
    <p class="muted intro">{{ t('review.story.intro') }}</p>
    <p v-if="error" class="error-text">{{ error }}</p>
    <p v-else-if="!chapters.length" class="muted">{{ t('common.loading') }}</p>
    <ol v-else class="queue" data-testid="story-preview">
      <li v-for="c in chapters" :key="c.url">
        <a :href="c.url" target="_blank" rel="noopener" class="chapter">{{ c.label }}</a>
      </li>
    </ol>
  </div>
</template>

<script setup>
// Admin "Fall testen" tab: opens the test version of the story case (backend
// controllers/StoryPreviewController.js). Loading the tab gets the pass
// (a cookie) that the chapter pages ask for.

import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '@/i18n'
import ModerationService from '@/services/ModerationService'

const { t } = useI18n()
const chapters = ref([])
const error = ref('')

onMounted(async () => {
  try {
    chapters.value = (await ModerationService.storyPreview()).data.chapters
  } catch (err) {
    error.value = apiErrorMessage(err)
  }
})
</script>

<style lang="scss" scoped>
.intro { margin-top: 4px; }
.chapter {
  display: block;
  padding: 12px 16px;
  margin-bottom: 8px;
  border: 1px solid var(--lv-border, #e5e7eb);
  border-radius: 6px;
  background: var(--lv-surface, #ffffff);
  color: var(--lv-accent-text, #5b3fb8);
  font-weight: 600;

  &:hover { border-color: currentColor; }
  &:focus-visible { outline: 2px solid #7957d5; outline-offset: 2px; }
}
</style>
