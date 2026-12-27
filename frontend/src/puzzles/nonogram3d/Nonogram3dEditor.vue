<template>
  <div class="editor-page">
    <h1 v-if="loadError || playing" class="page-title">{{ title }}</h1>
    <EditorHead v-else :title="title" :editing="!!editId" :can-import="false" :can-test="status === 'ready'" :can-save="canSave" :saving="saving"
                :blocker="saveBlocker" :error="saveError" :draft-status="draftStatus" @test="togglePlay" @save="save" />
    <div v-if="loadError" class="notification is-danger">{{ loadError }}</div>

    <!-- Hidden (not destroyed) while test-playing: the drawing stays as it is. -->
    <div v-else v-show="!playing" class="editor-layout">
      <section class="card canvas-card">
        <div class="toolbar">
          <div class="tool-group" role="radiogroup" :aria-label="t('editor.tool')">
            <button v-for="item in TOOLS" :key="item.id" class="tool" :class="{ active: tool === item.id }"
                    :title="t(item.title)" role="radio" :aria-checked="tool === item.id" @click="tool = item.id">
              <ion-icon :name="item.icon"></ion-icon><span>{{ t(item.label) }}</span>
            </button>
          </div>

          <div class="tool-group palette" role="radiogroup" :aria-label="t('nonogram.colour')">
            <button v-for="(colour, i) in fills" :key="i" class="swatch" :style="{ backgroundColor: colour }"
                    :class="{ active: selected === i + 1 }" :title="t('nonogram.colourN', { n: i + 1 })"
                    role="radio" :aria-checked="selected === i + 1" @click="selected = i + 1"></button>
            <button class="swatch eraser" :class="{ active: selected === 0 }" :title="t('nonogram3dEditor.eraser')"
                    role="radio" :aria-checked="selected === 0" @click="selected = 0"><ion-icon name="close-outline"></ion-icon></button>
          </div>

          <div class="tool-group">
            <button class="tool" :title="t('nonogram.undo')" :disabled="!history.canUndo.value" @click="undo"><ion-icon name="return-up-back-outline"></ion-icon></button>
            <button class="tool" :title="t('nonogram.redo')" :disabled="!history.canRedo.value" @click="redo"><ion-icon name="return-up-forward-outline"></ion-icon></button>
          </div>

          <div class="tool-group">
            <button v-for="move in MOVES" :key="move.key" class="tool" :title="t(`nonogram3dEditor.move.${move.key}`)"
                    @click="commit(shiftModel(model, ...move.by))"><ion-icon :name="move.icon"></ion-icon></button>
            <button class="tool" :title="t('nonogram3dEditor.turn')" @click="commit(turnModel(model))"><ion-icon name="reload-outline"></ion-icon></button>
            <button class="tool" :title="t('editor.flipH')" @click="commit(flipModel(model))"><ion-icon name="swap-horizontal-outline"></ion-icon></button>
            <button class="tool" :title="t('editor.clear')" @click="commit(blankModel(size.width, size.height, size.depth))"><ion-icon name="trash-outline"></ion-icon></button>
          </div>

          <label class="tool-group symmetric" :title="t('nonogram3dEditor.symmetricTitle')">
            <input v-model="symmetric" type="checkbox"> {{ t('nonogram3dEditor.symmetric') }}
          </label>
        </div>

        <div class="views">
          <div class="view">
            <h2>{{ t('nonogram3dEditor.layerTitle') }}</h2>
            <div class="view-tools">
              <div class="tool-group" role="radiogroup" :aria-label="t('nonogram3dEditor.viewFrom')">
                <button v-for="axis in [2, 0, 1]" :key="axis" class="tool" :class="{ active: layer.axis === axis }" role="radio"
                        :aria-checked="layer.axis === axis" @click="setAxis(axis)">{{ t(`nonogram3dEditor.axis.${AXIS_KEYS[axis]}`) }}</button>
              </div>
              <div class="tool-group">
                <button class="tool" :title="t('nonogram3dEditor.previousLayer')" :disabled="layer.index === 0" @click="setLayer(layer.index - 1)"><ion-icon name="chevron-back-outline"></ion-icon></button>
                <output class="layer-number">{{ t('nonogram3dEditor.layerN', { n: layer.index + 1, total: layerCount }) }}</output>
                <button class="tool" :title="t('nonogram3dEditor.nextLayer')" :disabled="layer.index === layerCount - 1" @click="setLayer(layer.index + 1)"><ion-icon name="chevron-forward-outline"></ion-icon></button>
              </div>
            </div>
            <div ref="gridArea" class="grid-area">
              <svg class="editor-svg main-grid" :width="columns * cell + 2" :height="rows * cell + 2" v-on="gridHandlers">
                <rect :width="columns * cell" :height="rows * cell" fill="#ffffff" />
                <template v-for="(row, y) in grid" :key="`r${y}`">
                  <template v-for="(value, x) in row" :key="`c${x}`">
                    <rect v-if="value" :x="x * cell" :y="y * cell" :width="cell" :height="cell" :fill="fills[value - 1]" />
                    <rect v-else-if="showBehind && behind && behind[y][x]" class="behind" :x="x * cell" :y="y * cell"
                          :width="cell" :height="cell" :fill="fills[behind[y][x] - 1]" />
                  </template>
                </template>
                <path :d="gridLines.thin" class="grid-thin" />
                <path :d="gridLines.thick" class="grid-thick" />
                <rect v-for="c in markedCells" :key="`m${c.x}-${c.y}`" class="ambiguous" :x="c.x * cell + 2" :y="c.y * cell + 2" :width="cell - 4" :height="cell - 4" />
                <g v-if="hover" class="hover-label" :transform="labelAt(hover)">
                  <rect x="-30" y="-11" width="60" height="22" rx="11" />
                  <text>{{ dragText || `${hover.x + 1}, ${hover.y + 1}` }}</text>
                </g>
              </svg>
            </div>
            <p class="muted">{{ t(`nonogram3dEditor.axisHelp.${AXIS_KEYS[layer.axis]}`) }}</p>
            <label class="checkbox-line"><input v-model="showBehind" type="checkbox"> {{ t(`nonogram3dEditor.showBehind.${AXIS_KEYS[layer.axis]}`) }}</label>
            <button class="button is-small" :disabled="!behind" @click="copyBehind">{{ t(`nonogram3dEditor.copyBehind.${AXIS_KEYS[layer.axis]}`) }}</button>
          </div>

          <div class="view">
            <h2>{{ t('nonogram3dEditor.modelTitle') }}</h2>
            <div class="view-tools">
              <div class="tool-group" role="radiogroup" :aria-label="t('nonogram3dEditor.modelTool')">
                <button v-for="mode in ['add', 'paint', 'remove']" :key="mode" class="tool" :class="{ active: modelTool === mode }" role="radio"
                        :aria-checked="modelTool === mode" @click="modelTool = mode">{{ t(`nonogram3dEditor.modelTools.${mode}`) }}</button>
              </div>
            </div>
            <ModelView :size="size" :cells="flat" :colors="fills" :layer="layer" :marked="marked" :label="t('nonogram3dEditor.modelTitle')" @face="onFace" />
            <p class="muted">{{ modelNote || t('nonogram3dEditor.modelHelp') }}</p>
          </div>
        </div>
        <p class="help">{{ t('nonogram3dEditor.help') }}</p>
      </section>

      <aside class="side">
        <section class="card" :class="{ ok: status === 'ready', bad: status === 'stuck' }" aria-live="polite">
          <h2>{{ t('editor.check') }}</h2>
          <p class="status-line">
            <ion-icon :name="STATUS_ICONS[status]"></ion-icon>
            <span>{{ t(`nonogram3dEditor.status.${status}`, { n: stuck.length }, stuck.length) }}</span>
          </p>
          <template v-if="status === 'stuck'">
            <button class="button is-small" :disabled="fixing" @click="findFixes">{{ fixing ? t('editor.searchingFixes') : t('editor.suggestFixes') }}</button>
            <ul v-if="fixes?.length" class="fix-list">
              <li v-for="fix in fixes" :key="`${fix.x}-${fix.y}-${fix.z}`">
                <button class="button is-small" @click="applyFix(fix)">
                  {{ t(fix.value ? 'nonogram3dEditor.fixAdd' : 'nonogram3dEditor.fixRemove', { x: fix.x + 1, y: fix.y + 1, z: fix.z + 1 }) }}
                </button>
              </li>
            </ul>
            <p v-else-if="fixes" class="muted">{{ t('nonogram3dEditor.noFix') }}</p>
          </template>
        </section>

        <section class="card">
          <h2>{{ t('nonogram3dEditor.cluesTitle') }}</h2>
          <p class="muted">{{ t('nonogram3dEditor.cluesText') }}</p>
          <label class="field-label">{{ t('nonogram3dEditor.keep') }}
            <input v-model.number="keepInput" class="keep-range" type="range" :min="MIN_KEEP * 100" max="100" step="5" @change="applyKeep">
          </label>
          <p v-if="shown" class="muted">{{ t('nonogram3dEditor.clueCount', countShown(shown)) }}</p>
          <button class="button is-small" :disabled="status !== 'ready'" :title="t('nonogram3dEditor.rerollTitle')" @click="reroll">{{ t('nonogram3dEditor.reroll') }}</button>
        </section>

        <DifficultyScore type="nonogram3d" :score="score" :checking="status === 'checking'" :edit-id="editId" />

        <section class="card">
          <h2>{{ t('editor.puzzle') }}</h2>
          <label class="field-label">{{ t('overview.name') }}
            <input v-model.trim="name" class="input" maxlength="80" :placeholder="t('nonogram3dEditor.namePlaceholder')">
          </label>
          <div class="size-row three">
            <label v-for="side in ['width', 'height', 'depth']" :key="side" class="field-label">{{ t(`nonogram3dEditor.size.${side}`) }}
              <input v-model.number="sizeInput[side]" class="input" type="number" :min="MIN_SIDE" :max="MAX_SIDE" @change="applySize">
            </label>
          </div>
          <button class="button is-small trim" :disabled="isEmpty" :title="t('nonogram3dEditor.trimTitle')" @click="commit(trimModel(model))">{{ t('nonogram3dEditor.trim') }}</button>

          <div class="field-label">{{ t('overview.colors') }}</div>
          <div class="colour-list">
            <div v-for="(colour, i) in fills" :key="i" class="colour-row">
              <input type="color" :value="colour" :aria-label="t('editor.colourN', { n: i + 1 })" @input="setFill(i, $event.target.value)">
              <span>{{ t('editor.colourN', { n: i + 1 }) }}</span>
              <button v-if="fills.length > 1" class="tool small" :title="t('editor.removeColour')" @click="removeFill(i)"><ion-icon name="close-outline"></ion-icon></button>
            </div>
            <button v-if="fills.length < MAX_FILLS" class="button is-small" @click="addFill">+ {{ t('editor.addColour') }}</button>
          </div>
        </section>
      </aside>
    </div>

    <section v-if="playing" ref="playCard" class="card play-card">
      <div class="play-head">
        <h2>{{ t('editor.testTitle') }}</h2>
        <button class="button" @click="togglePlay"><ion-icon name="arrow-back-outline"></ion-icon><span>{{ t('editor.backToEditor') }}</span></button>
      </div>
      <p class="muted">{{ t('nonogram3dEditor.testText') }}</p>
      <Nonogram3dBoard :puzzle="playPuzzle" :submit="checkTestAnswer" :assist-request="testAssist" @solved="playSolved = true" />
      <p v-if="playSolved" class="success-text">{{ t('editor.testSolved') }}</p>
    </section>
  </div>
