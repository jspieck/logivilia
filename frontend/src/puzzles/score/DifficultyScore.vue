<template>
  <section class="card score-card" :class="{ record: flag === 'allTime', personal: flag === 'mine' }">
    <h2>{{ $t('difficultyScore.title') }}</h2>
    <!-- Always the same height, with or without a score: the cards below must not move. -->
    <div class="score-now" :class="{ old: shown !== null && score === null }">
      <p class="score-value">{{ shown !== null ? format(shown) : '–' }}</p>
      <p v-if="shown !== null" class="score-level">
        <strong>{{ $t('difficultyScore.level', { n: level }) }}</strong>
        <span class="muted">{{ rangeText }}</span>
      </p>
      <p v-else class="score-level muted">{{ $t(`difficultyScore.${checking ? 'checking' : stale ? 'stale' : 'waiting'}`) }}</p>
      <div class="score-rank">
        <p v-if="flag" class="score-flag">
          <ion-icon name="trophy"></ion-icon>
          {{ flag === 'allTime' ? $t('difficultyScore.newAllTime') : $t('difficultyScore.newMine') }}
        </p>
        <!-- How far to the all-time record, on a log scale (scores span millions) -->
        <div v-else-if="shown !== null && best" class="score-bar" :title="$t('difficultyScore.toRecord', { percent: percentOfRecord })">
          <span :style="{ width: `${barWidth}%` }"></span>
        </div>
      </div>
    </div>

    <dl v-if="loaded" class="score-board">
      <dt>{{ $t('difficultyScore.allTime') }}</dt>
      <dd>
        <template v-if="best">
          <strong>{{ format(best.score) }}</strong>
          <router-link :to="`/puzzle/${best.id}`" class="muted">{{ best.author ? $t('difficultyScore.by', { name: nameOf(best), author: best.author }) : $t('difficultyScore.named', { name: nameOf(best) }) }}</router-link>
        </template>
        <span v-else class="muted">{{ $t('difficultyScore.none') }}</span>
      </dd>
      <template v-if="mine">
        <dt>{{ $t('difficultyScore.mine') }}</dt>
        <dd>
          <strong>{{ format(mine.score) }}</strong>
          <span class="muted">{{ mine.id === editId ? $t('difficultyScore.thisPuzzle') : $t('difficultyScore.named', { name: nameOf(mine) }) }}</span>
        </dd>
      </template>
    </dl>
    <p class="muted explain">{{ $t(EXPLAIN[type]) }}</p>
  </section>
</template>

<script setup>
// The open-ended difficulty score of the puzzle being drawn
// (shared/puzzles/difficultyScore.js, computed by the editor's worker) next
// to the all-time record and the creator's own best (GET /puzzles/records).
import { ref, computed, watch, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import PuzzleService from '@/services/PuzzleService'
import { usePuzzleName } from '../puzzleName'
import { difficultyLevel, levelRange } from '@shared/puzzles/difficultyScore.js'

const EXPLAIN = {
  nonogram: 'difficultyScore.explainNonogram',
  linelog: 'difficultyScore.explainLinelog',
  blocklog: 'difficultyScore.explainBlocklog',
  nonogram3d: 'difficultyScore.explainNonogram3d'
}

const props = defineProps({
  type: { type: String, required: true },
  // The current drawing's score, or null while it is not unique.
  score: { type: Number, default: null },
  checking: { type: Boolean, default: false },
  // The drawing has changed since the last check and no check is running.
  stale: { type: Boolean, default: false },
  // The puzzle being edited, so it does not compete with its own saved score.
  editId: { type: Number, default: null }
})

const { t, locale } = useI18n()
const nameOf = usePuzzleName()
const top = ref([])
const mine = ref(null)
const loaded = ref(false)

const format = n => Number(n).toLocaleString(locale.value)

// Until a changed drawing is checked, its last score stays (pale).
const shown = ref(props.score)
watch(() => [props.score, props.checking, props.stale], ([score, checking, stale]) => {
  if (score !== null || !(checking || stale)) shown.value = score
})

// The difficulty 1-5 this score gives, and where its range starts and ends.
const level = computed(() => difficultyLevel(shown.value))
const rangeText = computed(() => {
  const [from, to] = levelRange(level.value)
  return to === null
    ? t('difficultyScore.rangeOpen', { from: format(from) })
    : t('difficultyScore.range', { from: format(from), to: format(to) })
})

// The record to beat: the best published puzzle other than this one.
const best = computed(() => top.value.find(entry => entry.id !== props.editId) || null)
const myBest = computed(() => (mine.value && mine.value.id !== props.editId ? mine.value : null))

const flag = computed(() => {
  if (shown.value === null || !loaded.value || shown.value <= 0) return null
  if (!best.value || shown.value > best.value.score) return best.value ? 'allTime' : null
  if (myBest.value && shown.value > myBest.value.score) return 'mine'
  return null
})

const percentOfRecord = computed(() => {
  if (!best.value || shown.value === null) return 0
  const share = (shown.value / best.value.score) * 100
  return share < 1 ? share.toLocaleString(locale.value, { maximumSignificantDigits: 2 }) : Math.floor(share)
})
const barWidth = computed(() => {
  if (!best.value || shown.value === null) return 0
  return Math.min(100, (Math.log10(shown.value + 1) / Math.log10(best.value.score + 1)) * 100)
})

onMounted(async () => {
  try {
    const { data } = await PuzzleService.records(props.type)
    top.value = data.top || []
    mine.value = data.mine || null
  } catch {
    // Without the board the score still shows.
  }
  loaded.value = true
})
</script>

<style lang="scss" scoped>
@import '../engine/editor.scss';

.score-now.old { opacity: 0.45; }

// The range can take a second line.
.score-level { min-height: 44px; align-content: flex-start; }

.score-rank { min-height: 32px; }

.score-value {
  font-size: 28px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.01em;
  margin: 2px 0 6px;
}

.score-level {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 8px;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  margin-bottom: 8px;
}

.score-flag {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  margin-bottom: 8px;

  ion-icon { font-size: 18px; }
}

.record .score-flag { color: var(--lv-warning-text, #b45309); }

.personal .score-flag { color: var(--lv-success-text, #16a34a); }

.score-bar {
  height: 6px;
  background: var(--lv-border, #e5e7eb);
  margin-bottom: 10px;

  span {
    display: block;
    height: 100%;
    background: var(--accent, #2563eb);
  }
}

.score-board {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 10px;
  font-size: 14px;
  margin: 0 0 8px;

  dt { color: var(--lv-muted, #6b7280); }
  dd { margin: 0; font-variant-numeric: tabular-nums; }
  dd .muted { display: block; }
}

.explain { margin: 0; }
</style>
