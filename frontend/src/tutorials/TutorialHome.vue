<template>
  <div class="tutorial-page">
    <header class="tutorial-hero">
      <h1>{{ t('tutorial.title') }}</h1>
      <p>{{ t('tutorial.lead') }}</p>
    </header>

    <div class="path-cards">
      <article v-for="path in paths" :key="path.type" class="path-card" :style="{ '--type': TYPE_COLORS[path.type].main, '--type-soft': TYPE_COLORS[path.type].soft, '--type-text': TYPE_COLORS[path.type].text }">
        <div class="path-card-top">
          <span class="type-pill">{{ t(`nav.${path.type}`) }}</span>
          <span v-if="path.lessons.length" class="count">{{ t('tutorial.progress', { done: path.done, total: path.lessons.length }) }}</span>
        </div>
        <TutorialText tag="h2" :text="path.title" />
        <TutorialText class="summary" :text="path.summary" />
        <div v-if="path.lessons.length" class="bar" role="progressbar" :aria-valuenow="path.done" aria-valuemin="0" :aria-valuemax="path.lessons.length">
          <span :style="{ width: `${100 * path.done / path.lessons.length}%` }"></span>
        </div>
        <div class="path-card-actions">
          <router-link v-if="path.lessons.length" class="button is-primary type-button" :to="`/lernen/${path.type}`">
            {{ path.done === 0 ? t('tutorial.start') : path.done >= path.lessons.length ? t('tutorial.repeat') : t('tutorial.continue') }}
          </router-link>
          <span v-else class="soon">{{ t('tutorial.soon') }}</span>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup>
// /lernen: one card per puzzle type with the player's progress.
import { computed, ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { TYPE_COLORS } from '@/puzzles/typeColors'
import TutorialText from './TutorialText.vue'
import { TUTORIAL_TYPES, loadTutorial, loadTutorialProgress, isLessonDone, doneLessons } from './index.js'

const { t } = useI18n()
const contents = ref([])

onMounted(async () => {
  [contents.value] = await Promise.all([Promise.all(TUTORIAL_TYPES.map(loadTutorial)), loadTutorialProgress()])
})

const paths = computed(() => {
  // Recount when progress changes.
  void doneLessons.value
  return contents.value.map(content => ({
    ...content,
    done: content.lessons.filter(lesson => isLessonDone(lesson.key)).length
  }))
})
</script>

<style scoped lang="scss" src="./tutorial.scss"></style>
