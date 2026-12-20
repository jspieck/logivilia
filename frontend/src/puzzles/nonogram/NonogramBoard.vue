<template>
  <div ref="root" class="board" :class="{ 'is-solved': solved, expanded }">
    <div v-if="!solved" class="toolbar">
      <div class="tool-group palette" role="radiogroup" :aria-label="t('nonogram.colour')">
        <button
          v-for="(entry, i) in palette"
          :key="entry.value"
          class="swatch"
          :class="{ active: selected === entry.value, 'dot-tool': entry.value === DOT }"
          :style="entry.value === DOT ? null : { backgroundColor: entry.color }"
          :title="entry.value === DOT ? t('nonogram.markEmpty') : t('nonogram.colourN', { n: i + 1 })"
          role="radio"
          :aria-checked="selected === entry.value"
          @click="selected = entry.value"
        ><template v-if="entry.value === DOT"><span class="swatch-dot" aria-hidden="true"></span><span class="swatch-label">{{ t('nonogram.dot') }}</span></template></button>
      </div>

      <div v-if="touchScreen" class="tool-group">
        <button class="tool labelled" :class="{ active: tapCycle }" :title="t('nonogram.tapCycleTitle')"
                :aria-pressed="tapCycle" @click="tapCycle = !tapCycle">
          <ion-icon name="repeat-outline"></ion-icon>
          <span>{{ t('nonogram.tapCycle') }}</span>
        </button>
      </div>

      <div class="tool-group">
        <button class="tool" :title="t('nonogram.undo')" :disabled="!history.canUndo.value" @click="undo">
          <ion-icon name="return-up-back-outline"></ion-icon>
        </button>
        <button class="tool" :title="t('nonogram.redo')" :disabled="!history.canRedo.value" @click="redo">
          <ion-icon name="return-up-forward-outline"></ion-icon>
        </button>
      </div>

      <div class="tool-group">
        <button class="tool labelled" :title="t('nonogram.hintTitle')" @click="showHint">
          <ion-icon name="bulb-outline"></ion-icon><span>{{ t('nonogram.hint') }}</span>
        </button>
        <button class="tool labelled" :title="t('nonogram.checkTitle')" @click="checkMistakes">
          <ion-icon name="checkmark-done-outline"></ion-icon><span>{{ t('nonogram.check') }}</span>
        </button>
        <button class="tool" :title="t('nonogram.restart')" @click="restart">
          <ion-icon name="refresh-outline"></ion-icon>
        </button>
      </div>

      <div class="tool-group">
        <button class="tool" :title="t('nonogram.zoomOut')" @click="zoom.zoomOut"><ion-icon name="remove-outline"></ion-icon></button>
        <button class="tool" :title="t('nonogram.zoomIn')" @click="zoom.zoomIn"><ion-icon name="add-outline"></ion-icon></button>
        <button class="tool labelled" :title="expanded ? t('nonogram.closeExpandedTitle') : t('nonogram.expandTitle')"
                :aria-pressed="expanded" @click="toggleExpanded">
          <ion-icon :name="expanded ? 'contract-outline' : 'expand-outline'"></ion-icon>
          <span>{{ expanded ? t('common.close') : t('nonogram.expand') }}</span>
        </button>
      </div>

      <div class="timer grid-size" :title="t('nonogram.gridSize')"><ion-icon name="grid-outline"></ion-icon>{{ t('nonogram.sizeValue', { width, height }) }}</div>
      <div v-if="timerShown" class="timer" :title="t('nonogram.time')"><ion-icon name="time-outline"></ion-icon>{{ formatTime(elapsed) }}</div>
    </div>

    <!-- Always takes its space, so the grid doesn't jump when a message appears. -->
    <p v-if="!solved" class="board-message" :class="[message?.kind, { empty: !message }]" role="status">
      {{ message?.text }}
    </p>

    <div class="grid-area" v-on="pinch.handlers">
      <svg
        class="nonogram"
        :width="left + width * cell + 2"
        :height="top + height * cell + 2"
        :style="{ '--cell': `${cell}px` }"
      >
        <!-- Clue backgrounds, hover and status per line -->
        <g v-if="!solved">
          <rect v-for="y in height" :key="`rbg${y}`" :x="0" :y="top + (y - 1) * cell" :width="left" :height="cell"
                :class="lineClass('row', y - 1)" class="clue-bg" />
          <rect v-for="x in width" :key="`cbg${x}`" :x="left + (x - 1) * cell" :y="0" :width="cell" :height="top"
                :class="lineClass('column', x - 1)" class="clue-bg" />

          <!-- Row clues, right-aligned -->
          <template v-for="(clues, y) in rowClues" :key="`r${y}`">
            <g v-for="(block, i) in clues" :key="i" class="clue"
               :class="{ done: isDone('row', y, i) }"
               :transform="`translate(${left - (clues.length - i) * cell}, ${top + y * cell})`"
               @click="clueClick('row', y, i, block)"
               @contextmenu.prevent="toggleCross('row', y, i)">
              <rect v-if="multiColour" :width="cell - 2" :height="cell - 2" x="1" y="1" rx="3" :fill="colourOf(block[0])" />
              <text :x="cell / 2" :y="cell / 2 + 1" :style="multiColour ? { fill: textColourOf(block[0]) } : null">{{ block[1] }}</text>
              <line v-if="isDone('row', y, i)" class="strike" :x1="cell * 0.2" :y1="cell * 0.8" :x2="cell * 0.8" :y2="cell * 0.2" />
            </g>
          </template>

          <!-- Column clues, bottom-aligned -->
          <template v-for="(clues, x) in columnClues" :key="`c${x}`">
            <g v-for="(block, i) in clues" :key="i" class="clue"
               :class="{ done: isDone('column', x, i) }"
               :transform="`translate(${left + x * cell}, ${top - (clues.length - i) * cell})`"
               @click="clueClick('column', x, i, block)"
               @contextmenu.prevent="toggleCross('column', x, i)">
              <rect v-if="multiColour" :width="cell - 2" :height="cell - 2" x="1" y="1" rx="3" :fill="colourOf(block[0])" />
              <text :x="cell / 2" :y="cell / 2 + 1" :style="multiColour ? { fill: textColourOf(block[0]) } : null">{{ block[1] }}</text>
              <line v-if="isDone('column', x, i)" class="strike" :x1="cell * 0.2" :y1="cell * 0.8" :x2="cell * 0.8" :y2="cell * 0.2" />
            </g>
          </template>

          <!-- Clue grid lines -->
          <path :d="clueLines" class="clue-lines" />
        </g>

        <!-- Main grid -->
        <svg ref="gridEl" :x="left" :y="top" :width="width * cell + 2" :height="height * cell + 2"
             class="main-grid" :class="{ solved }" v-on="gridHandlers">
          <rect :width="width * cell" :height="height * cell" class="board-bg" :style="boardFill ? { fill: boardFill } : null" />

          <!-- Hover cross -->
          <template v-if="hover && !solved">
            <rect :x="0" :y="hover.y * cell" :width="width * cell" :height="cell" class="hover-line" />
            <rect :x="hover.x * cell" :y="0" :width="cell" :height="height * cell" class="hover-line" />
          </template>

          <!-- Hint line -->
          <rect v-if="hintLine" class="hint-line" v-bind="hintLine" />

          <!-- Lesson: lines to look at (tutorials only) -->
          <rect v-for="band in lessonBands" :key="`lb${band.key}`" class="lesson-band"
                :x="band.x" :y="band.y" :width="band.width" :height="band.height" />

          <!-- Cells; while dragging, the cells the drag would change are drawn faded -->
          <template v-for="c in paintedCells" :key="c.i">
            <rect v-if="c.value > 0" :x="c.x * cell" :y="c.y * cell" :width="cell" :height="cell" :fill="colourOf(c.value)"
                  :class="{ pending: c.pending }" />
            <circle v-else-if="!solved" :cx="c.x * cell + cell / 2" :cy="c.y * cell + cell / 2" :r="Math.max(cell * 0.11, 1.5)" class="dot"
                    :class="{ pending: c.pending }" :style="dotStyle" />
            <!-- A drag preview in a colour close to the board (white on a light
                 sky) would hardly show: a frame in a contrasting colour marks it. -->
            <rect v-if="c.pending && c.value > 0" class="pending-frame" :x="c.x * cell + 1.5" :y="c.y * cell + 1.5"
                  :width="cell - 3" :height="cell - 3" :stroke="pendingStroke" />
          </template>

          <!-- Hint cells and mistakes -->
          <g v-for="c in hintCells" :key="`h${c.x}-${c.y}`" class="hint-cell"
             :transform="`translate(${c.x * cell}, ${c.y * cell})`">
            <rect v-if="c.value > 0" :x="cell * 0.2" :y="cell * 0.2" :width="cell * 0.6" :height="cell * 0.6"
                  :fill="colourOf(c.value)" class="hint-preview" />
            <circle v-else :cx="cell / 2" :cy="cell / 2" :r="Math.max(cell * 0.11, 1.5)" class="hint-preview dot" />
            <rect x="2" y="2" :width="cell - 4" :height="cell - 4" class="hint-frame" />
          </g>
          <g v-for="i in mistakes" :key="`m${i}`" class="mistake"
             :transform="`translate(${(i % width) * cell}, ${Math.floor(i / width) * cell})`">
            <rect :width="cell" :height="cell" />
            <path :d="`M ${cell * 0.25} ${cell * 0.25} L ${cell * 0.75} ${cell * 0.75} M ${cell * 0.75} ${cell * 0.25} L ${cell * 0.25} ${cell * 0.75}`" />
          </g>

          <!-- Grid lines: thin per cell, thick every 5 -->
          <template v-if="!solved">
            <path :d="gridLines.thin" class="grid-thin" />
            <path :d="gridLines.thick" class="grid-thick" />
          </template>

          <!-- Lesson: outlines of the lines, cells to look at, fill or mark -->
          <g v-if="lesson" class="lesson-marks">
            <rect v-for="band in lessonBands" :key="`lo${band.key}`" class="lesson-line"
                  :x="band.x + 1" :y="band.y + 1" :width="band.width - 2" :height="band.height - 2" />
            <g v-for="c in lessonCells" :key="`lc${c.x}-${c.y}`" :class="['lesson-cell', c.kind]"
               :transform="`translate(${c.x * cell}, ${c.y * cell})`">
              <rect v-if="c.kind === 'fill'" :x="cell * 0.22" :y="cell * 0.22" :width="cell * 0.56" :height="cell * 0.56"
                    :fill="colourOf(c.value)" class="lesson-preview" />
              <circle v-else-if="c.kind === 'dot'" :cx="cell / 2" :cy="cell / 2" :r="Math.max(cell * 0.11, 1.5)" class="lesson-preview" />
              <rect x="2" y="2" :width="cell - 4" :height="cell - 4" rx="2" class="lesson-frame" />
            </g>
          </g>

          <!-- Drag length -->
          <g v-if="dragText" class="drag-count" :transform="`translate(${dragLabel.x}, ${dragLabel.y})`">
            <rect :x="-dragLabelWidth / 2" y="-11" :width="dragLabelWidth" height="22" rx="11" />
            <text>{{ dragText }}</text>
          </g>
        </svg>
      </svg>
    </div>

    <p v-if="solved" class="solved-time">{{ t('nonogram.solvedIn', { time: formatTime(elapsed) }) }}</p>
    <p v-else class="help">
      {{ touchScreen ? (tapCycle ? t('nonogram.helpTouchCycle') : t('nonogram.helpTouch')) : t('nonogram.help') }} ·
      {{ multiColour ? t('nonogram.helpClueMulti') : t('nonogram.helpClue') }} ·
      {{ t('nonogram.helpHint') }}
    </p>
  </div>
