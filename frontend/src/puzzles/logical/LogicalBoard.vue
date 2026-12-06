<template>
  <div class="board">
    <p v-if="restored && !solved" class="board-message">{{ t('common.restored') }}</p>
    <LogicalDisplay
      ref="display"
      :logical="view.puzzle"
      :solved="solved"
      :elapsed="timerShown ? elapsed : null"
      @solution-check="check"
      @progress="onProgress"
      @assist="assist"
    />
    <div class="check-solution">
      <button class="button is-primary" :class="{ 'tutorial-hot': tutorialCheck }" :disabled="checking || solved" @click="display.checkSolution()">{{ t('logical.check') }}</button>
      <img v-if="solved" class="success-icon" src="@/assets/haken.png" width="40" height="40" alt="" />
      <h4 class="solution-message">{{ message }}</h4>
    </div>
    <p v-if="solved" class="solved-time">{{ t('nonogram.solvedIn', { time: formatTime(elapsed) }) }}</p>
  </div>
</template>

<script setup>
// Logical (logic grid) board. LogicalDisplay renders the story, clues and the
// answer table; the player asks for a check, and the server compares the
// table with the stored solution (shared/puzzles/logical.js).
// Grid, table, crossed-off clues, notepad and time are saved per puzzle
// (localStorage, and the server for logged-in players; ../engine/progress.js).
// A translated puzzle (data.translations) is shown in the player's language;
// answers and saved games keep the German values the server knows.

import { showTimer } from '@/settings/account'
import { useMainStore } from '@/store/store'
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import LogicalDisplay from './LogicalDisplay.vue'
import { readProgress, saveProgress, clearProgress, formatTime } from '../engine/progress'
import { localizeLogical } from '@shared/puzzles/logicalTranslation.js'
import { mapSavedState, mapTable } from './localizeState'
import PuzzleService from '@/services/PuzzleService'
import { apiErrorMessage } from '@/i18n'
import { useTutorial } from '@/tutorials/index.js'

const props = defineProps({
  puzzle: { type: Object, required: true },
  submit: { type: Function, required: true },
  // { solved } once an answer given offline was checked (see PuzzlePage).
  offlineResult: { type: Object, default: null }
})
const emit = defineEmits(['solved'])

const { t, locale } = useI18n()
// In a lesson, a step may point at the check button (LogicalDisplay draws
// the rest of the highlight).
const tutorial = useTutorial()
const tutorialCheck = computed(() => Boolean(tutorial?.highlight?.check))
const view = computed(() => localizeLogical(props.puzzle, locale.value))
const display = ref(null)
const solved = ref(false)
const checking = ref(false)
const message = ref('')
const elapsed = ref(0)
// Settings › Rätsel-Einstellungen: the time is measured either way.
const timerShown = computed(() => showTimer(useMainStore()))
const started = ref(false)
const restored = ref(false)
// "Tipp" or "Prüfen" was used: the time then does not count for the
// best-time boards (PuzzlePage). Saved with the game.
const assisted = ref(false)

function save () {
  if (solved.value) {
    clearProgress('logical', props.puzzle.id)
    return
  }
  if (!started.value || !display.value) return
  saveProgress('logical', props.puzzle.id, {
    ...mapSavedState(display.value.saveState(), view.value.toCanonical), elapsed: elapsed.value, assisted: assisted.value
  })
}

// Saving on every change would write on each mouse move of a drag; once a
// second is plenty (and the timer saves every 10 s anyway).
let saveTimer = null
function onProgress () {
  if (solved.value) return
  started.value = true
  restored.value = false
  clearTimeout(saveTimer)
  saveTimer = setTimeout(save, 1000)
}

function restore () {
  solved.value = false
  message.value = ''
  const saved = readProgress('logical', props.puzzle.id)
  const ok = Boolean(saved) && display.value.restoreState(mapSavedState(saved, view.value.fromCanonical))
  elapsed.value = ok ? Number(saved.elapsed) || 0 : 0
  assisted.value = ok && Boolean(saved.assisted)
  started.value = ok
  restored.value = ok
}

// PuzzlePage keys the board by puzzle id, so one board is one puzzle.
onMounted(restore)

// Switching the language swaps the texts and values (LogicalDisplay starts
// afresh on a new puzzle object); the game carries over in German values.
// 'pre': runs before LogicalDisplay updates, so it still holds the old state.
watch(view, (next, prev) => {
  if (!display.value || (!next.translated && !prev.translated)) return
  const state = mapSavedState(display.value.saveState(), prev.toCanonical)
  nextTick(() => display.value?.restoreState(mapSavedState(state, next.fromCanonical)))
}, { flush: 'pre' })

// LogicalDisplay emits (complete, table): table has one row per value of the
// first attribute, that value in column 0.
const check = async (isComplete, table) => {
  if (!isComplete) {
    message.value = t('logical.fillAll')
    return
  }
  checking.value = true
  try {
    const result = await props.submit(mapTable(table, view.value.toCanonical), { seconds: elapsed.value, assisted: assisted.value })
    if (result === true) finish()
    else if (result === 'offline') message.value = t('puzzle.offlineCheckLater')
    else message.value = t('logical.mistakes')
  } finally {
    checking.value = false
  }
}

// "Tipp" / "Prüfen" from LogicalDisplay. The server knows the German values,
// so the table is mapped (the grid holds indexes only).
async function assist (kind, state) {
  const table = state.table.map(row => row.map((cell, j) =>
    (cell == null ? null : view.value.toCanonical(j + 1, cell))))
  try {
    const { data } = await PuzzleService.assist(props.puzzle.id, kind, { grid: state.grid, table })
    assisted.value = true
    started.value = true
    save()
    display.value?.showAssist(kind, data)
  } catch (error) {
    display.value?.showAssist(kind, null, apiErrorMessage(error))
  }
}

function finish () {
  solved.value = true
  message.value = t('logical.solved')
  clearTimeout(saveTimer)
  save()
  emit('solved')
}

// The answer given offline has been checked by now.
watch(() => props.offlineResult, (result) => {
  if (!result || solved.value) return
  if (result.solved) finish()
  else message.value = t('logical.mistakes')
})

let timer = null
function tick () {
  if (started.value && !solved.value && document.visibilityState === 'visible') {
    elapsed.value += 1
    if (elapsed.value % 10 === 0) save()
  }
}

onMounted(() => { timer = window.setInterval(tick, 1000) })
onBeforeUnmount(() => {
  window.clearInterval(timer)
  clearTimeout(saveTimer)
  save()
})
</script>

<style lang="scss" scoped>
@import '../engine/board.scss';

.check-solution {
  display: flex;
  align-items: center;
  gap: 15px;
  margin-top: 20px;

  .tutorial-hot {
    box-shadow: 0 0 0 3px var(--lv-surface, #ffffff), 0 0 0 6px var(--type, #262664);
  }

  .success-icon {
    margin: 0 10px;
  }

  .solution-message {
    margin: 0;
    font-size: 16px;
  }
}
</style>
