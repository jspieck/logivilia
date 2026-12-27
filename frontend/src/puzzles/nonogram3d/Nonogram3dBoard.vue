<template>
  <div ref="root" class="board" :class="{ 'is-solved': solved, expanded }">
    <div v-if="!solved" class="toolbar">
      <div v-if="!touchScreen" class="tool-group" role="group" :aria-label="t('nonogram3d.tools')">
        <button v-for="(item, i) in TOOLS" :key="item.key" class="tool labelled" :class="{ active: tool === item.key }"
                :title="`${t(`nonogram3d.${item.key}Title`)} (${i + 1})`" :aria-pressed="tool === item.key" @click="tool = item.key">
          <ion-icon :name="item.icon"></ion-icon><span>{{ t(`nonogram3d.${item.key}`) }}</span>
        </button>
      </div>

      <div class="tool-group">
        <template v-if="!touchScreen">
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
        <button class="tool labelled" :title="t('nonogram3d.hintTitle')" :disabled="assisting" @click="askHint">
          <ion-icon name="bulb-outline"></ion-icon><span>{{ t('nonogram.hint') }}</span>
        </button>
        <button class="tool labelled" :title="t('nonogram3d.checkTitle')" :disabled="assisting" @click="askCheck">
          <ion-icon name="checkmark-done-outline"></ion-icon><span>{{ t('nonogram.check') }}</span>
        </button>
      </div>

      <div class="tool-group">
        <button class="tool" :title="t('nonogram3d.zoomOut')" :disabled="zoom <= MIN_ZOOM" @click="zoomBy(1 / 1.2)"><ion-icon name="remove-outline"></ion-icon></button>
        <button class="tool" :title="t('nonogram3d.zoomIn')" :disabled="zoom >= MAX_ZOOM" @click="zoomBy(1.2)"><ion-icon name="add-outline"></ion-icon></button>
        <button class="tool" :title="t('nonogram3d.resetView')" @click="resetView"><ion-icon name="locate-outline"></ion-icon></button>
        <button class="tool" :class="{ active: expanded }" :title="t('nonogram3d.expand')" :aria-pressed="expanded" @click="toggleExpanded">
          <ion-icon :name="expanded ? 'contract-outline' : 'expand-outline'"></ion-icon>
        </button>
      </div>

      <div class="lines-done" :title="t('nonogram3d.progressTitle')">
        <ion-icon name="cube-outline"></ion-icon>{{ t('nonogram3d.progress', { done: doneCount, total: clueLines.length }) }}
      </div>
      <div v-if="timerShown" class="timer" :title="t('nonogram.time')"><ion-icon name="time-outline"></ion-icon>{{ formatTime(elapsed) }}</div>
    </div>

    <!-- Always takes its space, so the box doesn't jump when a message appears. -->
    <p v-if="!solved" class="board-message" :class="[message?.kind, { empty: !message }]" role="status">
      {{ message?.text }}
      <button v-if="hint" type="button" class="apply-hint" @click="applyHint">{{ t('nonogram3d.applyHint') }}</button>
    </p>

    <div v-if="!solved" class="slicer">
      <span id="slice-label" class="slicer-label">{{ t('nonogram3d.slice') }}</span>
      <div class="slicer-axes" role="group" aria-labelledby="slice-label">
        <button v-for="(key, axis) in ['x', 'y', 'z']" :key="key" type="button" class="axis-button"
                :class="{ active: slice.axis === axis }" :aria-pressed="slice.axis === axis" @click="pickSliceAxis(axis)">
          {{ t(`nonogram3d.axis.${key}`) }}
        </button>
      </div>
      <input type="range" min="0" :max="sizes[slice.axis] - 1" step="1" :value="slice.count"
             :aria-label="t('nonogram3d.sliceTitle')" :title="t('nonogram3d.sliceTitle')" @input="setSlice(Number($event.target.value))">
      <output class="slicer-value">{{ slice.count ? t('nonogram3d.sliceCount', { n: slice.count }, slice.count) : t('nonogram3d.sliceNone') }}</output>
    </div>

    <canvas ref="canvas" class="box" :class="{ grabbing: gesture?.kind === 'turn' }" role="img" tabindex="0"
            :style="{ height: `${canvasHeight}px`, cursor }"
            :aria-label="t('nonogram3d.boxLabel', { w: width, h: height, d: depth })"
            @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onCancel"
            @pointerleave="hovered = null" @wheel="onWheel" @contextmenu.prevent @keydown="onArrow"></canvas>

    <p v-if="solved" class="solved-time">{{ t('nonogram.solvedIn', { time: formatTime(elapsed) }) }} · {{ t('nonogram3d.solvedTurn') }}</p>
    <p v-else class="help">{{ t(touchScreen ? 'nonogram3d.helpTouch' : 'nonogram3d.help') }}</p>

    <!-- Touch: the tools stay in reach at the bottom of the window. -->
    <div v-if="touchScreen && !solved" class="touch-dock" role="toolbar" :aria-label="t('nonogram3d.tools')">
      <button v-for="item in TOOLS" :key="item.key" class="tool labelled" :class="{ active: tool === item.key }"
              :aria-pressed="tool === item.key" @click="tool = item.key">
        <ion-icon :name="item.icon"></ion-icon><span>{{ t(`nonogram3d.${item.key}`) }}</span>
      </button>
      <button class="tool" :title="t('nonogram.undo')" :disabled="!history.canUndo.value" @click="undo"><ion-icon name="return-up-back-outline"></ion-icon></button>
      <button class="tool" :title="t('nonogram.redo')" :disabled="!history.canRedo.value" @click="redo"><ion-icon name="return-up-forward-outline"></ion-icon></button>
    </div>
  </div>