</template>

<script setup>
// Nonogram board.
//
// Cell values (shared/puzzles/nonogramPlay.js): -1 unknown, 0 dot (the
// player is sure it's empty), k >= 1 colour k of the puzzle. Unknown cells
// count as empty for "solved", so dots are optional.
//
// Left button sets the selected colour, right button a dot; pressing a cell
// that already has that value clears it instead. A drag covers the rectangle
// from the pressed cell to the pointer (a row or column when dragged
// straight), is shown faded until the button is released, and only fills
// unknown cells, so it never destroys work. Clues of a
// line are crossed off when they are certainly placed, and turn red when the
// line can no longer match. "Tipp" and "Prüfen" use the shared solver.
// Progress and time are saved per puzzle (localStorage, and the server for
// logged-in players); see ../engine/progress.js.

import { showTimer } from '@/settings/account'
import { useMainStore } from '@/store/store'
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  UNKNOWN, DOT, lineStatus, rowOf, columnOf, nextHint, solutionFromClues,
  wrongCells, dragRect, dragAction, applyDrag
} from '@shared/puzzles/nonogramPlay.js'
import { useGridPointer } from '../engine/useGridPointer'
import { useHistory } from '../engine/useHistory'
import { useZoom } from '../engine/useZoom'
import { usePinchZoom } from '../engine/usePinchZoom'
import { useTouchScreen, useStoredFlag } from '../engine/useTouch'
import { readProgress, saveProgress, clearProgress, formatTime } from '../engine/progress'
import { textColorFor, playBackground } from '../engine/colors'
import { useTutorial } from '@/tutorials/index.js'

