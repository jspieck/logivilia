<template>
  <div ref="root" class="board" :class="{ 'is-solved': solved, expanded }">
    <div v-if="!solved" class="toolbar">
      <div class="tool-group">
        <template v-if="!dockShown">
          <button class="tool" :title="t('nonogram.undo')" :disabled="!history.canUndo.value" @click="undo">
            <ion-icon name="return-up-back-outline"></ion-icon>
          </button>
          <button class="tool" :title="t('nonogram.redo')" :disabled="!history.canRedo.value" @click="redo">
            <ion-icon name="return-up-forward-outline"></ion-icon>
          </button>
        </template>
        <button class="tool" :title="t('nonogram.restart')" @click="restart">
          <ion-icon name="refresh-outline"></ion-icon>
        </button>
      </div>

      <div class="tool-group">
        <button class="tool labelled" :title="t('blocklog.hintTitle')" :disabled="assisting" @click="askHint">
          <ion-icon name="bulb-outline"></ion-icon><span>{{ t('nonogram.hint') }}</span>
        </button>
        <button class="tool labelled" :title="t('blocklog.checkTitle')" :disabled="assisting" @click="askCheck">
          <ion-icon name="checkmark-done-outline"></ion-icon><span>{{ t('nonogram.check') }}</span>
        </button>
      </div>

      <div v-if="!dockShown" class="tool-group">
        <button class="tool labelled" :class="{ active: showOpen }" :title="t('blocklog.showOpenTitle')"
                :aria-pressed="showOpen" @click="showOpen = !showOpen">
          <ion-icon name="search-outline"></ion-icon><span>{{ t('blocklog.showOpen') }}</span>
        </button>
        <button class="tool labelled" :class="{ active: hideLines }" :title="t('blocklog.pictureTitle')"
                :aria-pressed="hideLines" @click="hideLines = !hideLines">
          <ion-icon name="image-outline"></ion-icon><span>{{ t('blocklog.picture') }}</span>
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

      <div class="pairs" :title="t('blocklog.progressTitle')">
        <ion-icon name="grid-outline"></ion-icon>{{ t('blocklog.progress', { done: doneCount, total: numberCells.length }) }}
      </div>
      <div v-if="timerShown" class="timer" :title="t('nonogram.time')"><ion-icon name="time-outline"></ion-icon>{{ formatTime(elapsed) }}</div>
    </div>

    <!-- Always takes its space, so the grid doesn't jump when a message appears. -->
    <p v-if="!solved" class="board-message" :class="[message?.kind, { empty: !message }]" role="status">
      {{ message?.text }}
    </p>

    <div class="grid-area" v-on="pinch.handlers">
      <svg ref="gridEl" class="main-grid blocklog" :class="{ solved, panning, 'show-open': showOpen, 'hide-lines': hideLines }"
           :width="width * cell + 2" :height="height * cell + 2"
           :style="{ cursor: gridCursor }" v-on="gridHandlers">
        <rect :width="width * cell" :height="height * cell" class="board-bg" :style="solved ? { fill: backgroundColour } : null" />

        <!-- Solved: the picture alone -->
        <template v-if="solved">
          <template v-for="(value, i) in finalGrid" :key="`s${i}`">
            <rect v-if="value !== background" :x="(i % width) * cell" :y="Math.floor(i / width) * cell"
                  :width="cell" :height="cell" :fill="colourOf(value)" />
          </template>
        </template>

        <template v-else>
          <rect v-if="hover && !current" class="hover-cell" :x="hover.x * cell" :y="hover.y * cell" :width="cell" :height="cell" />

          <!-- Finished rectangles in the colour of their number -->
          <rect v-for="(r, k) in shownRects" :key="`f${k}`" v-show="r.valid && k !== resizing"
                :x="r.x * cell" :y="r.y * cell" :width="r.w * cell" :height="r.h * cell"
                :fill="colourOf(r.color)" class="rect-fill" :class="{ background: r.color === background && !hideLines }" />
          <rect v-for="o in freeOnes" :key="`one${o.x}-${o.y}`" :x="o.x * cell" :y="o.y * cell" :width="cell" :height="cell"
                :fill="colourOf(clueColourAt(o.x, o.y))" class="rect-fill" :class="{ background: clueColourAt(o.x, o.y) === background && !hideLines }" />

          <!-- "Offene zeigen": every cell without a finished rectangle -->
          <path v-if="showOpen" :d="openCells" class="open-cells" />

          <template v-if="!hideLines">
            <path :d="gridLines.thin" class="grid-thin" />
            <path :d="gridLines.thick" class="grid-thick" />
          </template>

          <!-- Outlines: solid when the rectangle fits its number, dashed when not.
               "Bild ansehen" leaves only those that still need work. -->
          <rect v-for="(r, k) in shownRects" v-show="k !== resizing && !(hideLines && r.valid && !wrongRects.has(k))" :key="`o${k}`"
                :x="r.x * cell + 1.5" :y="r.y * cell + 1.5" :width="r.w * cell - 3" :height="r.h * cell - 3"
                class="rect-outline" :class="{ invalid: !r.valid, wrong: wrongRects.has(k) }" />

          <!-- The rectangle being drawn -->
          <rect v-if="current" class="rect-current" :class="{ fits: currentInfo.valid }"
                :x="currentRect.x * cell + 1.5" :y="currentRect.y * cell + 1.5"
                :width="currentRect.w * cell - 3" :height="currentRect.h * cell - 3" />

          <!-- "Tipp": a rectangle of the solution, dashed, tinted in its colour; a click on it draws it -->
          <rect v-if="hint" class="hint-rect" :x="hint.x * cell + 3" :y="hint.y * cell + 3"
                :width="hint.w * cell - 6" :height="hint.h * cell - 6"
                :fill="hint.color === background ? 'none' : colourOf(hint.color)" />

          <!-- Numbers -->
          <g v-for="c in numberCells" :key="`n${c.x}-${c.y}`" class="number" :class="{ done: c.done }"
             :transform="`translate(${c.x * cell}, ${c.y * cell})`">
            <circle :cx="cell / 2" :cy="cell / 2" :r="cell * 0.4" :fill="colourOf(c.color)" />
            <text :x="cell / 2" :y="cell / 2 + 1" :fill="textColourOf(c.color)"
                  :style="{ fontSize: `${c.n > 9 ? cell * 0.42 : cell * 0.52}px` }">{{ c.n }}</text>
          </g>

          <!-- Size of the rectangle being drawn -->
          <g v-if="current" class="drag-count" :transform="`translate(${dragLabel.x}, ${dragLabel.y})`">
            <rect x="-26" y="-11" width="52" height="22" rx="11" :class="{ full: currentInfo.valid }" />
            <text>{{ currentInfo.label }}</text>
          </g>
        </template>
      </svg>
    </div>

    <p v-if="solved" class="solved-time">{{ t('nonogram.solvedIn', { time: formatTime(elapsed) }) }}</p>
    <p v-else class="help">{{ t('blocklog.help') }}<template v-if="hint"> · {{ t('blocklog.helpHint') }}</template></p>

    <BoardDock v-if="dockShown" v-model:panning="panning" :can-undo="history.canUndo.value" :can-redo="history.canRedo.value"
               @undo="undo" @redo="redo">
      <button class="tool labelled" :class="{ active: showOpen }" :title="t('blocklog.showOpenTitle')"
              :aria-pressed="showOpen" @click="showOpen = !showOpen">
        <ion-icon name="search-outline"></ion-icon><span>{{ t('blocklog.showOpen') }}</span>
      </button>
      <button class="tool labelled" :class="{ active: hideLines }" :title="t('blocklog.pictureTitle')"
              :aria-pressed="hideLines" @click="hideLines = !hideLines">
        <ion-icon name="image-outline"></ion-icon><span>{{ t('blocklog.picture') }}</span>
      </button>
    </BoardDock>
  </div>