</template>

<script setup>
// 3D nonogram board: a box of cubes the player turns, takes cubes out of and
// marks cubes in, until the model is left (rules: shared/puzzles/nonogram3d.js).
//
// State: one entry per cube, 0 untouched, 1 marked (safe from removing),
// 2 removed. A drag that starts on a cube works along one straight line on
// that side of the box; it is worked out on the faces as they were when the
// drag began, so it never digs into the cubes behind. A drag beside the box
// turns it. "Einblick" hides whole layers to reach cubes inside.
//
// Puzzles are unique, so once every clue fits the cubes left standing, the
// model is right; the server checks it all the same.

import { ref, shallowRef, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { showTimer } from '@/settings/account'
import { useMainStore } from '@/store/store'
import { apiErrorMessage } from '@/i18n'
import PuzzleService from '@/services/PuzzleService'
import { linesOf, UNKNOWN, FILLED, EMPTY } from '@shared/puzzles/nonogram3dSolver.js'
import { readCells, lineStatus } from '@shared/puzzles/nonogram3dPlay.js'
import { axesFor, boxRadius, visibleFaces, faceAt } from '@shared/puzzles/nonogram3dView.js'
import { useHistory } from '../engine/useHistory'
import { useTouchScreen } from '../engine/useTouch'
import { readProgress, saveProgress, clearProgress, formatTime } from '../engine/progress'
import { drawBox } from './drawBox'

const props = defineProps({
  puzzle: { type: Object, required: true },
  submit: { type: Function, required: true },
  // { solved } once an answer given offline was checked (see PuzzlePage).
  offlineResult: { type: Object, default: null },
  // (kind, state) => axios response: asks for "Tipp" / "Prüfen" somewhere
  // else than /puzzles/:id/assist (the editor's test play).
  assistRequest: { type: Function, default: null }
})
const emit = defineEmits(['solved'])
const { t } = useI18n()

const TOOLS = [
  { key: 'remove', icon: 'hammer-outline' },
  { key: 'mark', icon: 'brush-outline' },
  { key: 'restore', icon: 'add-circle-outline' },
  { key: 'turn', icon: 'sync-outline' }
]
const START = { yaw: -0.42, pitch: 0.5 }
const MIN_ZOOM = 0.7
const MAX_ZOOM = 3
const CUBE = '#EFEBDF'
const MARKED = '#F6C24E'
const WRONG = '#F0686B'
const HINT = '#E07B00'

const root = ref(null)
const canvas = ref(null)
const history = useHistory()
const touchScreen = useTouchScreen()

const width = computed(() => Number(props.puzzle.width))
const height = computed(() => Number(props.puzzle.height))
const depth = computed(() => Number(props.puzzle.depth))
const sizes = computed(() => [width.value, height.value, depth.value])
const total = computed(() => width.value * height.value * depth.value)

const cells = shallowRef([])
const tool = ref('remove')
const solved = ref(false)
const started = ref(false)
const elapsed = ref(0)
const message = ref(null)
const expanded = ref(false)
const timerShown = computed(() => showTimer(useMainStore()))
// "Tipp" / "Prüfen" (from the server); both go away with the next change.
// `assisted`: help was used, so the time does not count for the boards.
const hint = shallowRef(null)
const wrong = shallowRef(new Set())
const assisting = ref(false)
const assisted = ref(false)

const say = (kind, key, ...args) => { message.value = { kind, text: t(key, ...args) } }

// ---------------------------------------------------------------------------
// Clues
// ---------------------------------------------------------------------------

const clueLines = computed(() => linesOf(...sizes.value).flatMap(line => {
  const clue = props.puzzle.clues[line.axis][line.a][line.b]
  return clue ? [{ ...line, clue }] : []
}))
const lineStates = computed(() => clueLines.value.map(line => lineStatus(cells.value, line.cells, line.clue)))
const doneCount = computed(() => lineStates.value.filter(s => s === 'done').length)

const lineKey = (axis, a, b) => `${axis}${a},${b}`
const clueByLine = computed(() => new Map(clueLines.value.map((line, i) =>
  [lineKey(line.axis, line.a, line.b), { ...line, state: lineStates.value[i] }])))
/** The clue line that goes into a face, or undefined. */
const lineInto = ({ axis, x, y, z }) => clueByLine.value.get(
  axis === 0 ? lineKey('x', z, y) : axis === 1 ? lineKey('y', z, x) : lineKey('z', y, x))

// ---------------------------------------------------------------------------
// View: turning, zooming, layers hidden by "Einblick"
// ---------------------------------------------------------------------------

const yaw = ref(START.yaw)
const pitch = ref(START.pitch)
const zoom = ref(1)
const pan = ref({ x: 0, y: 0 })
const area = ref({ width: 600, height: 480 })
const canvasHeight = ref(480)
// Hides `count` layers from one side of an axis: the side that faced the
// viewer when the first layer went, so turning the box does not swap sides.
const slice = ref({ axis: 2, side: -1, count: 0 })

const axes = computed(() => axesFor(yaw.value, pitch.value))
const facingSide = axis => (axes.value[axis].depth > 0 ? -1 : 1)

function pickSliceAxis (axis) {
  slice.value = { axis, side: facingSide(axis), count: axis === slice.value.axis ? slice.value.count : Math.min(1, sizes.value[axis] - 1) }
}
function setSlice (count) {
  const { axis, side, count: before } = slice.value
  slice.value = { axis, side: before ? side : facingSide(axis), count }
}

const coordinates = index => [index % width.value, Math.floor(index / width.value) % height.value, Math.floor(index / (width.value * height.value))]
const strides = computed(() => [1, width.value, width.value * height.value])

function isSliced (index) {
  const { axis, side, count } = slice.value
  if (!count || solved.value) return false
  const at = coordinates(index)[axis]
  return side < 0 ? at < count : at >= sizes.value[axis] - count
}
// Cubes removed by mistake show as red ghosts after "Prüfen".
const isGhost = index => cells.value[index] === EMPTY && wrong.value.has(index)
const isThere = index => (cells.value[index] !== EMPTY || isGhost(index)) && !isSliced(index)

const faces = computed(() => visibleFaces({ width: width.value, height: height.value, depth: depth.value }, axes.value, isThere))
const scale = computed(() => (Math.min(area.value.width, area.value.height) / 2 - 6) / boxRadius(...sizes.value) * zoom.value)
const centre = computed(() => ({ x: area.value.width / 2 + pan.value.x, y: area.value.height / 2 + pan.value.y }))

const hovered = shallowRef(null)
const hintCells = computed(() => new Set(hint.value ? [...hint.value.fill, ...hint.value.empty] : []))
const hintLine = computed(() => new Set(hint.value?.line || []))

function look (face) {
  const { index } = face
  if (solved.value) return { color: props.puzzle.colors[props.puzzle.paint[index] - 1] || CUBE }
  const line = lineInto(face)
  const isWrong = wrong.value.has(index)
  return {
    color: isWrong ? WRONG : cells.value[index] === FILLED ? MARKED : CUBE,
    ghost: isGhost(index),
    outline: hintCells.value.has(index) ? HINT
      : hintLine.value.has(index) ? 'rgba(224, 123, 0, 0.35)'
        : hovered.value && hovered.value.index === index && hovered.value.axis === face.axis ? '#2563eb' : undefined,
    clue: line?.clue,
    clueState: line?.state
  }
}

let frame = 0
function draw () {
  frame = 0
  const ctx = canvas.value?.getContext('2d')
  if (!ctx) return
  const ratio = window.devicePixelRatio || 1
  const w = Math.round(area.value.width * ratio)
  const h = Math.round(area.value.height * ratio)
  if (canvas.value.width !== w || canvas.value.height !== h) {
    canvas.value.width = w
    canvas.value.height = h
  }
  drawBox(ctx, { ...area.value, ratio, scale: scale.value, ...centre.value }, faces.value, look)
}
const redraw = () => { if (!frame) frame = window.requestAnimationFrame(draw) }
watch([faces, scale, centre, area, clueByLine, hintCells, hintLine, hovered, wrong, solved], redraw)

function turnBy (dx, dy) {
  yaw.value += dx
  pitch.value = Math.max(-1.5, Math.min(1.5, pitch.value + dy))
}
function zoomBy (factor) {
  zoom.value = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom.value * factor))
  if (zoom.value <= 1) pan.value = { x: 0, y: 0 }
}
function resetView () {
  yaw.value = START.yaw
  pitch.value = START.pitch
  zoom.value = 1
  pan.value = { x: 0, y: 0 }
  slice.value = { axis: 2, side: -1, count: 0 }
}