const props = defineProps({
  puzzle: { type: Object, required: true },
  submit: { type: Function, required: true },
  // Unused: the clues prove a nonogram solved, offline too (see PuzzlePage).
  offlineResult: { type: Object, default: null }
})
const emit = defineEmits(['solved'])
const { t } = useI18n()

const root = ref(null)
const zoom = useZoom({ base: 25, min: 12, step: 3 })
const cell = zoom.cellSize
const history = useHistory()

const width = computed(() => Number(props.puzzle.width))
const height = computed(() => Number(props.puzzle.height))
const rowClues = computed(() => props.puzzle.rowClues || [])
const columnClues = computed(() => props.puzzle.columnClues || [])
// Stored encoding: colour k is colors[k - 1]; the last colour is the background.
const fillColours = computed(() => props.puzzle.colors.slice(0, -1))
const backgroundColour = computed(() => props.puzzle.colors[props.puzzle.colors.length - 1])
// While playing, a coloured background shows too (a white fill colour must
// stand out); solved, the picture shows its real background, white included.
const boardFill = computed(() => (solved.value ? backgroundColour.value : playBackground(props.puzzle.colors)))
const dotStyle = computed(() => (boardFill.value && !solved.value ? { fill: textColorFor(boardFill.value, '#4b5563', '#e5e7eb') } : null))
const multiColour = computed(() => fillColours.value.length > 1)
const colourOf = k => fillColours.value[k - 1] || '#000000'
const textColourOf = k => textColorFor(colourOf(k))