</template>

<script setup>
// Blocklog board: the player cuts the grid into rectangles. Each rectangle
// holds exactly one number, has as many cells as that number and takes its
// colour; together they paint the picture.
//
// State: a list of rectangles { x, y, w, h }. Dragging draws one (it
// replaces the rectangles it overlaps). Dragging from inside a rectangle
// resizes it: outwards it grows, from an edge inwards it shrinks. A click or
// right-click on one deletes it. A 1 is a finished rectangle from the start and not stored.
// Undo/redo, time and progress are saved per puzzle (localStorage, and the
// server for logged-in players).
//
// UI colour encoding: colour k of the puzzle is index k - 1; the last colour
// is the background. When every cell lies in a fitting rectangle, the answer
// goes to the server, which compares it with the stored solution
// (shared/puzzles/blocklog.js).

import { showTimer } from '@/settings/account'
import { useMainStore } from '@/store/store'
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { useGridPointer } from '../engine/useGridPointer'
import { useHistory } from '../engine/useHistory'
import { useZoom } from '../engine/useZoom'
import BoardDock from '../engine/BoardDock.vue'
import { useTouchScreen } from '../engine/useTouch'
import { resizeRect, grabbedEdges } from '@shared/puzzles/blocklogPlay.js'
import { usePinchZoom } from '../engine/usePinchZoom'
import { readProgress, saveProgress, clearProgress, formatTime } from '../engine/progress'
import { textColorFor } from '../engine/colors'
import PuzzleService from '@/services/PuzzleService'
import { apiErrorMessage } from '@/i18n'