// ---------------------------------------------------------------------------
// Saved game
// ---------------------------------------------------------------------------

function save () {
  if (solved.value) {
    clearProgress('nonogram3d', props.puzzle.id)
    return
  }
  if (!started.value) return
  saveProgress('nonogram3d', props.puzzle.id, {
    w: width.value, h: height.value, d: depth.value, cells: cells.value, elapsed: elapsed.value, assisted: assisted.value
  })
}

function load () {
  const saved = readProgress('nonogram3d', props.puzzle.id)
  return saved && saved.w === width.value && saved.h === height.value && saved.d === depth.value &&
    readCells(saved, total.value) ? saved : null
}

// ---------------------------------------------------------------------------
// Game flow
// ---------------------------------------------------------------------------

const allFit = () => lineStates.value.every(s => s === 'done')

async function checkSolved () {
  if (solved.value || !allFit()) return
  const answer = cells.value.map(v => (v === EMPTY ? 0 : 1))
  const result = await props.submit(answer, { seconds: elapsed.value, verified: true, assisted: assisted.value })
  if (result === true) finish()
  else if (result === 'offline') say('info', 'puzzle.offlineCheckLater')
  else say('error', 'nonogram3d.wrongSolution')
}

function finish () {
  solved.value = true
  hovered.value = null
  gesture.value = null
  message.value = null
  clearAssist()
  if (expanded.value) toggleExpanded()
  save()
  emit('solved')
  showOff()
}

