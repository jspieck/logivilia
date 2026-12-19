<template>
  <div class="story-overlay story-riddle-overlay" @keydown.esc="$emit('close')">
    <section ref="panel" class="story-riddle" :class="{ wide: isBoard }" role="dialog" aria-modal="true" :aria-labelledby="`riddle-title-${riddle.id}`" tabindex="-1">
      <header class="story-riddle-head">
        <div>
          <span class="story-tag" :class="isBoard ? 'board' : 'nut'">{{ kindLabel }}</span>
          <h2 :id="`riddle-title-${riddle.id}`">{{ t('story.riddleTitle', { n: riddle.no, title: riddle.title }) }}</h2>
          <p class="story-riddle-meta">
            <span :aria-label="t('story.difficulty', { n: riddle.difficulty })">{{ '★'.repeat(riddle.difficulty) }}</span>
            · {{ riddle.required ? t('story.required') : t('story.optional') }}
          </p>
        </div>
        <button type="button" class="button is-small" @click="$emit('close')">{{ t('story.backToScene') }}</button>
      </header>

      <div class="story-riddle-body">
        <template v-if="riddle.type === 'nut'">
          <component :is="engine" :riddle="riddle" :case-id="caseId" :check="check" @solved="onNutSolved" />
        </template>
        <template v-else>
          <p v-if="riddle.final" class="story-final-note">{{ t('story.finalNote') }}</p>
          <p v-else-if="riddle.motif" class="story-final-note">{{ t('story.boardNote') }}</p>
          <div v-if="boardError" class="notification is-danger">{{ boardError }}</div>
          <div v-else-if="puzzle" class="story-board">
            <component :is="boardType.component" :puzzle="puzzle" :submit="submitBoard" @solved="onBoardSolved" />
          </div>
          <p v-else class="story-loading">{{ t('story.loading') }}</p>
        </template>
      </div>

      <footer v-if="hints.length" class="story-riddle-hints">
        <div v-for="(hint, i) in shownHints" :key="i" class="story-hint"><strong>{{ t('story.hintN', { n: i + 1 }) }}</strong> {{ hint }}</div>
        <p v-if="noLupe" class="story-hint-empty">{{ t('story.noLupe') }}</p>
        <button v-if="shownHints.length < hints.length && !done" type="button" class="button is-small" @click="$emit('hint')">
          <ion-icon name="search-outline" aria-hidden="true"></ion-icon>
          {{ t('story.hintButton') }}
        </button>
      </footer>
    </section>
  </div>
</template>

<script setup>
// A riddle in front of the scene. Kopfnüsse use their engine (./nuts),
// board riddles the type's normal board (the puzzle comes from the Puzzles
// table, status 'story'); answers go to POST /story/.../solve. Kopfnuss
// hints cost a Lupe each (the parent spends it); boards keep their own free
// help, but help on the final logical costs the "ohne Tipp" star.
import { computed, nextTick, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PuzzleService from '@/services/PuzzleService'
import { apiErrorMessage } from '@/i18n'
import { getPuzzleType } from '@/puzzles'
import { StoryService } from './index.js'
import NutAnswer from './nuts/NutAnswer.vue'
import NutSpot from './nuts/NutSpot.vue'
import NutArrange from './nuts/NutArrange.vue'
import NutSlide from './nuts/NutSlide.vue'
import NutMatches from './nuts/NutMatches.vue'

const props = defineProps({
  caseId: { type: String, required: true },
  riddle: { type: Object, required: true },
  hintsRead: { type: Number, default: 0 },
  noLupe: { type: Boolean, default: false }
})
const emit = defineEmits(['close', 'solved', 'hint'])
const { t } = useI18n()

const ENGINES = { answer: NutAnswer, spot: NutSpot, arrange: NutArrange, slide: NutSlide, matches: NutMatches }
const engine = computed(() => ENGINES[props.riddle.engine])
const isBoard = computed(() => props.riddle.type !== 'nut')
const boardType = computed(() => (isBoard.value ? getPuzzleType(props.riddle.type) : null))
const kindLabel = computed(() => (isBoard.value
  ? t(`story.types.${props.riddle.type}`)
  : `${t('story.types.nut')} · ${t(`story.engines.${props.riddle.engine}`)}`))
const hints = computed(() => props.riddle.data?.hints || [])
const shownHints = computed(() => hints.value.slice(0, props.hintsRead))

const panel = ref(null)
const puzzle = ref(null)
const boardError = ref('')
const done = ref(false)
let lastReply = null

/** Sends an answer; a network error counts as "not solved". */
async function check (answer, extra = {}) {
  try {
    const { data } = await StoryService.solve(props.caseId, props.riddle.id, answer, extra)
    lastReply = data
    return data
  } catch (err) {
    console.error(err)
    return { solved: false, error: apiErrorMessage(err) }
  }
}

function onNutSolved (reply) {
  done.value = true
  emit('solved', { reply, assisted: false })
}

let boardAssisted = false
// The board's submit: (answer, { assisted }) → boolean.
async function submitBoard (answer, meta = {}) {
  boardAssisted = Boolean(meta.assisted)
  const reply = await check(answer, { assisted: boardAssisted })
  return reply.solved === true
}

function onBoardSolved () {
  done.value = true
  // The nonogram reports "solved" before its submit; give that a moment.
  setTimeout(() => emit('solved', { reply: lastReply, assisted: boardAssisted }), lastReply ? 0 : 400)
}

onMounted(async () => {
  nextTick(() => panel.value?.focus({ preventScroll: true }))
  if (!isBoard.value) return
  if (!props.riddle.puzzleId) {
    boardError.value = t('story.boardMissing')
    return
  }
  try {
    puzzle.value = (await PuzzleService.show(props.riddle.puzzleId)).data
  } catch (err) {
    boardError.value = apiErrorMessage(err)
  }
})
</script>