</template>

<script setup>
// 3D nonogram editor. The model is drawn layer by layer on a flat grid, seen
// from the front, the side or above, or cube by cube on the model itself.
//
// The clues follow by themselves: a moment after every change a worker picks
// which lines show theirs, so that line logic alone solves the puzzle
// (chooseClues, shared/puzzles/nonogram3dEditor.js). Where not even all clues
// are enough, the cubes in doubt turn red, and the editor can look for a
// single cube that settles it. Recolouring keeps the clues.
//
// New puzzles are drafted on the server (logged in) or in localStorage until
// published (engine/useDraft.js). Draft: name, fills, model, shown, seed, keep.

import { ref, shallowRef, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useMainStore } from '@/store/store'
import { apiErrorMessage } from '@/i18n'
import PuzzleService from '@/services/PuzzleService'
import { lineCells, rectCells, paint, floodFill } from '@shared/puzzles/nonogramEditor.js'
import {
  MIN_SIDE, MAX_SIDE, MAX_FILLS, MIN_KEEP, DEFAULT_KEEP, blankModel, sizeOfModel, isEmptyModel, cubeOfCell, layerShape,
  layerOf, withLayer, setCubes, mirrorCubes, shiftModel, turnModel, flipModel, resizeModel, trimModel, makeRoom, removeModelColour, countShown
} from '@shared/puzzles/nonogram3dEditor.js'
import nonogram3d from '@shared/puzzles/nonogram3d.js'
import { useGridPointer } from '../engine/useGridPointer'
import { useEditorGrid } from '../engine/useEditorGrid'
import { useHistory } from '../engine/useHistory'
import { useDraft } from '../engine/useDraft'
import EditorHead from '../engine/EditorHead.vue'
import DifficultyScore from '../score/DifficultyScore.vue'
import Nonogram3dBoard from './Nonogram3dBoard.vue'
import ModelView from './ModelView.vue'