// The finished model turns once around.
let spin = 0
function showOff () {
  zoom.value = 1
  pan.value = { x: 0, y: 0 }
  pitch.value = START.pitch
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const from = yaw.value
  const target = START.yaw + Math.PI * 2 * Math.ceil((from - START.yaw + 1) / (Math.PI * 2))
  const begin = performance.now()
  const step = now => {
    const p = Math.min(1, (now - begin) / 4000)
    yaw.value = from + (target - from) * (1 - (1 - p) ** 3)
    spin = p < 1 ? window.requestAnimationFrame(step) : 0
  }
  spin = window.requestAnimationFrame(step)
}
function stopSpin () {
  if (spin) window.cancelAnimationFrame(spin)
  spin = 0
}

watch(() => props.offlineResult, (result) => {
  if (!result || solved.value) return
  if (result.solved && allFit()) finish()
  else if (result.solved) say('success', 'puzzle.offlineWasRight')
  else say('error', 'nonogram3d.wrongSolution')
})

function reset () {
  const saved = load()
  stopSpin()
  cells.value = saved ? saved.cells : Array(total.value).fill(UNKNOWN)
  elapsed.value = saved ? saved.elapsed || 0 : 0
  assisted.value = Boolean(saved && saved.assisted)
  started.value = Boolean(saved)
  solved.value = false
  gesture.value = null
  clearAssist()
  message.value = saved ? { kind: 'info', text: t('common.restored') } : null
  history.reset(cells.value)
  resetView()
}

