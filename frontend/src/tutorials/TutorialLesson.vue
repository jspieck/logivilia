<template>
  <div class="tutorial-page lesson-page" :style="typeStyle">
    <router-link class="back-link" :to="`/lernen/${type}`">← {{ content ? localized(content.title, locale) : t('tutorial.title') }}</router-link>

    <div v-if="error" class="notification is-danger">{{ error }}</div>

    <div v-else-if="lesson && puzzle" class="lesson-layout">
      <aside class="lesson-panel">
        <div class="lesson-meta">
          <CellProgress :states="cellStates" :label="t('tutorial.lessonOf', { n: number, total: lessons.length })" size="sm" />
          <span>{{ t('tutorial.lessonOf', { n: number, total: lessons.length }) }} · {{ localized(lesson.technique, locale) }}</span>
        </div>
        <TutorialText tag="h1" :text="lesson.title" />

        <!-- While playing: first the explanation (with a button into the
             steps), then only the steps (done ones as a short trail). A
             lesson without steps keeps its explanation in view. -->
        <template v-if="!solved">
          <section v-if="introOpen" class="intro-box">
            <div class="lesson-text">
              <TutorialText v-for="(paragraph, i) in lesson.intro" :key="i" :text="paragraph" />
            </div>
            <div v-if="lesson.tip" class="tip-box">
              <strong>{{ t('tutorial.tip') }}</strong>
              <TutorialText :text="lesson.tip" />
            </div>
            <div class="step-actions">
              <button class="button is-primary type-button" type="button" @click="introOpen = false">{{ t('tutorial.startSteps') }}</button>
            </div>
          </section>
          <ol v-else-if="steps.length && stepIndex > 0" class="steps-done">
            <li v-for="(done, i) in steps.slice(0, stepIndex)" :key="i">
              <ion-icon name="checkmark-outline" aria-hidden="true"></ion-icon>
              <TutorialText tag="span" :text="done.text" />
            </li>
          </ol>
          <div v-if="!steps.length" class="lesson-text">
            <TutorialText v-for="(paragraph, i) in lesson.intro" :key="i" :text="paragraph" />
          </div>
        </template>

        <section v-if="!solved && steps.length && !introOpen" class="step-box" aria-live="polite">
          <template v-if="step">
            <div class="step-count">{{ t('tutorial.step', { n: stepIndex + 1, total: steps.length }) }}</div>
            <TutorialText :text="step.text" />
            <div class="step-actions">
              <button class="button is-small" type="button" @click="back">{{ t('tutorial.back') }}</button>
              <button v-if="!step.until" class="button is-small is-primary type-button" type="button" @click="advance">{{ t('tutorial.next') }}</button>
              <span v-else class="step-wait">{{ t('tutorial.waiting') }}</span>
            </div>
          </template>
          <p v-else class="step-free">{{ t('tutorial.freePlay') }}</p>
        </section>
        <p v-else-if="!solved" class="step-free">{{ t('tutorial.solveAlone') }}</p>

        <!-- After solving: what the lesson taught, then on to the next one. -->
        <template v-if="solved">
          <section class="outro-box" aria-live="polite">
            <h2>{{ t('tutorial.solved') }}</h2>
            <TutorialText :text="lesson.outro" />
            <p v-if="badgeTier" class="badge-note"><ion-icon name="ribbon-outline" aria-hidden="true"></ion-icon> {{ t('tutorial.badge', { tier: t(`userArea.achievements.tiers.${['bronze', 'silver', 'gold'][badgeTier - 1]}`) }) }}</p>
            <p v-else-if="!store.isUserLoggedIn" class="guest-note">
              {{ t('tutorial.guestNote') }}
              <router-link :to="{ path: '/login', query: { redirect: route.fullPath } }">{{ t('tutorial.login') }}</router-link>
            </p>
            <div class="step-actions">
              <router-link v-if="number < lessons.length" class="button is-primary type-button" :to="lessonPath(type, number + 1)">
                {{ t('tutorial.nextLesson') }}
              </router-link>
              <router-link v-else class="button is-primary type-button" :to="`/lernen/${type}`">
                {{ t('tutorial.pathDone') }}
              </router-link>
              <button class="button" type="button" @click="restart">{{ t('tutorial.again') }}</button>
            </div>
          </section>
          <section class="lesson-summary">
            <h2>{{ t('tutorial.summary') }}</h2>
            <template v-if="steps.length">
              <TutorialText v-for="(paragraph, i) in lesson.intro" :key="i" :text="paragraph" />
            </template>
            <div v-if="lesson.tip" class="tip-box">
              <strong>{{ t('tutorial.tip') }}</strong>
              <TutorialText :text="lesson.tip" />
            </div>
          </section>
        </template>
        <button v-else class="restart-link" type="button" @click="restart">{{ t('tutorial.restart') }}</button>
      </aside>

      <div class="lesson-board">
        <component :is="puzzleType.component" v-if="boardShown" :key="boardKey" :puzzle="puzzle" :submit="submit" @solved="onSolved" />
      </div>
    </div>

    <p v-else class="loading">{{ t('tutorial.loading') }}</p>
  </div>