// Only the colours this puzzle's clues use (a mosaic tile often uses a few
// of the puzzle's colours); every colour appears in some row clue.
const usedValues = computed(() => {
  const used = new Set()
  for (const line of rowClues.value) for (const block of line) used.add(Number(block[0]))
  return used
})
const palette = computed(() => [
  ...fillColours.value
    .map((color, i) => ({ value: i + 1, color }))
    .filter(entry => usedValues.value.size === 0 || usedValues.value.has(entry.value)),
  { value: DOT, color: '#ffffff' }
])
const firstColour = () => palette.value[0].value === DOT ? 1 : palette.value[0].value
const selected = ref(firstColour())
// The colour picked last, for the secondary click while the dot is selected.
const lastColour = ref(selected.value)
// The drag preview's frame: dark on light boards, light on dark ones.
const pendingStroke = computed(() => textColorFor(boardFill.value || '#ffffff', '#1f2937', '#f9fafb'))
watch(selected, value => { if (value !== DOT) lastColour.value = value })

const state = ref([])
// The grid a running drag would leave; only committed on release.
const pending = ref(null)
const solved = ref(false)

// Clue areas; gone once solved, so the picture stands on its own.
const left = computed(() => (solved.value ? 0 : Math.max(1, ...rowClues.value.map(c => c.length)) * cell.value + 4))
const top = computed(() => (solved.value ? 0 : Math.max(1, ...columnClues.value.map(c => c.length)) * cell.value + 4))
const elapsed = ref(0)
// Settings › Rätsel-Einstellungen: the time is measured either way.
const timerShown = computed(() => showTimer(useMainStore()))
const started = ref(false)
// "Tipp" or "Prüfen" was used: the time then does not count for the
// best-time boards (PuzzlePage). Saved with the game.
const assisted = ref(false)
const crossed = ref(new Set())
const hover = ref(null)
const message = ref(null)
const hint = ref(null)
const mistakes = ref([])
// Großansicht: the board covers the whole window, sized to fit both ways.
const expanded = ref(false)
let solution = null

// ---------------------------------------------------------------------------
// Line status and clue crossing
// ---------------------------------------------------------------------------

const rowStatus = computed(() => rowClues.value.map((clues, y) => lineStatus(rowOf(state.value, width.value, y), clues)))
const columnStatus = computed(() => columnClues.value.map((clues, x) =>
  lineStatus(columnOf(state.value, width.value, height.value, x), clues)))
const statusOf = (axis, index) => (axis === 'row' ? rowStatus.value : columnStatus.value)[index]

const crossKey = (axis, index, i) => `${axis}:${index}:${i}`
const isDone = (axis, index, i) => statusOf(axis, index)?.done[i] || crossed.value.has(crossKey(axis, index, i))
// Multi-colour: clicking a clue picks its colour (quick switch while solving);
// right-click crosses it off. Single colour: click crosses it off.
const clueClick = (axis, index, i, block) => {
  if (multiColour.value) selected.value = block[0]
  else toggleCross(axis, index, i)
}
const toggleCross = (axis, index, i) => {
  const next = new Set(crossed.value)
  const key = crossKey(axis, index, i)
  next.has(key) ? next.delete(key) : next.add(key)
  crossed.value = next
  save()
}

const lineClass = (axis, index) => {
  const status = statusOf(axis, index)
  const hovered = hover.value && (axis === 'row' ? hover.value.y : hover.value.x) === index
  const hinted = hint.value && hint.value.axis === axis && hint.value.index === index
  return {
    hovered,
    complete: status?.complete,
    error: status?.error,
    hinted,
    lesson: lessonLines.value[axis].has(index)
  }
}

// ---------------------------------------------------------------------------
// Drawing helpers
// ---------------------------------------------------------------------------