function commit () {
  history.push(cells.value)
  started.value = true
  save()
  checkSolved()
}

function stepHistory (state) {
  if (!state || solved.value) return
  message.value = null
  clearAssist()
  cells.value = state
  save()
  checkSolved()
}
const undo = () => stepHistory(history.undo())
const redo = () => stepHistory(history.redo())

function restart () {
  if (started.value && !window.confirm(t('nonogram.restartConfirm'))) return
  clearProgress('nonogram3d', props.puzzle.id)
  reset()
}

// ---------------------------------------------------------------------------
// "Tipp" and "Prüfen" (POST /puzzles/:id/assist, shared/puzzles/nonogram3dPlay.js)
// ---------------------------------------------------------------------------

function clearAssist () {
  hint.value = null
  wrong.value = new Set()
}

async function assist (kind) {
  if (assisting.value || solved.value) return null
  assisting.value = true
  clearAssist()
  message.value = null
  try {
    const state = { cells: cells.value }
    const { data } = props.assistRequest
      ? await props.assistRequest(kind, state)
      : await PuzzleService.assist(props.puzzle.id, kind, state)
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

function showWrong (list) {
  wrong.value = new Set(list)
  say('error', 'nonogram3d.wrongCubes', { n: list.length }, list.length)
}

async function askHint () {
  const result = await assist('hint')
  if (!result) return
  if (result.kind === 'error') showWrong(result.cells)
  else if (result.kind === 'line' || result.kind === 'cell') {
    hint.value = result
    // Hidden layers could hide the cubes the hint is about.
    slice.value = { ...slice.value, count: 0 }
    if (result.kind === 'cell') say('info', 'nonogram3d.hintCell')
    else {
      const [n] = props.puzzle.clues[result.axis][result.a][result.b]
      const axis = t(`nonogram3d.lineAxis.${result.axis}`)
      if (result.fill.length && result.empty.length) say('info', 'nonogram3d.hintBoth', { n, axis, stay: result.fill.length, go: result.empty.length })
      else if (result.fill.length) say('info', 'nonogram3d.hintStay', { n, axis, stay: result.fill.length }, result.fill.length)
      else say('info', 'nonogram3d.hintGo', { n, axis, go: result.empty.length }, result.empty.length)
    }
  } else if (result.kind === 'unavailable') say('info', 'nonogram3d.hintUnavailable')
}

function applyHint () {
  const next = [...cells.value]
  for (const i of hint.value.fill) next[i] = FILLED
  for (const i of hint.value.empty) next[i] = EMPTY
  cells.value = next
  clearAssist()
  message.value = null
  commit()
}

async function askCheck () {
  const result = await assist('check')
  if (!result) return
  if (result.kind === 'unavailable') say('info', 'nonogram3d.hintUnavailable')
  else if (result.wrong.length) showWrong(result.wrong)
  else say('success', 'nonogram.allCorrect')
}

// ---------------------------------------------------------------------------
// Pointer input
// ---------------------------------------------------------------------------

// What the pressed pointer does: { kind: 'turn' | 'pan', x, y, moved, mark? }
// or a stroke { kind: 'stroke', tool, start, faces, before, along }.
const gesture = shallowRef(null)
const pointers = new Map()
let pinch = null

const pointOf = (event) => {
  const box = canvas.value.getBoundingClientRect()
  return { x: event.clientX - box.left, y: event.clientY - box.top }
}
const hit = (point, list = faces.value) =>
  faceAt(list, (point.x - centre.value.x) / scale.value, (point.y - centre.value.y) / scale.value)

const cursor = computed(() => {
  if (gesture.value?.kind === 'turn' || gesture.value?.kind === 'pan') return 'grabbing'
  return hovered.value && tool.value !== 'turn' ? 'pointer' : 'grab'
})

function onDown (event) {
  stopSpin()
  const point = pointOf(event)
  pointers.set(event.pointerId, point)
  canvas.value.setPointerCapture?.(event.pointerId)
  if (pointers.size === 2) {
    cancelStroke()
    pinch = pinchState()
    return
  }
  if (pointers.size > 2) return
  const face = solved.value ? null : hit(point)
  if (event.shiftKey || event.button === 1) {
    event.preventDefault()
    gesture.value = { kind: 'pan', ...point }
  } else if (!face || tool.value === 'turn' || event.button === 2) {
    // Right button: a drag turns the box, a mere click marks the cube.
    gesture.value = { kind: 'turn', ...point, moved: false, mark: event.button === 2 ? face : null }
  } else {
    beginStroke(face, tool.value)
  }
}

function onMove (event) {
  const point = pointOf(event)
  if (!pointers.has(event.pointerId)) {
    hovered.value = event.pointerType === 'mouse' && !solved.value && tool.value !== 'turn' ? hit(point) : null
    return
  }
  pointers.set(event.pointerId, point)
  if (pinch) {
    if (pointers.size < 2) return
    const now = pinchState()
    zoomBy(now.distance / Math.max(1, pinch.distance))
    pan.value = { x: pan.value.x + now.x - pinch.x, y: pan.value.y + now.y - pinch.y }
    pinch = now
    return
  }
  const g = gesture.value
  if (!g) return
  if (g.kind === 'stroke') {
    extendStroke(point)
    return
  }
  const dx = point.x - g.x
  const dy = point.y - g.y
  if (g.kind === 'turn' && !g.moved && Math.hypot(dx, dy) < 4) return
  if (g.kind === 'turn') turnBy(-dx * 0.01, dy * 0.01)
  else pan.value = { x: pan.value.x + dx, y: pan.value.y + dy }
  gesture.value = { ...g, ...point, moved: true }
}

function onUp (event) {
  pointers.delete(event.pointerId)
  if (pinch) {
    // The finger left over must not start anything.
    if (!pointers.size) pinch = null
    return
  }
  const g = gesture.value
  gesture.value = null
  if (!g) return
  if (g.kind === 'stroke') endStroke(g)
  else if (g.mark && !g.moved) {
    beginStroke(g.mark, 'mark')
    endStroke(gesture.value)
    gesture.value = null
  }
}

function onCancel (event) {
  pointers.delete(event.pointerId)
  if (!pointers.size) pinch = null
  cancelStroke()
}

function pinchState () {
  const [a, b] = [...pointers.values()]
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) }
}