const TOOLS = [
  { id: 'pen', label: 'editor.tools.pen', icon: 'pencil-outline', title: 'editor.tools.penTitle' },
  { id: 'free', label: 'editor.tools.free', icon: 'brush-outline', title: 'editor.tools.freeTitle' },
  { id: 'line', label: 'editor.tools.line', icon: 'remove-outline', title: 'editor.tools.lineTitle' },
  { id: 'fill', label: 'editor.tools.fill', icon: 'color-fill-outline', title: 'editor.tools.fillTitle' },
  { id: 'pick', label: 'editor.tools.pick', icon: 'eyedrop-outline', title: 'editor.tools.pickTitle' }
]
const TOOL_KEYS = { p: 'pen', h: 'free', l: 'line', f: 'fill', i: 'pick' }
const MOVES = [
  { key: 'left', by: [-1, 0, 0], icon: 'arrow-back-outline' },
  { key: 'right', by: [1, 0, 0], icon: 'arrow-forward-outline' },
  { key: 'up', by: [0, -1, 0], icon: 'arrow-up-outline' },
  { key: 'down', by: [0, 1, 0], icon: 'arrow-down-outline' },
  { key: 'front', by: [0, 0, -1], icon: 'chevron-down-outline' },
  { key: 'back', by: [0, 0, 1], icon: 'chevron-up-outline' }
]
const AXIS_KEYS = ['side', 'top', 'front']
const STATUS_ICONS = { empty: 'cube-outline', checking: 'hourglass-outline', ready: 'checkmark-circle', stuck: 'alert-circle' }
const DEFAULT_FILLS = ['#d92d3a', '#2f6fb5', '#f5c532', '#2e8b4a', '#8a4f22', '#fff6e8', '#22222a', '#e8892e', '#f2a0a8', '#7957d5', '#8a8f98', '#7ec4e8']
const CHECK_DELAY = 200