</template>

<script setup>
// /lernen/:type/:n: one lesson. The panel walks through the steps (a lesson
// without steps shows its explanation) and sums the technique up once the
// puzzle is solved; the board is the type's normal board, which reads the
// step's highlight and reports its state through useTutorial() (./index.js).
// Solving sends the answer to POST /tutorials/:key/solve: logged in, that
// finishes the lesson on the account and may reach a tier of the "Absolvent"
// badge; guests keep their progress in the browser (./index.js).
import { computed, nextTick, provide, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import PuzzleService from '@/services/PuzzleService'
import { useMainStore } from '@/store/store'
import { apiErrorMessage } from '@/i18n'
import { getPuzzleType } from '@/puzzles'
import { clearProgress, readProgress } from '@/puzzles/engine/progress'
import { TYPE_COLORS } from '@/puzzles/typeColors'
import TutorialText from './TutorialText.vue'
import CellProgress from './CellProgress.vue'
import { TUTORIAL_KEY, loadTutorial, loadTutorialProgress, isTutorialType, isLessonOpen, markLessonDone, lessonPath, localized, lessonStates, doneLessons } from './index.js'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const store = useMainStore()

const content = ref(null)
const puzzle = ref(null)
const error = ref('')
const solved = ref(false)
const stepIndex = ref(0)
// The lesson's explanation is shown before its first step (lessons with
// steps); "Zurück" on step 1 opens it again.
const introOpen = ref(false)
const boardKey = ref(0)
const boardShown = ref(true)
// Tier of the "Absolvent" badge this lesson reached (1-3), or 0.
const badgeTier = ref(0)

const type = computed(() => route.params.type)
const number = computed(() => Number(route.params.n))
const lessons = computed(() => content.value?.lessons ?? [])
const lesson = computed(() => lessons.value[number.value - 1] ?? null)
const steps = computed(() => lesson.value?.steps ?? [])
const step = computed(() => steps.value[stepIndex.value] ?? null)
const puzzleType = computed(() => getPuzzleType(type.value))
const cellStates = computed(() => {
  void doneLessons.value
  return lessonStates(lessons.value, number.value - 1)
})
const typeStyle = computed(() => TYPE_COLORS[type.value]
  ? { '--type': TYPE_COLORS[type.value].main, '--type-soft': TYPE_COLORS[type.value].soft, '--type-text': TYPE_COLORS[type.value].text }
  : {})

// Last state the board reported: a step reached by "Weiter" is checked
// against it at once, in case its move was already made.
let lastState = null

async function load () {
  error.value = ''
  puzzle.value = null
  solved.value = false
  badgeTier.value = 0
  stepIndex.value = 0
  lastState = null
  if (!isTutorialType(type.value)) return router.replace('/lernen')
  const [loadedContent, uploadTiers] = await Promise.all([loadTutorial(type.value), loadTutorialProgress()])
  content.value = loadedContent
  noteTiers(uploadTiers)
  const index = number.value - 1
  if (!Number.isInteger(number.value) || !lesson.value || !isLessonOpen(lessons.value, index)) {
    return router.replace(`/lernen/${type.value}`)
  }
  try {
    const { data } = await PuzzleService.tutorialPath(type.value)
    const entry = data.lessons.find(item => item.key === lesson.value.key)
    if (!entry) {
      error.value = t('tutorial.missing')
      return
    }
    const loaded = (await PuzzleService.show(entry.id)).data
    // Before the board mounts, so its first report starts from the saved step.
    puzzle.value = loaded
    restoreStep()
    introOpen.value = steps.value.length > 0 && stepIndex.value === 0
  } catch (err) {
    error.value = apiErrorMessage(err)
  }
}

watch(() => [route.params.type, route.params.n], load, { immediate: true })
// A move made while the explanation is open may already finish a step.
watch(stepIndex, index => { if (index > 0) introOpen.value = false })

// The step reached is kept per lesson (localStorage), so a reload continues
// where the saved game is; restart and solving forget it.
const stepKey = () => `logivilia:tutorial-step:${lesson.value.key}`
function saveStep () {
  try {
    localStorage.setItem(stepKey(), String(stepIndex.value))
  } catch {
    // private mode
  }
}
function forgetStep () {
  try {
    localStorage.removeItem(stepKey())
  } catch {
    // private mode
  }
}
function restoreStep () {
  if (!readProgress(type.value, puzzle.value.id)) return forgetStep()
  let saved = NaN
  try {
    saved = Number(localStorage.getItem(stepKey()))
  } catch {
    // private mode
  }
  if (Number.isInteger(saved) && saved > 0) stepIndex.value = Math.min(saved, steps.value.length)
}

/** Moves past every step whose `until` holds for the last reported state. */
function checkSteps () {
  while (lastState !== null && step.value?.until) {
    let done = false
    try {
      done = step.value.until(lastState) === true
    } catch (err) {
      console.error('Tutorial step check failed:', err)
    }
    if (!done) break
    stepIndex.value++
  }
  saveStep()
}

function advance () {
  if (stepIndex.value < steps.value.length) stepIndex.value++
  checkSteps()
}

function back () {
  if (stepIndex.value === 0) introOpen.value = true
  else stepIndex.value--
  saveStep()
}

// Given to the board (useTutorial()).
const tutorial = reactive({
  highlight: computed(() => (solved.value || introOpen.value ? null : step.value?.highlight ?? null)),
  report (state) {
    lastState = state
    // A move may finish several steps at once (e.g. a whole row at a time).
    checkSteps()
  }
})
provide(TUTORIAL_KEY, tutorial)

function noteTiers (tiers) {
  const graduate = (tiers || []).filter(tier => tier.key === 'graduate').map(tier => tier.tier)
  if (graduate.length) badgeTier.value = Math.max(badgeTier.value, ...graduate)
}

const submit = async (answer) => {
  try {
    const { data } = await PuzzleService.tutorialSolve(lesson.value.key, answer)
    const ok = data.solved === true
    if (ok) {
      markLessonDone(lesson.value.key)
      noteTiers(data.newTiers)
    }
    return ok
  } catch (err) {
    error.value = apiErrorMessage(err)
    return false
  }
}

function onSolved () {
  markLessonDone(lesson.value.key)
  forgetStep()
  solved.value = true
}

// The board saves its game while it unmounts, so clear only after that.
async function restart () {
  boardShown.value = false
  await nextTick()
  clearProgress(type.value, puzzle.value.id)
  forgetStep()
  solved.value = false
  stepIndex.value = 0
  introOpen.value = steps.value.length > 0
  lastState = null
  boardKey.value++
  boardShown.value = true
}
</script>

<style scoped lang="scss" src="./tutorial.scss"></style>