function onWheel (event) {
  // The plain wheel still scrolls the page.
  if (!event.ctrlKey && !expanded.value) return
  event.preventDefault()
  zoomBy(event.deltaY < 0 ? 1.1 : 1 / 1.1)
}

function beginStroke (face, action) {
  hovered.value = null
  const g = {
    kind: 'stroke',
    tool: action,
    start: face,
    // Faces on the same side and layer as the first one, as they are now.
    faces: faces.value,
    layer: new Map(faces.value
      .filter(f => f.axis === face.axis && coordinates(f.index)[f.axis] === coordinates(face.index)[f.axis])
      .map(f => [f.index, f])),
    before: cells.value,
    ghosts: wrong.value,
    unmark: cells.value[face.index] === FILLED,
    zero: action === 'remove' ? lineInto(face) : undefined,
    along: null
  }
  hint.value = null
  message.value = null
  gesture.value = g
  applyStroke(g, [face])
}

function extendStroke (point) {
  const g = gesture.value
  const face = hit(point, g.faces)
  if (!face || !g.layer.has(face.index) || face.axis !== g.start.axis) return
  const from = coordinates(g.start.index)
  const to = coordinates(face.index)
  // The first step decides the direction; the stroke then stays in that line.
  if (g.along === null) {
    const changed = [0, 1, 2].filter(axis => from[axis] !== to[axis])
    if (!changed.length) return
    if (changed.length === 1) g.along = changed[0]
    else g.along = Math.abs(from[changed[0]] - to[changed[0]]) >= Math.abs(from[changed[1]] - to[changed[1]]) ? changed[0] : changed[1]
  }
  const step = Math.sign(to[g.along] - from[g.along])
  const list = [g.start]
  for (let k = from[g.along]; k !== to[g.along];) {
    k += step
    const next = g.layer.get(g.start.index + (k - from[g.along]) * strides.value[g.along])
    if (next) list.push(next)
  }
  applyStroke(g, list)
}