const route = useRoute()
const router = useRouter()
const store = useMainStore()
const { t } = useI18n()
const editId = computed(() => (route.params.id ? Number(route.params.id) : null))
const title = computed(() => t(editId.value ? 'nonogram3dEditor.titleEdit' : 'nonogram3dEditor.titleCreate'))
const isAdmin = computed(() => store.user?.role === 'Admin')

const history = useHistory()
const name = ref('')
const fills = ref(DEFAULT_FILLS.slice(0, 3))
const model = shallowRef(blankModel(6, 6, 6))
const tool = ref('pen')
const selected = ref(1)
const symmetric = ref(false)
const loadError = ref('')

const size = computed(() => sizeOfModel(model.value))
const flat = computed(() => model.value.flat(2))
const isEmpty = computed(() => isEmptyModel(model.value))

// ---------------------------------------------------------------------------
// The layer on the flat grid
// ---------------------------------------------------------------------------

const layer = ref({ axis: 2, index: 0 })
const showBehind = ref(true)
const layersOf = axis => [size.value.width, size.value.height, size.value.depth][axis]
const layerCount = computed(() => layersOf(layer.value.axis))
const setLayer = index => { layer.value = { ...layer.value, index: Math.min(layerCount.value - 1, Math.max(0, index)) } }
function setAxis (axis) {
  layer.value = { axis, index: Math.min(layer.value.index, layersOf(axis) - 1) }
  nextTick(fitToScreen)
}