// During a drag, cells it would change carry `pending`: the new value, or
// the old one when the drag clears it.
const paintedCells = computed(() => {
  const cells = []
  const next = pending.value
  state.value.forEach((value, i) => {
    const x = i % width.value
    const y = Math.floor(i / width.value)
    const shown = next ? next[i] : value
    if (shown !== value) {
      cells.push({ i, value: shown === UNKNOWN ? value : shown, x, y, pending: true })
    } else if (value !== UNKNOWN) {
      cells.push({ i, value, x, y })
    }
  })
  return cells
})

const gridLines = computed(() => {
  const w = width.value * cell.value
  const h = height.value * cell.value
  let thin = ''
  let thick = ''
  for (let x = 0; x <= width.value; x++) {
    const d = `M ${x * cell.value} 0 V ${h} `
    if (x % 5 === 0 || x === width.value) thick += d; else thin += d
  }
  for (let y = 0; y <= height.value; y++) {
    const d = `M 0 ${y * cell.value} H ${w} `
    if (y % 5 === 0 || y === height.value) thick += d; else thin += d
  }
  return { thin, thick }
})

const clueLines = computed(() => {
  let d = ''
  for (let y = 0; y <= height.value; y += 1) {
    if (y % 5 === 0) d += `M 0 ${top.value + y * cell.value} H ${left.value} `
  }
  for (let x = 0; x <= width.value; x += 1) {
    if (x % 5 === 0) d += `M ${left.value + x * cell.value} 0 V ${top.value} `
  }
  return d
})

const hintLine = computed(() => {
  if (!hint.value) return null
  const { axis, index } = hint.value
  return axis === 'row'
    ? { x: 0, y: index * cell.value, width: width.value * cell.value, height: cell.value }
    : { x: index * cell.value, y: 0, width: cell.value, height: height.value * cell.value }
})
// Hinted cells the player has not set to the suggested value yet.
const hintCells = computed(() => (hint.value?.cells || [])
  .filter(c => state.value[c.y * width.value + c.x] !== c.value))
const hintAt = pos => hintCells.value.find(c => c.x === pos.x && c.y === pos.y)

// ---------------------------------------------------------------------------
// Lessons (/lernen, ../../tutorials/nonogram.js): only inside a lesson is
// `tutorial` set. Draws the step's highlight ({ rows, columns, cells, fill,
// dots }) in the type colour and reports { width, height, cells } after every
// change of the grid.
// ---------------------------------------------------------------------------

const tutorial = useTutorial()
const lesson = computed(() => (tutorial && !solved.value ? tutorial.highlight : null))
const lessonLines = computed(() => ({
  row: new Set(lesson.value?.rows || []),
  column: new Set(lesson.value?.columns || [])
}))
const lessonBands = computed(() => [
  ...[...lessonLines.value.row].map(y => ({ key: `r${y}`, x: 0, y: y * cell.value, width: width.value * cell.value, height: cell.value })),
  ...[...lessonLines.value.column].map(x => ({ key: `c${x}`, x: x * cell.value, y: 0, width: cell.value, height: height.value * cell.value }))
])
// Cells still to do (fill / dot) and cells to look at; done ones disappear.
const lessonCells = computed(() => {
  const h = lesson.value
  if (!h) return []
  const valueAt = (x, y) => state.value[y * width.value + x]
  return [
    ...(h.cells || []).map(([x, y]) => ({ x, y, kind: 'look' })),
    ...(h.fill || []).map(([x, y, value = 1]) => ({ x, y, value, kind: 'fill' })),
    ...(h.dots || []).map(([x, y]) => ({ x, y, value: DOT, kind: 'dot' }))
  ].filter(c => c.kind === 'look' || valueAt(c.x, c.y) !== c.value)
})

function reportTutorial () {
  tutorial?.report({ width: width.value, height: height.value, cells: [...state.value] })
}

// ---------------------------------------------------------------------------
// Progress: localStorage per puzzle, mirrored to the server for logged-in
// players (../engine/progress.js)
// ---------------------------------------------------------------------------

function save () {
  if (solved.value) {
    clearProgress('nonogram', props.puzzle.id)
    return
  }
  // Nothing to keep yet (also after "Neu starten").
  if (!started.value) return
  saveProgress('nonogram', props.puzzle.id, {
    w: width.value, h: height.value, cells: state.value, elapsed: elapsed.value, crossed: [...crossed.value],
    assisted: assisted.value
  })
}

function load () {
  const saved = readProgress('nonogram', props.puzzle.id)
  if (saved && saved.w === width.value && saved.h === height.value &&
      Array.isArray(saved.cells) && saved.cells.length === width.value * height.value) {
    return saved
  }
  return null
}

// ---------------------------------------------------------------------------
// Game flow
// ---------------------------------------------------------------------------