/** Does the stroke's action to these faces' cubes, from the state before it. */
function applyStroke (g, list) {
  const next = [...g.before]
  let guarded = false
  for (const face of list) {
    const i = face.index
    // A click on a red ghost puts that cube back, whatever the tool.
    if (g.before[i] === EMPTY && g.ghosts.has(i)) {
      next[i] = UNKNOWN
    } else if (g.tool === 'remove') {
      if (g.before[i] === FILLED) guarded = true
      else next[i] = EMPTY
    } else if (g.tool === 'mark') {
      next[i] = g.unmark ? UNKNOWN : FILLED
    } else {
      const at = coordinates(i)[face.axis] + face.side
      const neighbour = i + face.side * strides.value[face.axis]
      if (at >= 0 && at < sizes.value[face.axis] && next[neighbour] === EMPTY && !isSliced(neighbour)) next[neighbour] = UNKNOWN
    }
  }
  // A 0 clears its whole line, not just the front cube.
  if (g.zero && g.zero.clue[0] === 0 && list.length === 1) {
    for (const i of g.zero.cells) if (g.before[i] === UNKNOWN) next[i] = EMPTY
  }
  cells.value = next
  message.value = guarded ? { kind: 'info', text: t('nonogram3d.guarded') } : null
}

function endStroke (g) {
  if (cells.value.every((v, i) => v === g.before[i])) return
  // Corrected cubes lose their red; the others stay red.
  wrong.value = new Set([...wrong.value].filter(i => cells.value[i] === g.before[i]))
  commit()
}

function cancelStroke () {
  if (gesture.value?.kind === 'stroke') cells.value = gesture.value.before
  gesture.value = null
}