const grid = computed(() => layerOf(model.value, layer.value.axis, layer.value.index))
// The layer behind the one shown (seen from the right, that is the one to its left).
const behindIndex = computed(() => layer.value.index + (layer.value.axis === 0 ? -1 : 1))
const behind = computed(() => (behindIndex.value >= 0 && behindIndex.value < layerCount.value
  ? layerOf(model.value, layer.value.axis, behindIndex.value) : null))
const copyBehind = () => commit(withLayer(model.value, layer.value.axis, layer.value.index, behind.value))

const cell = ref(36)
const shape = computed(() => layerShape(size.value, layer.value.axis))
const columns = computed(() => shape.value.columns)
const rows = computed(() => shape.value.rows)
const { hover, dragText, gridLines, labelAt, withHover } = useEditorGrid({ cell, width: columns, height: rows })

// ---------------------------------------------------------------------------
// Clues and check, in a Web Worker
// ---------------------------------------------------------------------------

const shown = shallowRef(null)
const score = ref(null)
const status = ref('empty')
const stuck = shallowRef([])
const fixes = shallowRef(null)
const fixing = ref(false)
const seed = ref(1)
const keep = ref(DEFAULT_KEEP)
const keepInput = ref(DEFAULT_KEEP * 100)

let worker = null
let requestId = 0
const pending = new Map()
function ask (message) {
  return new Promise((resolve, reject) => {
    const id = ++requestId
    pending.set(id, { resolve, reject })
    worker.postMessage({ id, ...JSON.parse(JSON.stringify(message)) })
  })
}

const marked = computed(() => new Set(status.value === 'stuck' ? stuck.value : []))
const indexOf = ({ x, y, z }) => (z * size.value.height + y) * size.value.width + x
const markedCells = computed(() => {
  if (!marked.value.size) return []
  return grid.value.flatMap((row, y) => row.flatMap((_, x) =>
    (marked.value.has(indexOf(cubeOfCell(size.value, layer.value.axis, layer.value.index, { x, y }))) ? [{ x, y }] : [])))
})

let checkTimer = null
let checkRun = 0
/** Picks new clues, or (keepClues) only rates the ones there are. */
function check (keepClues = false) {
  const run = ++checkRun
  clearTimeout(checkTimer)
  fixes.value = null
  if (!keepClues) shown.value = null
  score.value = null
  if (isEmpty.value) {
    status.value = 'empty'
    return
  }
  status.value = 'checking'
  checkTimer = setTimeout(async () => {
    let result
    try {
      result = await ask(keepClues && shown.value
        ? { kind: 'rate', model: model.value, shown: shown.value }
        : { kind: 'choose', model: model.value, seed: seed.value, keep: keep.value })
    } catch {
      result = { status: 'stuck', cells: [] }
    }
    // The model changed meanwhile: a newer check is on its way.
    if (run !== checkRun) return
    stuck.value = result.cells || []
    shown.value = result.shown || null
    score.value = result.score ?? null
    status.value = result.status
    saveDraft()
  }, CHECK_DELAY)
}

function applyKeep () {
  keep.value = keepInput.value / 100
  check()
  saveDraft()
}
function reroll () {
  seed.value += 1
  check()
}

async function findFixes () {
  const run = checkRun
  fixing.value = true
  try {
    const result = await ask({ kind: 'fixes', model: model.value, cells: stuck.value })
    if (run === checkRun) fixes.value = result
  } catch {
    if (run === checkRun) fixes.value = []
  } finally {
    fixing.value = false
  }
}
const applyFix = fix => commit(setCubes(model.value, [fix], fix.value))

// ---------------------------------------------------------------------------
// Changes and history
// ---------------------------------------------------------------------------

const outline = m => m.flat(2).map(v => (v ? 1 : 0)).join('')

function apply (next) {
  const before = size.value
  const sameShape = outline(next) === outline(model.value) && JSON.stringify(sizeOfModel(next)) === JSON.stringify(before)
  model.value = next
  if (JSON.stringify(size.value) !== JSON.stringify(before)) {
    sizeInput.value = { ...size.value }
    setLayer(layer.value.index)
    nextTick(fitToScreen)
  }
  // Only colours changed: the clues are still right.
  if (!sameShape) check()
  saveDraft()
}