const answer = () => Array.from({ length: height.value }, (_, y) =>
  rowOf(state.value, width.value, y).map(v => (v === UNKNOWN ? 0 : v)))

function checkSolved () {
  if (solved.value) return
  if (rowStatus.value.every(s => s.complete) && columnStatus.value.every(s => s.complete)) {
    solved.value = true
    hover.value = null
    if (expanded.value) toggleExpanded()
    clearFeedback()
    save()
    emit('solved')
    // The clues prove it is solved; this records it for logged-in players.
    props.submit(answer(), { seconds: elapsed.value, verified: true, assisted: assisted.value })
  }
}

function clearFeedback () {
  hint.value = null
  mistakes.value = []
  message.value = null
}

function reset () {
  const saved = load()
  state.value = saved ? saved.cells : new Array(width.value * height.value).fill(UNKNOWN)
  elapsed.value = saved ? saved.elapsed || 0 : 0
  crossed.value = new Set(saved ? saved.crossed || [] : [])
  assisted.value = Boolean(saved && saved.assisted)
  started.value = Boolean(saved)
  solved.value = false
  solution = null
  selected.value = firstColour()
  clearFeedback()
  history.reset(state.value)
  if (saved) message.value = { kind: 'info', text: t('common.restored') }
  reportTutorial()
}
watch(() => props.puzzle, () => { reset(); fitToScreen() }, { immediate: true })

function commit (next) {
  if (next.every((v, i) => v === state.value[i])) return
  state.value = next
  history.push(next)
  started.value = true
  save()
  reportTutorial()
  checkSolved()
}

const undo = () => {
  const previous = history.undo()
  if (previous) { clearFeedback(); state.value = previous; save(); reportTutorial() }
}
const redo = () => {
  const next = history.redo()
  if (next) { clearFeedback(); state.value = next; save(); reportTutorial(); checkSolved() }
}

function restart () {
  if (started.value && !window.confirm(t('nonogram.restartConfirm'))) return
  clearProgress('nonogram', props.puzzle.id)
  reset()
}

function markAssisted () {
  assisted.value = true
  started.value = true
  save()
}

function showHint () {
  markAssisted()
  mistakes.value = []
  const result = nextHint(state.value, { rowClues: rowClues.value, columnClues: columnClues.value })
  const name = (axis, index) => t(axis === 'row' ? 'nonogram.row' : 'nonogram.column', { n: index + 1 })
  if (result.kind === 'error') {
    hint.value = { axis: result.axis, index: result.index, cells: [] }
    message.value = { kind: 'error', text: t('nonogram.lineError', { line: name(result.axis, result.index) }) }
  } else if (result.kind === 'line') {
    hint.value = { axis: result.axis, index: result.index, cells: result.cells }
    message.value = {
      kind: 'info',
      text: t('nonogram.lineHint', { line: name(result.axis, result.index), n: result.cells.length }, result.cells.length)
    }
  } else if (result.kind === 'cross') {
    hint.value = { axis: null, index: null, cells: [{ x: result.x, y: result.y, value: result.value }] }
    message.value = {
      kind: 'info',
      text: t('nonogram.crossHint', { row: result.y + 1, column: result.x + 1 })
    }
  } else if (result.kind === 'stuck') {
    hint.value = null
    message.value = {
      kind: 'info',
      text: t('nonogram.stuck')
    }
  } else {
    message.value = { kind: 'info', text: t('nonogram.allFilled') }
  }
}

function checkMistakes () {
  markAssisted()
  hint.value = null
  if (!solution) solution = solutionFromClues({ rowClues: rowClues.value, columnClues: columnClues.value })
  if (!solution) {
    message.value = { kind: 'error', text: t('nonogram.checkUnavailable') }
    return
  }
  mistakes.value = wrongCells(state.value, solution)
  message.value = mistakes.value.length
    ? { kind: 'error', text: t('nonogram.mistakes', mistakes.value.length) }
    : { kind: 'success', text: t('nonogram.allCorrect') }
}

// ---------------------------------------------------------------------------
// Pointer input
// ---------------------------------------------------------------------------

let dragStart = null
let before = null
let action = null
// "7" for a line, "3 × 4" for a rectangle; empty for a single cell.
const dragText = ref('')
const dragLabelWidth = computed(() => Math.max(28, dragText.value.length * 8 + 12))
const dragLabel = ref({ x: 0, y: 0 })

function endDrag () {
  pending.value = null
  dragText.value = ''
  dragStart = null
}