const props = defineProps({
  puzzle: { type: Object, required: true },
  submit: { type: Function, required: true },
  // { solved } once an answer given offline was checked (see PuzzlePage).
  offlineResult: { type: Object, default: null },
  // (kind, state) => axios response: asks for "Tipp" / "Prüfen" somewhere
  // else than /puzzles/:id/assist.
  assistRequest: { type: Function, default: null }
})
const emit = defineEmits(['solved'])
const { t } = useI18n()

const root = ref(null)
const zoom = useZoom({ base: 25, min: 14, step: 3 })
const cell = zoom.cellSize
const history = useHistory()

const width = computed(() => Number(props.puzzle.width))
const height = computed(() => Number(props.puzzle.height))
const colors = computed(() => props.puzzle.colors)
const background = computed(() => colors.value.length - 1)
const backgroundColour = computed(() => colors.value[background.value])
const colourOf = k => colors.value[k] || '#000000'
const textColourOf = k => textColorFor(colourOf(k))

const numbers = computed(() => (props.puzzle.information || []).map(row => row.map(Number)))
const numberAt = (x, y) => numbers.value[y]?.[x] || 0
// Colour of each numbered cell, UI encoding.
const clueColours = computed(() => (props.puzzle.informationColors || []).map(row =>
  row.map(value => (Number(value) === 0 ? background.value : Number(value) - 1))))
const clueColourAt = (x, y) => clueColours.value[y]?.[x] ?? background.value

const rects = ref([])
const current = ref(null)
const solved = ref(false)
const elapsed = ref(0)
// Settings › Rätsel-Einstellungen: the time is measured either way.
const timerShown = computed(() => showTimer(useMainStore()))
const started = ref(false)
const hover = ref(null)
const message = ref(null)
// Großansicht: the board covers the whole window, sized to fit both ways.
const expanded = ref(false)
// Touch screens: tools float at the bottom of the window; `panning`: one
// finger scrolls instead of drawing.
const touchScreen = useTouchScreen()
const dockShown = computed(() => touchScreen.value && !solved.value)
const panning = ref(false)
// "Offene zeigen" marks what has no finished rectangle yet; "Bild ansehen"
// hides lines and finished numbers. Both can be on while playing.
const showOpen = ref(false)
const hideLines = ref(false)
// "Tipp" / "Prüfen" (asked from the server, which has the solution):
// hint = { x, y, w, h, color (UI) } drawn dashed; wrongRects = indexes into
// `rects` that are not in the solution. Both go away with the next change.
// `assisted`: help was used, so the time does not count for the best-time
// boards (saved with the game; "Neu starten" clears it).
const hint = ref(null)
const wrongRects = ref(new Set())
const assisting = ref(false)
const assisted = ref(false)

const covers = (r, x, y) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const sameRect = (a, b) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h

/** What a rectangle holds: its numbers, whether it fits, its colour (UI) and a label. */
function describe (r) {
  const inside = []
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) if (numberAt(x, y)) inside.push({ x, y, n: numberAt(x, y) })
  }
  const area = r.w * r.h
  const one = inside.length === 1 ? inside[0] : null
  return {
    valid: Boolean(one && one.n === area),
    color: one ? clueColourAt(one.x, one.y) : background.value,
    count: inside.length,
    n: one ? one.n : 0,
    area,
    label: one ? `${area}/${one.n}` : `${area}`
  }
}