// ---------------------------------------------------------------------------
// Keyboard, timer, size
// ---------------------------------------------------------------------------

function onArrow (event) {
  const turn = { ArrowLeft: [0.26, 0], ArrowRight: [-0.26, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] }[event.key]
  if (!turn) return
  event.preventDefault()
  stopSpin()
  turnBy(...turn)
}

function onKey (event) {
  if (event.key === 'Escape' && expanded.value) {
    toggleExpanded()
    return
  }
  if (solved.value || gesture.value || event.target.closest?.('input:not([type="range"]), textarea, [contenteditable]')) return
  const ctrl = event.ctrlKey || event.metaKey
  if (ctrl && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    event.shiftKey ? redo() : undo()
  } else if (ctrl && event.key.toLowerCase() === 'y') {
    event.preventDefault()
    redo()
  } else if (!ctrl && !event.altKey && TOOLS[Number(event.key) - 1]) {
    tool.value = TOOLS[Number(event.key) - 1].key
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
  nextTick(fit)
}

// The canvas is as wide as the board and leaves room for the tools.
function fit () {
  const available = root.value?.clientWidth || 600
  canvasHeight.value = Math.max(300, Math.min(expanded.value ? 2000 : 620, window.innerHeight - (expanded.value ? 250 : 330)))
  const style = root.value ? window.getComputedStyle(root.value) : null
  const padding = style ? parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) : 0
  area.value = { width: Math.max(200, available - padding), height: canvasHeight.value }
}

let observer = null
watch(() => props.puzzle, reset, { immediate: true })

onMounted(() => {
  fit()
  redraw()
  observer = new ResizeObserver(fit)
  observer.observe(root.value)
  window.addEventListener('resize', fit)
  window.addEventListener('keydown', onKey)
  timer = window.setInterval(tick, 1000)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  window.removeEventListener('resize', fit)
  window.removeEventListener('keydown', onKey)
  window.clearInterval(timer)
  window.cancelAnimationFrame(frame)
  stopSpin()
  save()
})
</script>

<style lang="scss" scoped>
@import '../engine/board.scss';

.box {
  display: block;
  width: 100%;
  border-radius: 10px;
  background: var(--clue-bg);
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;

  &:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
}

.lines-done {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-variant-numeric: tabular-nums;
  color: var(--lv-muted, #4b5563);

  ion-icon { font-size: 18px; }
}

.apply-hint {
  margin-left: 8px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}

.slicer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin: 0 0 10px;
  font-size: 14px;
  color: var(--lv-text, #374151);

  input { width: 160px; accent-color: var(--accent); }
}

.slicer-label { font-weight: 600; }

.slicer-axes { display: flex; gap: 4px; }

.axis-button {
  min-height: 32px;
  padding: 0 10px;
  border: 1px solid var(--lv-border, #e3e6ea);
  border-radius: 6px;
  background: var(--lv-surface, #ffffff);
  color: inherit;
  font: inherit;
  cursor: pointer;

  &.active { border-color: var(--accent); color: var(--accent); }
}

.slicer-value { min-width: 9em; color: var(--lv-muted, #4b5563); }

.touch-dock {
  position: sticky;
  bottom: calc(8px + env(safe-area-inset-bottom, 0px));
  z-index: 20;
  display: flex;
  justify-content: center;
  width: fit-content;
  max-width: 100%;
  margin: 12px auto 0;
  padding: 5px;
  background: var(--lv-surface, #ffffff);
  border: 1px solid var(--lv-border, #e3e6ea);
  border-radius: 12px;
  box-shadow: 0 3px 14px rgba(0, 0, 0, 0.2);

  .tool { height: 44px; min-width: 38px; }

  .tool.labelled {
    flex-direction: column;
    justify-content: center;
    gap: 2px;
    padding: 0 5px;
    font-size: 11px;
    line-height: 1.1;
  }
}
</style>
