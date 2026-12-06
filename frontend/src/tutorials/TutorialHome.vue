<template>
  <div class="tutorial-page">
    <header class="tutorial-hero">
      <h1>{{ t('tutorial.title') }}</h1>
      <p>{{ t('tutorial.lead') }}</p>
    </header>

    <div class="path-cards">
      <article v-for="path in paths" :key="path.type" class="path-card" :style="typeStyle(path.type)">
        <router-link class="sheet" :to="`/lernen/${path.type}`" tabindex="-1" aria-hidden="true">
          <PathPreview :type="path.type" :label="t(`nav.${path.type}`)" />
        </router-link>
        <div class="path-card-body">
          <TutorialText tag="h2" :text="path.title" />
          <TutorialText class="summary" :text="path.summary" />
          <div v-if="path.lessons.length" class="progress-row">
            <CellProgress :states="path.states" :label="progressText(path)" size="sm" />
            <span class="count">{{ progressText(path) }}</span>
          </div>
          <router-link v-if="path.lessons.length" class="button type-button"
                       :class="{ 'is-outlined': !path.inProgress }" :to="`/lernen/${path.type}`">
            {{ path.done === 0 ? t('tutorial.start') : path.done >= path.lessons.length ? t('tutorial.repeat') : t('tutorial.continue') }}
          </router-link>
          <span v-else class="soon">{{ t('tutorial.soon') }}</span>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup>
// /lernen: one card per puzzle type, with a small half-solved grid of the
// type and the progress as a row of cells (CellProgress).
import { computed, ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { TYPE_COLORS } from '@/puzzles/typeColors'
import TutorialText from './TutorialText.vue'
import CellProgress from './CellProgress.vue'
import PathPreview from './PathPreview.vue'
import { TUTORIAL_TYPES, loadTutorial, loadTutorialProgress, lessonStates, doneLessons } from './index.js'

const { t } = useI18n()
const contents = ref([])

onMounted(async () => {
  [contents.value] = await Promise.all([Promise.all(TUTORIAL_TYPES.map(loadTutorial)), loadTutorialProgress()])
})

const typeStyle = type => ({ '--type': TYPE_COLORS[type].main, '--type-soft': TYPE_COLORS[type].soft, '--type-text': TYPE_COLORS[type].text })

const paths = computed(() => {
  // Recount when progress changes.
  void doneLessons.value
  return contents.value.map(content => {
    const states = lessonStates(content.lessons)
    const done = states.filter(state => state === 'done').length
    return { ...content, states, done, inProgress: done > 0 && done < content.lessons.length }
  })
})

const progressText = path => t('tutorial.progress', { done: path.done, total: path.lessons.length })
</script>

<style scoped lang="scss" src="./tutorial.scss"></style>