const pointer = useGridPointer({
  cellSize: cell,
  width,
  height,
  enabled: () => !solved.value,
  onStart (pos, event) {
    // A left click on a hinted cell sets the suggested value (and picks that
    // colour), and keeps the remaining hint cells visible.
    // Secondary click: the right button, or Ctrl+click (a Mac's usual
    // right-click; on other systems Ctrl+click does nothing else here).
    const secondary = event.button === 2 || (event.ctrlKey && event.pointerType === 'mouse')
    const hinted = !secondary && hintAt(pos)
    if (hinted) {
      mistakes.value = []
      if (hinted.value > 0) selected.value = hinted.value
    } else {
      clearFeedback()
    }
    dragStart = pos
    before = [...state.value]
    const current = before[pos.y * width.value + pos.x]
    if (tapCycle.value && touchScreen.value && !hinted && event.pointerType !== 'mouse') {
      // Tap to cycle: unknown -> colour -> dot -> unknown; a drag carries the
      // new value of the first cell along the line.
      const next = cycleValue(current)
      action = next === UNKNOWN ? { mode: 'clear', value: current } : { mode: 'set', value: next }
    } else {
      // With the dot selected, the secondary click fills with the colour
      // used last, so either button can do either job.
      const value = hinted ? hinted.value : secondary ? (selected.value === DOT ? lastColour.value : DOT) : selected.value
      action = dragAction(current, value)
    }
    drag(pos)
  },
  onMove (pos) {
    hover.value = pos
    drag(pos)
  },
  onEnd () {
    const next = pending.value
    endDrag()
    if (next) commit(next)
  },
  onCancel: endDrag
})

// Phones and tablets: an optional mode where each tap steps a cell through
// unknown -> selected colour -> dot -> unknown, so no colour/dot switching
// is needed. Remembered per device.
const touchScreen = useTouchScreen()
const tapCycle = useStoredFlag('logivilia.nonogram.tapCycle', false)
const cycleValue = (current) => {
  if (current === UNKNOWN) return selected.value
  if (current === DOT) return UNKNOWN
  return DOT
}

const gridEl = ref(null)
const pinch = usePinchZoom({
  cellSize: cell,
  setCellSize: zoom.setCellSize,
  min: 12,
  max: 64,
  grid: () => gridEl.value,
  onPinchStart: () => { pointer.cancel(); hover.value = null }
})

function drag (pos) {
  const cells = dragRect(dragStart, pos)
  pending.value = applyDrag(before, width.value, cells, action)
  const w = Math.abs(pos.x - dragStart.x) + 1
  const h = Math.abs(pos.y - dragStart.y) + 1
  dragText.value = w > 1 && h > 1 ? `${w} × ${h}` : cells.length > 1 ? String(cells.length) : ''
  dragLabel.value = { x: pos.x * cell.value + cell.value / 2, y: Math.max(pos.y * cell.value - 12, 12) }
}

const cellAt = (event) => {
  const rect = event.currentTarget.getBoundingClientRect()
  const x = Math.floor((event.clientX - rect.left) / cell.value)
  const y = Math.floor((event.clientY - rect.top) / cell.value)
  return x >= 0 && y >= 0 && x < width.value && y < height.value ? { x, y } : null
}

const gridHandlers = {
  ...pointer.handlers,
  pointermove (event) {
    if (!pointer.active.value && event.pointerType === 'mouse') hover.value = cellAt(event)
    pointer.handlers.pointermove(event)
  },
  pointerleave () {
    if (!pointer.active.value) hover.value = null
  }
}

// ---------------------------------------------------------------------------
// Keyboard, timer, fitting the screen
// ---------------------------------------------------------------------------

function onKey (event) {
  if (event.key === 'Escape' && expanded.value) {
    toggleExpanded()
    return
  }
  if (solved.value || event.target.closest?.('input, textarea, [contenteditable]')) return
  const ctrl = event.ctrlKey || event.metaKey
  if (ctrl && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    event.shiftKey ? redo() : undo()
  } else if (ctrl && event.key.toLowerCase() === 'y') {
    event.preventDefault()
    redo()
  } else if (!ctrl && /^[1-9]$/.test(event.key) && Number(event.key) < palette.value.length) {
    // Keys count the swatches shown, so they match the "Farbe n" titles.
    selected.value = palette.value[Number(event.key) - 1].value
  } else if (!ctrl && (event.key === '0' || event.key.toLowerCase() === 'x')) {
    selected.value = DOT
  }
}

let timer = null
function tick () {
  if (started.value && !solved.value && document.visibilityState === 'visible') {
    elapsed.value += 1
    if (elapsed.value % 10 === 0) save()
  }
}

function toggleExpanded () {
  expanded.value = !expanded.value
  nextTick(fitToScreen)
}

