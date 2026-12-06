<template>
  <div class="tutorial-page">
    <router-link class="back-link" to="/lernen">← {{ t('tutorial.allPaths') }}</router-link>

    <div v-if="error" class="notification is-danger">{{ error }}</div>

    <template v-else-if="content">
      <header class="tutorial-hero" :style="typeStyle">
        <span class="type-pill">{{ t(`nav.${type}`) }}</span>
        <TutorialText tag="h1" :text="content.title" />
        <TutorialText :text="content.summary" />
      </header>

      <p v-if="!content.lessons.length" class="soon">{{ t('tutorial.soon') }}</p>

      <ol class="trail" :style="typeStyle">
        <li v-for="(lesson, index) in content.lessons" :key="lesson.key" class="trail-step" :class="stateOf(index)">
          <span class="trail-dot" aria-hidden="true">
            <template v-if="stateOf(index) === 'is-done'">✓</template>
            <template v-else-if="stateOf(index) === 'is-locked'">🔒</template>
            <template v-else>{{ index + 1 }}</template>
          </span>
          <component :is="stateOf(index) === 'is-locked' ? 'div' : 'router-link'" class="trail-card"
                     :to="stateOf(index) === 'is-locked' ? undefined : lessonPath(type, index + 1)">
            <span class="trail-number">{{ t('tutorial.lessonNumber', { n: index + 1 }) }}</span>
            <TutorialText tag="strong" class="trail-title" :text="lesson.title" />
            <TutorialText tag="span" class="technique" :text="lesson.technique" />
            <span class="trail-state">{{ t(`tutorial.state.${stateOf(index).slice(3)}`) }}</span>
          </component>
        </li>
      </ol>
    </template>
  </div>
</template>

<script setup>
// /lernen/:type: the lessons of one path; finished ones are ticked, the next
// one is open, the rest stay locked until the one before is solved.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { TYPE_COLORS } from '@/puzzles/typeColors'
import TutorialText from './TutorialText.vue'
import { loadTutorial, loadTutorialProgress, isTutorialType, isLessonDone, isLessonOpen, nextLessonIndex, lessonPath } from './index.js'

const { t } = useI18n()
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

function stateOf (index) {
  const lessons = content.value.lessons
  if (isLessonDone(lessons[index].key)) return 'is-done'
  if (index === nextLessonIndex(lessons) && isLessonOpen(lessons, index)) return 'is-current'
  return isLessonOpen(lessons, index) ? 'is-open' : 'is-locked'
}
</script>

<style scoped lang="scss" src="./tutorial.scss"></style>
