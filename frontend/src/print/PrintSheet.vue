<template>
  <article class="print-sheet" :class="`is-${puzzle.type}`">
    <header class="print-sheet-head">
      <div class="print-sheet-title">
        <p class="print-sheet-kicker">
          <span class="print-sheet-type">{{ t(`puzzleTypes.${puzzle.type}`) }}</span>
          <span v-if="number">· {{ t('print.number', { n: number }) }}</span>
        </p>
        <h2>{{ name }}</h2>
        <p class="print-sheet-meta">
          <span v-if="puzzle.author">{{ t('print.by', { author: puzzle.author }) }}</span>
          <span class="print-sheet-dots" :title="t('print.difficulty', { n: difficulty })">
            {{ t('overview.difficulty') }}
            <i v-for="d in 5" :key="d" :class="{ on: d <= difficulty }"></i>
          </span>
          <span v-if="size">{{ size }}</span>
        </p>
      </div>
      <div class="print-sheet-qr">
        <QrCode :value="url" />
        <p><strong>{{ t('print.scan') }}</strong><br>{{ shortUrl }}</p>
      </div>
    </header>

    <p class="print-sheet-rules">{{ t(`print.rules.${puzzle.type}`) }}</p>
    <p v-if="multiColour" class="print-sheet-rules is-colour">{{ t('print.colorHint') }}</p>

    <div class="print-sheet-body">
      <PrintNonogram v-if="puzzle.type === 'nonogram'" :puzzle="puzzle" :max-height="gridHeight" />
      <PrintLinelog v-else-if="puzzle.type === 'linelog' || puzzle.type === 'blocklog'" :puzzle="puzzle" :max-height="gridHeight" />
      <PrintLogical v-else-if="puzzle.type === 'logical'" :puzzle="puzzle" />
    </div>
  </article>
</template>

<script setup>
// One puzzle as an A4 page: title, author, difficulty, a QR code back to the
// puzzle online, the short rules, and the empty puzzle. Used by the print
// view of a puzzle and by the Rätselhefte.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePuzzleName } from '@/puzzles/puzzleName'
import QrCode from './QrCode.vue'
import PrintNonogram from './PrintNonogram.vue'
import PrintLinelog from './PrintLinelog.vue'
import PrintLogical from './PrintLogical.vue'
import { fillCount } from './printGeometry'

const props = defineProps({
  puzzle: { type: Object, required: true },
  // Position in a booklet, shown as "Nr. 3".
  number: { type: Number, default: null }
})

const { t } = useI18n()
const puzzleName = usePuzzleName()
const name = computed(() => puzzleName(props.puzzle))
const difficulty = computed(() => Math.min(5, Math.max(1, Number(props.puzzle.difficulty) || 1)))
const size = computed(() => (props.puzzle.width && props.puzzle.height ? `${props.puzzle.width} × ${props.puzzle.height}` : ''))
const multiColour = computed(() => props.puzzle.type !== 'logical' && fillCount(props.puzzle.colors) > 1)

const url = computed(() => `${window.location.origin}/puzzle/${props.puzzle.id}`)
const shortUrl = computed(() => `${window.location.host}/puzzle/${props.puzzle.id}`)

// Room left for the grid under header and rules (A4 minus margins).
const gridHeight = computed(() => (multiColour.value ? 212 : 220))
</script>