const shownRects = computed(() => rects.value.map(r => ({ ...r, ...describe(r) })))

// 1s are finished from the start, unless a drawn rectangle lies over them.
const ones = computed(() => {
  const list = []
  numbers.value.forEach((row, y) => row.forEach((n, x) => { if (n === 1) list.push({ x, y, w: 1, h: 1 }) }))
  return list
})
const freeOnes = computed(() => ones.value.filter(o => !rects.value.some(r => overlaps(r, o))))

const numberCells = computed(() => {
  const fitting = shownRects.value.filter(r => r.valid)
  const list = []
  numbers.value.forEach((row, y) => row.forEach((n, x) => {
    if (n === 0) return
    const done = n === 1 ? freeOnes.value.some(o => o.x === x && o.y === y) : fitting.some(r => covers(r, x, y))
    list.push({ x, y, n, color: clueColourAt(x, y), done })
  }))
  return list
})
const doneCount = computed(() => numberCells.value.filter(c => c.done).length)

// Cells without a finished rectangle, as one path.
const openCells = computed(() => {
  if (!showOpen.value) return ''
  const covered = new Set()
  for (const r of [...shownRects.value.filter(r => r.valid), ...freeOnes.value]) {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) covered.add(y * width.value + x)
  }
  const c = cell.value
  let d = ''
  for (let i = 0; i < width.value * height.value; i++) {
    if (!covered.has(i)) d += `M${(i % width.value) * c} ${Math.floor(i / width.value) * c}h${c}v${c}h${-c}z`
  }
  return d
})

// The picture: fitting rectangles in their colour, background elsewhere.
const finalGrid = computed(() => {
  const grid = new Array(width.value * height.value).fill(background.value)
  for (const r of shownRects.value) {
    if (!r.valid) continue
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) grid[y * width.value + x] = r.color
  }
  for (const o of freeOnes.value) grid[o.y * width.value + o.x] = clueColourAt(o.x, o.y)
  return grid
})

// ---------------------------------------------------------------------------
// Drawing helpers
// ---------------------------------------------------------------------------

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

const rectBetween = (a, b) => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  w: Math.abs(a.x - b.x) + 1,
  h: Math.abs(a.y - b.y) + 1
})
// Drawing a new rectangle, or resizing the one the drag began in.
const dragRect = ({ from, to, resize }) => (resize === -1 ? rectBetween(from, to) : resizeRect(rects.value[resize], from, to))
const currentRect = computed(() => (current.value ? dragRect(current.value) : null))
// Index of the rectangle being resized (drawn as the current one meanwhile).
const resizing = computed(() => (current.value ? current.value.resize : -1))
const currentInfo = computed(() => (currentRect.value ? describe(currentRect.value) : { valid: false, label: '' }))

const dragLabel = computed(() => {
  const r = currentRect.value
  if (!r) return { x: 0, y: 0 }
  // The pill (22 px high, centred on y) must stay inside the grid: the
  // scrolling grid area clips anything outside. Above the rectangle if there
  // is room, else below it, else just inside its top edge.
  const gridHeight = height.value * cell.value
  const above = r.y * cell.value - 4
  const below = (r.y + r.h) * cell.value + 12
  let y
  if (above >= 12) y = above
  else if (below <= gridHeight - 12) y = below
  else y = Math.min(r.y * cell.value + 14, gridHeight - 12)
  return {
    x: Math.min(Math.max((r.x + r.w / 2) * cell.value, 26), width.value * cell.value - 26),
    y
  }
})

const rectIndexAt = (x, y) => rects.value.findIndex(r => covers(r, x, y))

const gridCursor = computed(() => {
  if (solved.value) return 'default'
  if (current.value) return 'crosshair'
  const h = hover.value
  const k = h ? rectIndexAt(h.x, h.y) : -1
  if (k === -1) return 'crosshair'
  const { left, right, top, bottom } = grabbedEdges(rects.value[k], h)
  const sideways = left || right
  const upright = top || bottom
  if (sideways && upright) return (left && top) || (right && bottom) ? 'nwse-resize' : 'nesw-resize'
  return sideways ? 'ew-resize' : upright ? 'ns-resize' : 'pointer'
})

// ---------------------------------------------------------------------------
// Progress: localStorage per puzzle, mirrored to the server for logged-in
// players (../engine/progress.js)
// ---------------------------------------------------------------------------