function fitToScreen () {
  const columns = width.value + Math.max(1, ...rowClues.value.map(c => c.length))
  const available = (root.value?.clientWidth || window.innerWidth) - (expanded.value ? 48 : 8)
  let size = Math.floor(available / columns)
  if (expanded.value) {
    const rows = height.value + Math.max(1, ...columnClues.value.map(c => c.length))
    // Room for toolbar, message line and help text.
    size = Math.min(size, Math.floor((window.innerHeight - 190) / rows))
  }
  // Lessons start with tiny grids; they may grow a bit more there.
  zoom.setCellSize(Math.min(Math.max(size, 14), expanded.value ? 64 : tutorial ? 44 : 34))
}

const onResize = () => { if (expanded.value) fitToScreen() }

onMounted(() => {
  fitToScreen()
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', onResize)
  timer = window.setInterval(tick, 1000)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', onResize)
  window.clearInterval(timer)
  save()
})
</script>

<style lang="scss" scoped>
@import '../engine/board.scss';

.palette {
  gap: 6px;
  padding: 5px 7px;
}

.swatch {
  position: relative;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid rgba(0, 0, 0, 0.2);
  cursor: pointer;
  transition: transform 0.12s ease;

  &:hover { transform: scale(1.08); }

  &.active {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
}

// The dot ("Punkt", marks a cell as surely empty): a labelled pill, so it
// reads as a tool of its own and not as a white colour.
.swatch.dot-tool {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: auto;
  padding: 0 10px 0 9px;
  border-radius: 14px;
  background: var(--lv-surface, #ffffff);
  color: var(--lv-text, #262664);
  font-size: 0.8rem;
  font-weight: 600;

  &:hover { transform: none; background: var(--lv-accent-soft, #eef2fd); }
}

.swatch-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #374151;
  flex-shrink: 0;
}

.nonogram {
  display: block;
  font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
}

.clue-bg {
  fill: var(--clue-bg);

  &.hovered { fill: var(--clue-hovered); }
  &.complete { fill: var(--clue-complete); }
  &.hinted { fill: var(--clue-hinted); }
  &.error { fill: var(--clue-error); }
  &.lesson { fill: var(--type-soft, #efeafc); }
}

.clue {
  cursor: pointer;

  text {
    font-size: calc(var(--cell) * 0.56);
    font-weight: 600;
    fill: var(--clue-text);
    text-anchor: middle;
    dominant-baseline: middle;
  }

  &.done text { opacity: 0.35; }

  &:hover rect, &:hover text { opacity: 0.8; }
}

.strike {
  stroke: var(--lv-muted, #6b7280);
  stroke-width: 1.5;
  pointer-events: none;
}

.clue-lines {
  stroke: var(--clue-line);
  stroke-width: 1;
  fill: none;
}

.main-grid {
  overflow: visible;
  cursor: crosshair;
  touch-action: none;

  &.solved { cursor: default; }
}

.hover-line { fill: var(--hover); pointer-events: none; }
.hint-line { fill: rgba(245, 158, 11, 0.16); pointer-events: none; }

.hint-cell {
  pointer-events: none;
}

.hint-frame {
  fill: none;
  stroke: var(--hint);
  stroke-width: 2.5;
  stroke-dasharray: 4 3;
}

.hint-preview { opacity: 0.45; }

.mistake {
  pointer-events: none;

  rect { fill: rgba(220, 38, 38, 0.18); }
  path { stroke: var(--error); stroke-width: 2; }
}

// Lessons: the type colour (--type, set by the lesson page) for lines and
// cells the current step points at.
.lesson-band { fill: var(--type, #7957d5); opacity: 0.1; pointer-events: none; }
.lesson-marks { pointer-events: none; }
.lesson-line { fill: none; stroke: var(--type, #7957d5); stroke-width: 2; }
.lesson-frame { fill: none; stroke: var(--type, #7957d5); stroke-width: 2.5; }
.lesson-cell.look .lesson-frame { stroke-dasharray: 4 3; }
.lesson-cell.dot .lesson-preview { fill: var(--type, #7957d5); }
.lesson-preview { opacity: 0.4; }
.lesson-cell.fill .lesson-frame, .lesson-cell.dot .lesson-frame { animation: lesson-pulse 1.4s ease-in-out infinite; }

@keyframes lesson-pulse {
  50% { opacity: 0.35; }
}

@media (prefers-reduced-motion: reduce) {
  .lesson-cell .lesson-frame { animation: none; }
}

.board-bg { fill: var(--board-bg); }
.dot { fill: #4b5563; pointer-events: none; }
// Not applied yet: the running drag would set (or clear) these cells.
.pending { opacity: 0.4; }
.pending-frame { fill: none; stroke-width: 1.5; stroke-dasharray: 3 2; pointer-events: none; }

// Coloured clue blocks get a hairline so black ones show on the dark clues.
[data-theme='dark'] .clue rect { stroke: rgba(255, 255, 255, 0.28); stroke-width: 1; }

</style>