// Snapshots hold the colours too: removing one renumbers the model.
const snapshot = () => JSON.stringify({ model: model.value, fills: fills.value })
function commit (next) {
  modelNote.value = ''
  if (JSON.stringify(next) === JSON.stringify(model.value)) return
  apply(next)
  history.push(snapshot())
}

function restore (json) {
  if (!json) return
  const state = JSON.parse(json)
  fills.value = state.fills
  selected.value = Math.min(selected.value, fills.value.length)
  apply(state.model)
}
const undo = () => restore(history.undo())
const redo = () => restore(history.redo())

// ---------------------------------------------------------------------------
// Drawing on the layer
// ---------------------------------------------------------------------------

let stroke = null // { model, grid, start, last, value }

/** The model with the cells that differ from the stroke's start painted. */
function paintStroke (nextGrid) {
  const cubes = nextGrid.flatMap((row, y) => row.flatMap((v, x) =>
    (v !== stroke.grid[y][x] ? [cubeOfCell(size.value, layer.value.axis, layer.value.index, { x, y })] : [])))
  model.value = setCubes(stroke.model, symmetric.value ? mirrorCubes(cubes, size.value.width) : cubes, stroke.value)
}

const pointer = useGridPointer({
  cellSize: cell,
  width: columns,
  height: rows,
  enabled: () => !playing.value,
  onStart (pos, event) {
    if (tool.value === 'pick') {
      selected.value = grid.value[pos.y][pos.x]
      tool.value = 'pen'
      return
    }
    stroke = { model: model.value, grid: grid.value, start: pos, last: pos, value: event.button === 2 ? 0 : selected.value }
    stroke.drawn = tool.value === 'fill'
      ? floodFill(stroke.grid, pos.x, pos.y, stroke.value)
      : paint(stroke.grid, [pos], stroke.value)
    paintStroke(stroke.drawn)
  },
  onMove (pos) {
    hover.value = pos
    if (!stroke || tool.value === 'fill') return
    if (tool.value === 'free') stroke.drawn = paint(stroke.drawn, lineCells(stroke.last, pos), stroke.value)
    else if (tool.value === 'line') stroke.drawn = paint(stroke.grid, lineCells(stroke.start, pos), stroke.value)
    else {
      stroke.drawn = paint(stroke.grid, rectCells(stroke.start, pos), stroke.value)
      dragText.value = `${Math.abs(pos.x - stroke.start.x) + 1} × ${Math.abs(pos.y - stroke.start.y) + 1}`
    }
    stroke.last = pos
    paintStroke(stroke.drawn)
  },
  onEnd () {
    dragText.value = ''
    if (!stroke) return
    const next = model.value
    model.value = stroke.model
    stroke = null
    commit(next)
  }
})
const gridHandlers = withHover(pointer)

// ---------------------------------------------------------------------------
// Building on the model
// ---------------------------------------------------------------------------

const modelTool = ref('add')
const modelNote = ref('')

function onFace (face, button) {
  const cube = { x: face.x, y: face.y, z: face.z }
  const set = (target, value) => commit(setCubes(model.value, symmetric.value ? mirrorCubes([target], size.value.width) : [target], value))
  const value = model.value[cube.z][cube.y][cube.x]
  if (tool.value === 'pick' && value) {
    selected.value = value
    tool.value = 'pen'
  } else if (button === 2 || modelTool.value === 'remove') {
    set(cube, 0)
  } else if (modelTool.value === 'paint' || !value) {
    // A red see-through cube is an empty place: a click fills it.
    set(cube, selected.value || (value ? 0 : 1))
  } else {
    const next = { ...cube }
    const along = ['x', 'y', 'z'][face.axis]
    next[along] += face.side
    if (model.value[next.z]?.[next.y]?.[next.x] !== undefined) {
      set(next, selected.value || 1)
      return
    }
    // Beyond the box: move the model over or make the box longer.
    const room = makeRoom(model.value, face.axis, face.side)
    if (!room) {
      modelNote.value = t('nonogram3dEditor.edge', { max: MAX_SIDE })
      return
    }
    next[along] += room.moved
    const targets = symmetric.value ? mirrorCubes([next], sizeOfModel(room.model).width) : [next]
    commit(setCubes(room.model, targets, selected.value || 1))
    // The layer being drawn stays the same one.
    if (face.axis === layer.value.axis) setLayer(layer.value.index + room.moved)
  }
}