function save () {
  if (solved.value) {
    clearProgress('blocklog', props.puzzle.id)
    return
  }
  // Nothing to keep yet (also after "Neu starten").
  if (!started.value) return
  saveProgress('blocklog', props.puzzle.id, {
    w: width.value, h: height.value, rects: rects.value, elapsed: elapsed.value, assisted: assisted.value
  })
}

const isValidRect = r => r && [r.x, r.y, r.w, r.h].every(Number.isInteger) &&
  r.x >= 0 && r.y >= 0 && r.w >= 1 && r.h >= 1 && r.x + r.w <= width.value && r.y + r.h <= height.value

function load () {
  const saved = readProgress('blocklog', props.puzzle.id)
  if (saved && saved.w === width.value && saved.h === height.value &&
      Array.isArray(saved.rects) && saved.rects.every(isValidRect)) {
    return saved
  }
  return null
}

// ---------------------------------------------------------------------------
// Game flow
// ---------------------------------------------------------------------------

/** The grid in the stored encoding (0 = empty, k = colour k). */
const answer = () => Array.from({ length: height.value }, (_, y) =>
  Array.from({ length: width.value }, (_, x) => {
    const value = finalGrid.value[y * width.value + x]
    return value === background.value ? 0 : value + 1
  }))

// Every cell in a fitting rectangle (they never overlap, so areas add up).
const allPlaced = () => {
  const area = shownRects.value.filter(r => r.valid).reduce((sum, r) => sum + r.area, 0) + freeOnes.value.length
  return area === width.value * height.value
}

async function checkSolved () {
  if (solved.value || !allPlaced()) return
  const result = await props.submit(answer(), { seconds: elapsed.value, assisted: assisted.value })
  if (result === true) finish()
  else if (result === 'offline') message.value = { kind: 'info', text: t('puzzle.offlineCheckLater') }
  else message.value = { kind: 'error', text: t('blocklog.errors.wrongSolution') }
}

function finish () {
  solved.value = true
  hover.value = null
  if (expanded.value) toggleExpanded()
  message.value = null
  save()
  emit('solved')
}

// The answer given offline has been checked. If the player has changed the
// rectangles since, the board stays open (the solve is recorded all the same).
watch(() => props.offlineResult, (result) => {
  if (!result || solved.value) return
  if (result.solved && allPlaced()) finish()
  else if (result.solved) message.value = { kind: 'success', text: t('puzzle.offlineWasRight') }
  else message.value = { kind: 'error', text: t('blocklog.errors.wrongSolution') }
})

function reset () {
  const saved = load()
  rects.value = saved ? saved.rects : []
  elapsed.value = saved ? saved.elapsed || 0 : 0
  assisted.value = Boolean(saved && saved.assisted)
  clearAssist()
  started.value = Boolean(saved)
  current.value = null
  solved.value = false
  message.value = saved ? { kind: 'info', text: t('common.restored') } : null
  history.reset(JSON.stringify(rects.value))
}
watch(() => props.puzzle, () => { reset(); fitToScreen() }, { immediate: true })

// A change by the player: remembered for undo, saved, maybe solved.
function commit () {
  history.push(JSON.stringify(rects.value))
  started.value = true
  save()
  checkSolved()
}

const undo = () => {
  const previous = history.undo()
  if (previous) { message.value = null; clearAssist(); rects.value = JSON.parse(previous); save() }
}
const redo = () => {
  const next = history.redo()
  if (next) { message.value = null; clearAssist(); rects.value = JSON.parse(next); save(); checkSolved() }
}

// ---------------------------------------------------------------------------
// "Tipp" and "Prüfen" (POST /puzzles/:id/assist, shared/puzzles/blocklogPlay.js)
// ---------------------------------------------------------------------------

function clearAssist () {
  hint.value = null
  wrongRects.value = new Set()
}

// The player's rectangles plus the 1s, which count as placed.
const assistState = () => ({ rects: [...rects.value, ...freeOnes.value] })

async function assist (kind) {
  if (assisting.value || solved.value) return null
  assisting.value = true
  clearAssist()
  try {
    const { data } = props.assistRequest
      ? await props.assistRequest(kind, assistState())
      : await PuzzleService.assist(props.puzzle.id, kind, assistState())
    assisted.value = true
    started.value = true
    save()
    return data
  } catch (error) {
    message.value = { kind: 'error', text: apiErrorMessage(error) }
    return null
  } finally {
    assisting.value = false
  }
}

