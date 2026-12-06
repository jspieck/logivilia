<template>
  <div class="tutorial-page" :style="typeStyle">
    <router-link class="back-link" to="/lernen">← {{ t('tutorial.allPaths') }}</router-link>

    <div v-if="error" class="notification is-danger">{{ error }}</div>

    <template v-else-if="content">
      <header class="tutorial-hero">
        <TutorialText tag="h1" :text="content.title" />
        <TutorialText :text="content.summary" />
      </header>

      <p v-if="!content.lessons.length" class="soon">{{ t('tutorial.soon') }}</p>

      <div v-else class="path-layout">
        <ol class="trail">
          <li v-for="(lesson, index) in content.lessons" :key="lesson.key" class="trail-step" :class="`is-${stateOf(index)}`">
            <span class="trail-cell" aria-hidden="true">
              <ion-icon v-if="stateOf(index) === 'done'" name="checkmark-outline"></ion-icon>
              <template v-else>{{ index + 1 }}</template>
            </span>
            <component :is="stateOf(index) === 'locked' ? 'div' : 'router-link'" class="trail-row"
                       :to="stateOf(index) === 'locked' ? undefined : lessonPath(type, index + 1)">
              <span class="trail-meta">
                {{ t('tutorial.lessonNumber', { n: index + 1 }) }}<template v-if="techniqueOf(lesson)"> · {{ techniqueOf(lesson) }}</template>
              </span>
              <TutorialText tag="span" class="trail-title" :text="lesson.title" />
              <span v-if="stateOf(index) !== 'open'" class="visually-hidden">{{ t(`tutorial.state.${stateOf(index)}`) }}</span>
            </component>
          </li>
        </ol>

        <aside class="next-card">
          <CellProgress :states="states" :label="progressText" />
          <p class="next-count">{{ progressText }}</p>
          <template v-if="!allDone">
            <p class="next-label">{{ t('tutorial.state.current') }}</p>
            <TutorialText tag="h2" :text="nextLesson.title" />
            <TutorialText v-if="nextLesson.intro?.length" class="next-intro" :text="nextLesson.intro[0]" />
            <router-link class="button type-button" :to="lessonPath(type, nextIndex + 1)">
              {{ nextIndex === 0 ? t('tutorial.start') : t('tutorial.continue') }}
            </router-link>
          </template>
          <template v-else>
            <h2>{{ t('tutorial.allDone') }}</h2>
            <router-link class="button type-button is-outlined" :to="lessonPath(type, 1)">{{ t('tutorial.repeat') }}</router-link>
          </template>
        </aside>
      </div>
    </template>
  </div>
</template>

<script setup>
// /lernen/:type: the lessons of one path as a column of cells (done ones
// filled, the next one outlined, the rest locked until the one before is
// solved), and beside it the lesson to play next.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { TYPE_COLORS } from '@/puzzles/typeColors'
import TutorialText from './TutorialText.vue'
import CellProgress from './CellProgress.vue'
import {
  loadTutorial, loadTutorialProgress, isTutorialType, isLessonDone, isLessonOpen, nextLessonIndex,
  lessonStates, lessonPath, localized, doneLessons
} from './index.js'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const content = ref(null)
const error = ref('')

const type = computed(() => route.params.type)
const typeStyle = computed(() => TYPE_COLORS[type.value]
  ? { '--type': TYPE_COLORS[type.value].main, '--type-soft': TYPE_COLORS[type.value].soft, '--type-text': TYPE_COLORS[type.value].text }
  : {})

watch(type, async (value) => {
  content.value = null
  if (!isTutorialType(value)) {
    router.replace('/lernen')
    return
  }
  const [loaded] = await Promise.all([loadTutorial(value), loadTutorialProgress()])
  content.value = loaded
}, { immediate: true })

const lessons = computed(() => content.value?.lessons ?? [])
const states = computed(() => {
  void doneLessons.value
  return lessonStates(lessons.value)
})
const doneCount = computed(() => states.value.filter(state => state === 'done').length)
const allDone = computed(() => lessons.value.length > 0 && doneCount.value === lessons.value.length)
const nextIndex = computed(() => nextLessonIndex(lessons.value))
const nextLesson = computed(() => lessons.value[nextIndex.value])
const progressText = computed(() => t('tutorial.progress', { done: doneCount.value, total: lessons.value.length }))

function stateOf (index) {
  if (isLessonDone(lessons.value[index].key)) return 'done'
  if (index === nextIndex.value && isLessonOpen(lessons.value, index)) return 'current'
  return isLessonOpen(lessons.value, index) ? 'open' : 'locked'
}

// The technique, unless it only repeats the lesson title.
function techniqueOf (lesson) {
  const technique = localized(lesson.technique, locale.value)
  const title = localized(lesson.title, locale.value)
  const norm = text => text.toLowerCase().replace(/[^a-zäöüß]/g, '')
  return technique && !norm(title).startsWith(norm(technique).slice(0, 8)) ? technique : ''
}
</script>

<style scoped lang="scss" src="./tutorial.scss"></style>