// ---------------------------------------------------------------------------
// Size and colours
// ---------------------------------------------------------------------------

const sizeInput = ref({ ...size.value })
function applySize () {
  const clamp = n => Math.min(MAX_SIDE, Math.max(MIN_SIDE, Math.round(Number(n) || MIN_SIDE)))
  const next = { width: clamp(sizeInput.value.width), height: clamp(sizeInput.value.height), depth: clamp(sizeInput.value.depth) }
  sizeInput.value = { ...next }
  commit(resizeModel(model.value, next))
}

function setFill (i, colour) { fills.value = fills.value.map((c, j) => (j === i ? colour : c)); saveDraft() }
function addFill () {
  fills.value = [...fills.value, DEFAULT_FILLS.find(c => !fills.value.includes(c)) || '#888888']
  selected.value = fills.value.length
  saveDraft()
}
function removeFill (i) {
  fills.value = fills.value.filter((_, j) => j !== i)
  selected.value = Math.min(selected.value, fills.value.length)
  apply(removeModelColour(model.value, i + 1))
  history.push(snapshot())
}

// ---------------------------------------------------------------------------
// Test play
// ---------------------------------------------------------------------------

const playing = ref(false)
const playSolved = ref(false)
const PLAY_ID = 'editor-preview'
const playPuzzle = shallowRef(null)
const playCard = ref(null)
let playData = null

// The puzzle as the server would store it (shared/puzzles/nonogram3d.js).
const puzzleData = () => ({
  ...size.value, numColor: fills.value.length, colors: [...fills.value, '#FFFFFF'], solution: model.value, shown: shown.value
})
const checkTestAnswer = async answer => nonogram3d.validate(playData, answer)
// "Tipp" and "Prüfen" worked out here, as the server would.
const testAssist = async (kind, state) => ({ data: nonogram3d.assist(playData, kind, state) })