// Indexes refer to assistState(); only the player's own rectangles can be wrong.
function showWrong (indexes) {
  const own = indexes.filter(k => k < rects.value.length)
  wrongRects.value = new Set(own)
  message.value = { kind: 'error', text: t('blocklog.wrongRects', { n: own.length }, own.length) }
}

async function askHint () {
  const result = await assist('hint')
  if (!result) return
  if (result.kind === 'error') showWrong(result.rects)
  else if (result.kind === 'rect') {
    hint.value = { ...result.rect, color: result.color === 0 ? background.value : result.color - 1 }
    message.value = { kind: 'info', text: t('blocklog.rectHint', { n: result.rect.w * result.rect.h }) }
  } else if (result.kind === 'solved') message.value = { kind: 'info', text: t('blocklog.allPlaced') }
  else message.value = { kind: 'info', text: t('blocklog.hintUnavailable') }
}

async function askCheck () {
  const result = await assist('check')
  if (!result) return
  if (result.kind === 'unavailable') message.value = { kind: 'info', text: t('blocklog.hintUnavailable') }
  else if (result.wrong.length) showWrong(result.wrong)
  else message.value = { kind: 'success', text: t('nonogram.allCorrect') }
}

// A click on the dashed hint rectangle draws it.
function applyHint () {
  const { x, y, w, h } = hint.value
  placeRect({ x, y, w, h })
  clearAssist()
  message.value = null
  commit()
}

function restart () {
  if (started.value && !window.confirm(t('nonogram.restartConfirm'))) return
  clearProgress('blocklog', props.puzzle.id)
  reset()
  assisted.value = false
  message.value = null
}

// ---------------------------------------------------------------------------
// Pointer input
// ---------------------------------------------------------------------------

/** Adds a rectangle; the ones it overlaps give way. */
function placeRect (r) {
  rects.value = [...rects.value.filter(other => !overlaps(other, r)), r]
}

function removeAt (x, y) {
  const k = rectIndexAt(x, y)
  if (k === -1) return false
  rects.value = rects.value.filter((_, i) => i !== k)
  return true
}

function startDrag ({ x, y }, event) {
  if (event.button !== 2 && hint.value && covers(hint.value, x, y)) {
    applyHint()
    return
  }
  message.value = null
  clearAssist()
  if (event.button === 2) {
    if (removeAt(x, y)) commit()
    return
  }
  current.value = { from: { x, y }, to: { x, y }, moved: false, resize: rectIndexAt(x, y) }
}

function moveDrag ({ x, y }) {
  if (!current.value) return
  current.value.to = { x, y }
  current.value.moved = true
}

function endDrag () {
  const drag = current.value
  current.value = null
  if (!drag) return
  const r = dragRect(drag)
  // A click (no drag) deletes the rectangle under it, and so does shrinking
  // it to one cell.
  if (!drag.moved || (r.w === 1 && r.h === 1)) {
    if (removeAt(drag.from.x, drag.from.y)) commit()
    return
  }
  if (rects.value.some(other => sameRect(other, r))) return
  const info = describe(r)
  if (info.count === 1 && info.area < info.n) {
    // Not wrong, just not finished: it can still grow.
    message.value = { kind: 'info', text: t('blocklog.partial', { area: info.area, n: info.n }) }
  } else if (!info.valid) {
    const text = info.count === 0
      ? t('blocklog.errors.noNumber')
      : info.count > 1 ? t('blocklog.errors.twoNumbers') : t('blocklog.errors.wrongArea', { area: info.area, n: info.n })
    message.value = { kind: info.count === 0 ? 'info' : 'error', text }
  }
  if (drag.resize !== -1) rects.value = rects.value.filter((_, i) => i !== drag.resize)
  placeRect(r)
  commit()
}

const pointer = useGridPointer({
  cellSize: cell,
  width,
  height,
  enabled: () => !solved.value,
  panning: () => panning.value,
  onStart: startDrag,
  onMove: moveDrag,
  onEnd: endDrag,
  onCancel () { current.value = null }
})