function togglePlay () {
  if (playing.value) { playing.value = false; return }
  try { localStorage.removeItem(`logivilia:nonogram3d:${PLAY_ID}`) } catch { /* ignore */ }
  playData = JSON.parse(JSON.stringify(puzzleData()))
  playPuzzle.value = { id: PLAY_ID, type: 'nonogram3d', name: name.value, ...nonogram3d.computeClues(playData) }
  playSolved.value = false
  playing.value = true
  nextTick(() => playCard.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}
watch(playing, (on) => { if (!on) nextTick(fitToScreen) })

// ---------------------------------------------------------------------------
// Draft and saving
// ---------------------------------------------------------------------------

const isModel = m => Array.isArray(m) && m.length >= MIN_SIDE && m.every(layer => Array.isArray(layer) &&
  layer.length === m[0].length && layer.every(row => Array.isArray(row) && row.length === m[0][0].length))

const draft = useDraft({
  type: 'nonogram3d',
  storageKey: 'logivilia:nonogram3d-draft',
  editId,
  content: () => ({ name: name.value, fills: fills.value, model: model.value, shown: shown.value, seed: seed.value, keep: keep.value }),
  isValid: d => !!d && isModel(d.model) && Array.isArray(d.fills) && d.fills.length > 0
})
const draftStatus = draft.status
const saveDraft = draft.save
watch(name, saveDraft)

const saving = ref(false)
const saveError = ref('')
const saveBlocker = computed(() => {
  if (!name.value) return t('editor.needName')
  if (status.value === 'empty') return t('nonogram3dEditor.status.empty')
  if (status.value === 'stuck') return t('nonogram3dEditor.needSolvable')
  return ''
})
const canSave = computed(() => store.isUserLoggedIn && store.user?.emailVerified !== false && !saveBlocker.value && status.value === 'ready')

async function save () {
  saving.value = true
  saveError.value = ''
  const puzzle = { type: 'nonogram3d', name: name.value, ...puzzleData() }
  try {
    const { data } = editId.value
      ? await PuzzleService.put({ ...puzzle, id: editId.value })
      : await PuzzleService.post({
        ...puzzle, ...draft.publishFields(), date: new Date().toISOString().slice(0, 10), author: store.user?.username
      })
    if (!editId.value) await draft.published()
    router.push(`/puzzle/${data.id}`)
  } catch (err) {
    saveError.value = apiErrorMessage(err)
  } finally {
    saving.value = false
  }
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

const gridArea = ref(null)
function fitToScreen () {
  const available = (gridArea.value?.clientWidth || 380) - 4
  cell.value = Math.min(44, Math.max(20, Math.floor(Math.min(available, 380) / Math.max(columns.value, rows.value))))
}

function onKey (event) {
  if (playing.value || event.target.closest?.('input:not([type="range"]):not([type="checkbox"]), textarea, select, [contenteditable]')) return
  const ctrl = event.ctrlKey || event.metaKey
  const key = event.key.toLowerCase()
  if (ctrl && key === 'z') {
    event.preventDefault()
    event.shiftKey ? redo() : undo()
  } else if (ctrl && key === 'y') {
    event.preventDefault()
    redo()
  } else if (ctrl || event.altKey) {
    // Browser shortcuts stay the browser's.
  } else if (/^[0-9]$/.test(key) && Number(key) <= fills.value.length) {
    selected.value = Number(key)
  } else if (TOOL_KEYS[key]) {
    tool.value = TOOL_KEYS[key]
  } else if (key === ',' || key === '.') {
    setLayer(layer.value.index + (key === '.' ? 1 : -1))
  }
}

async function load () {
  if (editId.value) {
    try {
      const { data } = await PuzzleService.source(editId.value)
      if (data.type !== 'nonogram3d' || !isModel(data.solution)) throw new Error('not a 3D nonogram')
      // Published puzzles are locked for their author (only Admins edit them).
      if (data.status === 'published' && !isAdmin.value) { loadError.value = t('editor.locked'); return }
      name.value = data.name || ''
      fills.value = data.colors.slice(0, -1)
      model.value = data.solution.map(l => l.map(row => row.map(Number)))
      // Its own choice of clues stays until the model changes.
      shown.value = data.shown || Object.fromEntries(Object.entries(nonogram3d.computeClues(data).clues).map(([axis, g]) => [axis, g.map(row => row.map(() => 1))]))
    } catch (err) {
      loadError.value = err.response ? apiErrorMessage(err) : t('editor.cannotEdit')
      return
    }
  } else {
    const saved = await draft.load()
    if (saved) {
      name.value = saved.name || ''
      fills.value = saved.fills
      model.value = saved.model
      shown.value = saved.shown || null
      seed.value = Number(saved.seed) || 1
      keep.value = Number(saved.keep) || DEFAULT_KEEP
    }
    draft.ready()
  }
  if (shown.value) {
    const { clues, lines } = countShown(shown.value)
    if (editId.value) keep.value = Math.max(MIN_KEEP, Math.round((clues / lines) * 20) / 20)
  }
  keepInput.value = Math.round(keep.value * 100)
  sizeInput.value = { ...size.value }
  history.reset(snapshot())
  check(Boolean(shown.value))
  await nextTick()
  fitToScreen()
}

onMounted(() => {
  worker = new Worker(new URL('./editorWorker.js', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }) => {
    const entry = pending.get(data.id)
    if (!entry) return
    pending.delete(data.id)
    data.error ? entry.reject(new Error(data.error)) : entry.resolve(data.result)
  }
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', fitToScreen)
  load()
})
onBeforeUnmount(() => {
  clearTimeout(checkTimer)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', fitToScreen)
  worker?.terminate()
})
</script>

<style lang="scss" scoped>
@import '../engine/editor.scss';

.symmetric {
  gap: 6px;
  padding: 0 9px;
  min-height: 38px;
  font-size: 13px;
  color: var(--lv-text, #374151);
}

.views {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  gap: 18px;
}

.view { min-width: 0; }

.view-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

.layer-number {
  min-width: 7.6em;
  font-size: 13px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.grid-area { margin-bottom: 6px; }

.behind { opacity: 0.22; }

.fix-list {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  margin-top: 8px;
}

.keep-range { display: block; width: 100%; margin-top: 4px; accent-color: var(--accent); }

.size-row.three { grid-template-columns: repeat(3, 1fr); }

.trim { margin-bottom: 12px; }
</style>