// Two fingers on the grid zoom and scroll it (phones, tablets).
const gridEl = ref(null)
const pinch = usePinchZoom({
  cellSize: cell,
  setCellSize: zoom.setCellSize,
  min: 14,
  max: 64,
  grid: () => gridEl.value,
  onPinchStart: () => { pointer.cancel(); hover.value = null }
})

const cellAt = (event) => {
  const rect = event.currentTarget.getBoundingClientRect()
  const x = Math.floor((event.clientX - rect.left) / cell.value)
  const y = Math.floor((event.clientY - rect.top) / cell.value)
  return x >= 0 && y >= 0 && x < width.value && y < height.value ? { x, y } : null
}

const gridHandlers = {
  ...pointer.handlers,
  pointermove (event) {
    if (event.pointerType === 'mouse' && !solved.value) hover.value = cellAt(event)
    pointer.handlers.pointermove(event)
  },
  pointerleave () {
    if (!pointer.active.value) hover.value = null
  },
  contextmenu (event) { event.preventDefault() }
}

// ---------------------------------------------------------------------------
// Keyboard, timer, fitting the screen
// ---------------------------------------------------------------------------

function onKey (event) {
  if (event.key === 'Escape' && expanded.value) {
    toggleExpanded()
    return
  }
  if (solved.value || current.value || event.target.closest?.('input, textarea, [contenteditable]')) return
  const ctrl = event.ctrlKey || event.metaKey
  if (ctrl && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    event.shiftKey ? redo() : undo()
  } else if (ctrl && event.key.toLowerCase() === 'y') {
    event.preventDefault()
    redo()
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
  const available = (root.value?.clientWidth || window.innerWidth) - (expanded.value ? 48 : 8)
  let size = Math.floor(available / width.value)
  if (expanded.value) {
    // Room for toolbar, message line and help text.
    size = Math.min(size, Math.floor((window.innerHeight - 190) / height.value))
  }
  zoom.setCellSize(Math.min(Math.max(size, 16), expanded.value ? 64 : 40))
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

.pairs {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-variant-numeric: tabular-nums;
  color: var(--lv-muted, #4b5563);

  ion-icon { font-size: 18px; }
}

.blocklog {
  display: block;
  font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
}

.main-grid {
  overflow: visible;
  touch-action: none;
}

.hover-cell { fill: var(--hover); pointer-events: none; }

.rect-fill {
  opacity: 0.55;
  pointer-events: none;

  // Background rectangles: a light grey wash, so they read as done.
  &.background { fill: var(--clue-complete) !important; opacity: 1; }
}

.rect-outline {
  fill: none;
  stroke: var(--line-strong);
  stroke-width: 3;
  pointer-events: none;

  &.invalid {
    stroke: var(--accent);
    stroke-width: 2;
    stroke-dasharray: 5 4;
  }

  &.wrong {
    stroke: var(--error);
    stroke-width: 3;
    stroke-dasharray: none;
  }
}

.rect-current {
  fill: var(--hover);
  stroke: var(--accent);
  stroke-width: 2;
  pointer-events: none;

  &.fits { stroke: #16a34a; }
}

.hint-rect {
  fill-opacity: 0.3;
  stroke: var(--hint);
  stroke-width: 3;
  stroke-dasharray: 6 4;
  pointer-events: none;
}

.number {
  pointer-events: none;

  circle { stroke: rgba(0, 0, 0, 0.3); stroke-width: 1; }

  text {
    font-weight: 700;
    text-anchor: middle;
    dominant-baseline: middle;
  }

  // Numbers still without their rectangle stand out with a ring.
  &:not(.done) circle { stroke: #111827; stroke-width: 2; }
}

.open-cells {
  fill: var(--hint);
  opacity: 0.38;
  pointer-events: none;
}

// "Offene zeigen": the finished part steps back.
.show-open {
  .rect-fill { opacity: 0.2; }
  .rect-outline:not(.invalid):not(.wrong) { opacity: 0.25; }
  .number.done { opacity: 0.2; }
  .number:not(.done) circle { stroke-width: 3; }
}

// "Bild ansehen": full colours, no lines, only the numbers still to do.
.hide-lines {
  .rect-fill { opacity: 1; shape-rendering: crispEdges; }
  .number.done { display: none; }
}

.drag-count rect.full { fill: #16a34a; }

.board-bg { fill: var(--board-bg); }
</style>
