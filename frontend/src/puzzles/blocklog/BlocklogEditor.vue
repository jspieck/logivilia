<template>
  <div class="editor-page">
    <h1 v-if="loadError || playing" class="page-title">{{ editId ? $t('blocklogEditor.titleEdit') : $t('blocklogEditor.titleCreate') }}</h1>
    <EditorHead v-else-if="!importing" :title="editId ? $t('blocklogEditor.titleEdit') : $t('blocklogEditor.titleCreate')" :editing="!!editId" :can-test="!!information" :can-save="canSave" :saving="saving"
                :blocker="saveBlocker" :error="saveError" :draft-status="draftStatus" @import="openStudio" @test="togglePlay" @save="save" />
    <div v-if="loadError" class="notification is-danger">{{ loadError }}</div>

    <!-- Hidden (not destroyed) while test-playing or importing: the drawing stays as it is. -->
    <div v-else v-show="!playing && !importing" class="editor-layout">
      <!-- Drawing -->
      <section class="card canvas-card">
        <div class="toolbar">
          <div class="tool-group" role="radiogroup" :aria-label="$t('editor.tool')">
            <button v-for="item in tools" :key="item.id" class="tool" :class="{ active: tool === item.id }"
                    :title="$t(item.title)" role="radio" :aria-checked="tool === item.id" @click="tool = item.id">
              <ion-icon :name="item.icon"></ion-icon><span>{{ $t(item.label) }}</span>
            </button>
          </div>

          <div class="tool-group palette" role="radiogroup" :aria-label="$t('nonogram.colour')">
            <button v-for="(colour, i) in fills" :key="i" class="swatch" :style="{ backgroundColor: colour }"
                    :class="{ active: selected === i + 1 }" :title="$t('nonogram.colourN', { n: i + 1 })"
                    role="radio" :aria-checked="selected === i + 1" @click="pickColour(i + 1)"></button>
            <button class="swatch eraser" :style="{ backgroundColor: background }" :class="{ active: selected === 0 }"
                    :title="$t('editor.eraser')" role="radio" :aria-checked="selected === 0"
                    @click="pickColour(0)"><ion-icon name="close-outline"></ion-icon></button>
          </div>

          <div class="tool-group">
            <button class="tool" :title="$t('nonogram.undo')" :disabled="!history.canUndo.value" @click="undo">
              <ion-icon name="return-up-back-outline"></ion-icon>
            </button>
            <button class="tool" :title="$t('nonogram.redo')" :disabled="!history.canRedo.value" @click="redo">
              <ion-icon name="return-up-forward-outline"></ion-icon>
            </button>
          </div>

          <div class="tool-group">
            <button class="tool" :title="$t('editor.shiftLeft')" @click="moveBy(-1, 0)"><ion-icon name="arrow-back-outline"></ion-icon></button>
            <button class="tool" :title="$t('editor.shiftUp')" @click="moveBy(0, -1)"><ion-icon name="arrow-up-outline"></ion-icon></button>
            <button class="tool" :title="$t('editor.shiftDown')" @click="moveBy(0, 1)"><ion-icon name="arrow-down-outline"></ion-icon></button>
            <button class="tool" :title="$t('editor.shiftRight')" @click="moveBy(1, 0)"><ion-icon name="arrow-forward-outline"></ion-icon></button>
            <button class="tool" :title="$t('editor.flipH')" @click="flip('h')"><ion-icon name="swap-horizontal-outline"></ion-icon></button>
            <button class="tool" :title="$t('editor.flipV')" @click="flip('v')"><ion-icon name="swap-vertical-outline"></ion-icon></button>
            <button class="tool" :title="$t('editor.clear')" @click="clearAll"><ion-icon name="trash-outline"></ion-icon></button>
          </div>

          <label class="tool-group mirror" :title="$t('editor.mirror.title')">
            <ion-icon name="git-compare-outline"></ion-icon>
            <select v-model="mirror" :aria-label="$t('editor.mirror.title')">
              <option v-for="mode in ['', 'v', 'h', 'vh']" :key="mode" :value="mode">{{ $t(`editor.mirror.${mode || 'off'}`) }}</option>
            </select>
          </label>

          <div class="tool-group">
            <button class="tool" :title="$t('nonogram.zoomOut')" @click="zoom.zoomOut"><ion-icon name="remove-outline"></ion-icon></button>
            <button class="tool" :title="$t('nonogram.zoomIn')" @click="zoom.zoomIn"><ion-icon name="add-outline"></ion-icon></button>
          </div>

          <PhotoBar :photo="photo" />
        </div>

        <SelectionBar :selection="selection" :tool="tool" />

        <div ref="gridArea" class="grid-area">
          <svg class="editor-svg main-grid" :width="width * cell + 2" :height="height * cell + 2" v-on="gridHandlers">
            <rect :width="width * cell" :height="height * cell" :fill="background" />

            <!-- The picture; pale once there are numbers, so they stand out -->
            <g class="picture" :class="{ pale: rects.length && !pictureOnly && !selection.preview.value }">
              <template v-for="(row, y) in shownPicture" :key="`r${y}`">
                <template v-for="(value, x) in row" :key="`c${x}`">
                  <rect v-if="value > 0" :x="x * cell" :y="y * cell" :width="cell" :height="cell" :fill="fills[value - 1]" />
                </template>
              </template>
            </g>

            <image v-if="photo.image.value" v-bind="photo.image.value" class="photo" />
            <path :d="gridLines.thin" class="grid-thin" />
            <path :d="gridLines.thick" class="grid-thick" />

            <template v-if="!pictureOnly && !selection.preview.value">
              <!-- The blocks the numbers make -->
              <rect v-for="(r, k) in rects" :key="`b${k}`" class="block"
                    :x="r.x * cell + 1.5" :y="r.y * cell + 1.5" :width="r.w * cell - 3" :height="r.h * cell - 3" />

              <!-- Numbers, in the colour of their block -->
              <g v-for="(r, k) in rects" :key="`n${k}`" class="number" :transform="`translate(${r.cx * cell}, ${r.cy * cell})`">
                <circle :cx="cell / 2" :cy="cell / 2" :r="cell * 0.4" :fill="colourOf(picture[r.cy][r.cx])" />
                <text :x="cell / 2" :y="cell / 2 + 1" :fill="textOn(colourOf(picture[r.cy][r.cx]))"
                      :style="{ fontSize: `${r.n > 9 ? cell * 0.42 : cell * 0.52}px` }">{{ r.n }}</text>
              </g>
            </template>

            <g v-if="selection.count.value" class="selection">
              <path :d="selection.outline(cell)" />
              <path :d="selection.outline(cell)" class="dashes" />
            </g>
            <g v-if="hover" class="hover-label" :transform="labelAt(hover)">
              <rect x="-30" y="-11" width="60" height="22" rx="11" />
              <text>{{ dragText || `${hover.x + 1}, ${hover.y + 1}` }}</text>
            </g>
          </svg>
        </div>
        <p class="help">{{ $t('blocklogEditor.help') }}</p>
      </section>

      <!-- Side panel -->
      <aside class="side">
        <section class="card status-card" :class="statusClass">
          <h2>{{ $t('editor.check') }}</h2>
          <p class="status-line">
            <ion-icon :name="statusIcon"></ion-icon>
            <span>{{ statusText }}</span>
          </p>
          <p v-if="rects.length" class="muted stats">{{ $t('blocklogEditor.stats', stats) }}</p>
          <label v-if="rects.length" class="checkbox-line">
            <input v-model="pictureOnly" type="checkbox"> {{ $t('blocklogEditor.pictureOnly') }}
          </label>
        </section>

        <section class="card">
          <h2>{{ $t('blocklogEditor.generateTitle') }}</h2>
          <p class="muted">{{ $t('blocklogEditor.generateText') }}</p>
          <label class="field-label">{{ $t('blocklogEditor.maxArea') }}
            <input v-model.number="maxAreaInput" class="input" type="number" :min="MIN_MAX_AREA" :max="MAX_MAX_AREA">
          </label>
          <div class="button-row">
            <button class="button is-small is-primary" :disabled="generating || !hasPicture" @click="runGenerate(false)">
              {{ generating ? $t('blocklogEditor.generating') : $t('blocklogEditor.generate') }}
            </button>
            <button class="button is-small" :disabled="generating || !hasPicture" :title="$t('blocklogEditor.regenerateTitle')"
                    @click="runGenerate(true)">{{ $t('blocklogEditor.regenerate') }}</button>
            <button class="button is-small" :disabled="generating || !rects.length" @click="clearNumbers">
              {{ $t('blocklogEditor.clearNumbers') }}
            </button>
          </div>
          <p v-if="generateNote" class="muted">{{ generateNote }}</p>
        </section>

        <HardenCard type="blocklog" :harden="harden" :ready="!!information" @run="runHarden" />

        <section class="card">
          <h2>{{ $t('editor.puzzle') }}</h2>
          <label class="field-label">{{ $t('overview.name') }}
            <input v-model.trim="name" class="input" maxlength="80" :placeholder="$t('editor.namePlaceholder')">
          </label>
          <div class="size-row">
            <label class="field-label">{{ $t('overview.width') }}
              <input v-model.number="sizeInput.width" class="input" type="number" :min="MIN_SIZE" :max="MAX_SIZE" @change="applySize">
            </label>
            <label class="field-label">{{ $t('overview.height') }}
              <input v-model.number="sizeInput.height" class="input" type="number" :min="MIN_SIZE" :max="MAX_SIZE" @change="applySize">
            </label>
          </div>
          <label class="field-label">{{ $t('overview.difficulty') }}
            <select v-model.number="difficulty" class="input">
              <option v-for="d in 5" :key="d" :value="d">{{ d }}{{ d === suggested ? ` (${$t('editor.suggested')})` : '' }}</option>
            </select>
          </label>

          <div class="field-label">{{ $t('overview.colors') }}</div>
          <div class="colour-list">
            <div v-for="(colour, i) in fills" :key="i" class="colour-row">
              <input type="color" :value="colour" :aria-label="$t('editor.colourN', { n: i + 1 })" @input="setFill(i, $event.target.value)">
              <span>{{ $t('editor.colourN', { n: i + 1 }) }}</span>
              <button v-if="fills.length > 1" class="tool small" :title="$t('editor.removeColour')" @click="removeFill(i)">
                <ion-icon name="close-outline"></ion-icon>
              </button>
            </div>
            <div class="colour-row">
              <input type="color" :value="background" :aria-label="$t('editor.background')" @input="setBackground($event.target.value)">
              <span>{{ $t('editor.background') }}</span>
            </div>
            <button v-if="fills.length < MAX_FILLS" class="button is-small" @click="addFill">+ {{ $t('editor.addColour') }}</button>
          </div>
        </section>
      </aside>
    </div>

    <ImageStudio v-if="studioOpened" v-show="importing" type="blocklog" :visible="importing" @accept="acceptImport" @trace="traceImport" @close="importing = false" />

    <section v-if="playing" ref="playCard" class="card play-card">
      <div class="play-head">
        <h2>{{ $t('editor.testTitle') }}</h2>
        <button class="button" @click="togglePlay">
          <ion-icon name="arrow-back-outline"></ion-icon><span>{{ $t('editor.backToEditor') }}</span>
        </button>
      </div>
      <p class="muted">{{ $t('editor.testText') }}</p>
      <BlocklogBoard :puzzle="playPuzzle" :submit="checkTestAnswer" :assist-request="testAssist" @solved="playSolved = true" />
      <p v-if="playSolved" class="success-text">{{ $t('editor.testSolved') }}</p>
    </section>
  </div>
</template>

<script setup>
// Blocklog editor: paint a picture (or import one), then "Zahlen erzeugen"
// cuts it into blocks and places one number in each, so that logic alone
// finds the blocks again (generateBlocklog, in a worker: big pictures take a
// few seconds). "Neu würfeln" tries another cut. Any change to the picture
// drops the numbers; they belong to the picture they were made for.
// New puzzles are drafted on the server (logged in) or in localStorage until
// published (engine/useDraft.js).
//
// Draft: `picture` (rows, 0 = background, k = colour k), `information` (the
// numbers, or null) and `rects` (the blocks they make, for the preview).

import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useMainStore } from '@/store/store'
import { apiErrorMessage } from '@/i18n'
import PuzzleService from '@/services/PuzzleService'
import {
  MIN_SIZE, MAX_SIZE, blankGrid, lineCells, rectCells, paint, floodFill, resize, shift,
  flipHorizontal, flipVertical, removeColour
} from '@shared/puzzles/nonogramEditor.js'
import {
  DEFAULT_MAX_AREA, MIN_MAX_AREA, MAX_MAX_AREA, statsOf, numbersFit
} from '@shared/puzzles/blocklogEditor.js'
import blocklog from '@shared/puzzles/blocklog.js'
import BlocklogBoard from './BlocklogBoard.vue'
import { useGridPointer } from '../engine/useGridPointer'
import { useEditorGrid } from '../engine/useEditorGrid'
import { usePhoto, PHOTO_TOOL } from '../engine/usePhoto'
import { useHistory } from '../engine/useHistory'
import { useZoom } from '../engine/useZoom'
import { useDraft } from '../engine/useDraft'
import { useSelection, SELECTION_TOOLS } from '../engine/useSelection'
import { useHarden } from '../engine/useHarden'
import { mirrorCells } from '@shared/puzzles/gridSelection.js'
import EditorHead from '../engine/EditorHead.vue'
import SelectionBar from '../engine/SelectionBar.vue'
import PhotoBar from '../engine/PhotoBar.vue'
import HardenCard from '../engine/HardenCard.vue'
import ImageStudio from '../studio/ImageStudio.vue'
import { textColorFor } from '../engine/colors'

const TOOLS = [
  { id: 'pen', label: 'editor.tools.pen', icon: 'pencil-outline', title: 'editor.tools.penTitle' },
  { id: 'free', label: 'editor.tools.free', icon: 'brush-outline', title: 'editor.tools.freeTitle' },
  { id: 'line', label: 'editor.tools.line', icon: 'remove-outline', title: 'editor.tools.lineTitle' },
  { id: 'fill', label: 'editor.tools.fill', icon: 'color-fill-outline', title: 'editor.tools.fillTitle' },
  { id: 'pick', label: 'editor.tools.pick', icon: 'eyedrop-outline', title: 'editor.tools.pickTitle' },
  ...SELECTION_TOOLS
]
const TOOL_KEYS = { a: 'select', z: 'wand', p: 'pen', h: 'free', l: 'line', f: 'fill', i: 'pick', b: 'photo' }
const MAX_FILLS = 8
const DRAFT_KEY = 'logivilia:blocklog-draft'

const route = useRoute()
const router = useRouter()
const store = useMainStore()
const { t } = useI18n()
const editId = computed(() => (route.params.id ? Number(route.params.id) : null))
// Admins publish directly; everyone else submits for review.
const isAdmin = computed(() => store.user?.role === 'Admin')

const zoom = useZoom({ base: 25, min: 12, step: 3 })
const cell = zoom.cellSize
const history = useHistory()

const name = ref('')
const difficulty = ref(2)
const fills = ref(['#000000'])
const background = ref('#ffffff')
const picture = ref(blankGrid(15, 15))
// The numbers and the blocks they make; null / [] until generated.
const information = ref(null)
const rects = ref([])
const sizeInput = ref({ width: 15, height: 15 })
const tool = ref('pen')
const selected = ref(1)
// Drawing also paints the mirror image: '', 'v' (left and right), 'h' (top and bottom) or 'vh'.
const mirror = ref('')
const loadError = ref('')
const pictureOnly = ref(false)

const width = computed(() => picture.value[0]?.length || 0)
const height = computed(() => picture.value.length)
const { hover, dragText, gridLines, labelAt, withHover } = useEditorGrid({ cell, width, height })
// The picture behind the drawing, one per puzzle.
const photo = usePhoto({ storageKey: `logivilia:photo:blocklog:${editId.value || 'draft'}`, cell, width, height })
const tools = computed(() => (photo.hasCells.value ? [...TOOLS, PHOTO_TOOL] : TOOLS))
watch(photo.hasCells, (has) => { if (!has && tool.value === PHOTO_TOOL.id) tool.value = 'pen' })
const colourOf = value => (value > 0 ? fills.value[value - 1] : background.value) || '#000000'
const textOn = colour => textColorFor(colour || '#000000')
const shownPicture = computed(() => selection.preview.value || picture.value)
const hasPicture = computed(() => picture.value.some(row => row.some(Boolean)))
const stats = computed(() => statsOf(information.value || []))


// ---------------------------------------------------------------------------
// Generator in a Web Worker
// ---------------------------------------------------------------------------

const generating = ref(false)
const generateNote = ref('')
const maxAreaInput = ref(DEFAULT_MAX_AREA)
let seed = 1
let worker = null
let requestId = 0
const pending = new Map()

// Plain copies: a reactive proxy cannot be sent to a worker.
const plain = value => JSON.parse(JSON.stringify(value))

function ask (message) {
  return new Promise((resolve, reject) => {
    const id = ++requestId
    pending.set(id, { resolve, reject })
    worker.postMessage({ id, ...plain(message) })
  })
}

const pictureKey = () => JSON.stringify(picture.value)

async function runGenerate (fresh) {
  const maxArea = Math.min(MAX_MAX_AREA, Math.max(MIN_MAX_AREA, Math.round(Number(maxAreaInput.value) || DEFAULT_MAX_AREA)))
  maxAreaInput.value = maxArea
  generating.value = true
  generateNote.value = ''
  if (fresh) seed += 1
  const before = pictureKey()
  try {
    const result = await ask({ kind: 'generate', picture: picture.value, seed, maxArea })
    // The picture changed meanwhile: these numbers belong to the old one.
    if (pictureKey() !== before) return
    commit(picture.value, result)
  } catch {
    generateNote.value = t('blocklogEditor.generateFailed')
  } finally {
    generating.value = false
  }
}

const clearNumbers = () => commit(picture.value, null)

// Rated by solving the numbers, in the worker.
const suggested = ref(null)
watch(information, async (numbers) => {
  suggested.value = null
  if (!numbers) return
  try {
    const level = await ask({ kind: 'rate', information: numbers })
    // The numbers may have changed meanwhile.
    if (information.value === numbers) suggested.value = level
  } catch {
    // No suggestion then; the creator picks the difficulty.
  }
})
let difficultyTouched = false
watch(difficulty, (value) => { if (value !== suggested.value) difficultyTouched = true })
watch(suggested, (value) => { if (value && !difficultyTouched) difficulty.value = value })

const status = computed(() => {
  if (!hasPicture.value) return 'empty'
  if (generating.value) return 'generating'
  return information.value ? 'ready' : 'noNumbers'
})
const statusText = computed(() => t(`blocklogEditor.status.${status.value}`))
const statusClass = computed(() => ({ ok: status.value === 'ready' }))
const statusIcon = computed(() => ({
  empty: 'brush-outline', generating: 'hourglass-outline', noNumbers: 'keypad-outline', ready: 'checkmark-circle'
}[status.value]))

// ---------------------------------------------------------------------------
// Changes and history
// ---------------------------------------------------------------------------

const snapshot = () => JSON.stringify({ picture: picture.value, information: information.value, rects: rects.value })

// numbers: { information, rects } or null. A new picture never keeps numbers.
function commit (nextPicture, numbers) {
  const keep = numbers && JSON.stringify(nextPicture) === pictureKey() ? numbers : null
  const kept = keep && numbersFit(nextPicture, keep.information) ? keep : null
  const next = JSON.stringify({ picture: nextPicture, information: kept?.information || null, rects: kept?.rects || [] })
  if (next === snapshot()) return
  picture.value = nextPicture
  information.value = kept?.information || null
  rects.value = kept?.rects || []
  history.push(next)
  saveDraft()
}

function restore (json) {
  const state = JSON.parse(json)
  selection.clear()
  picture.value = state.picture
  information.value = state.information
  rects.value = state.rects
  syncSizeInput()
  saveDraft()
}
const undo = () => { const previous = history.undo(); if (previous) restore(previous) }
const redo = () => { const next = history.redo(); if (next) restore(next) }

const moveBy = (dx, dy) => commit(shift(picture.value, dx, dy), null)
const flip = axis => commit(axis === 'h' ? flipHorizontal(picture.value) : flipVertical(picture.value), null)
const clearAll = () => commit(blankGrid(width.value, height.value), null)

// ---------------------------------------------------------------------------
// Pointer input: painting the picture
// ---------------------------------------------------------------------------

let beforePicture = null
let start = null
let last = null
let value = 0
let picked = false // this press was the colour picker's

// Cells to paint, with their mirror images.
const mirrored = cells => mirrorCells(cells, width.value, height.value, mirror.value)

const selection = useSelection({
  grid: picture,
  tool,
  enabled: () => !playing.value && !importing.value,
  commit: next => commit(next, null)
})

// A colour for drawing; selected cells take it at once.
function pickColour (value) {
  selected.value = value
  selection.recolour(value)
}

const pointer = useGridPointer({
  cellSize: cell,
  width,
  height,
  enabled: () => !playing.value,
  onStart (pos, event) {
    if (selection.active.value) { selection.start(pos, event); return }
    if (tool.value === 'pick') {
      selected.value = picture.value[pos.y][pos.x]
      tool.value = 'pen'
      picked = true
      return
    }
    beforePicture = picture.value
    start = pos
    last = pos
    if (tool.value === 'photo') {
      picture.value = photo.paintFrom(beforePicture, mirrored([pos]))
      return
    }
    value = event.button === 2 ? 0 : selected.value
    picture.value = tool.value === 'fill'
      ? floodFill(beforePicture, pos.x, pos.y, value)
      : paint(beforePicture, mirrored([pos]), value)
  },
  onMove (pos) {
    hover.value = pos
    if (selection.active.value) { selection.move(pos); return }
    if (picked) return
    if (tool.value === 'free') {
      picture.value = paint(picture.value, mirrored(lineCells(last, pos)), value)
    } else if (tool.value === 'line') {
      picture.value = paint(beforePicture, mirrored(lineCells(start, pos)), value)
    } else if (tool.value === 'pen' || tool.value === 'photo') {
      // A drag fills a row, a column or a rectangle, as when playing.
      const cells = mirrored(rectCells(start, pos))
      picture.value = tool.value === 'photo' ? photo.paintFrom(beforePicture, cells) : paint(beforePicture, cells, value)
      dragText.value = `${Math.abs(pos.x - start.x) + 1} × ${Math.abs(pos.y - start.y) + 1}`
    }
    last = pos
  },
  onEnd () {
    dragText.value = ''
    if (selection.active.value) { selection.end(); return }
    if (picked) { picked = false; return }
    const nextPicture = picture.value
    picture.value = beforePicture
    // Painting the same colour over itself changes nothing and keeps the numbers.
    commit(nextPicture, { information: information.value, rects: rects.value })
  }
})

const gridHandlers = withHover(pointer)

// ---------------------------------------------------------------------------
// Size and colours
// ---------------------------------------------------------------------------

const clampSize = n => Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(Number(n) || MIN_SIZE)))
const syncSizeInput = () => { sizeInput.value = { width: width.value, height: height.value } }

function applySize () {
  const w = clampSize(sizeInput.value.width)
  const h = clampSize(sizeInput.value.height)
  sizeInput.value = { width: w, height: h }
  if (w !== width.value || h !== height.value) {
    commit(resize(picture.value, w, h), null)
    nextTick(fitToScreen)
  }
}

// Colours only change how it looks; the numbers stay.
function setFill (i, colour) { fills.value = fills.value.map((c, j) => (j === i ? colour : c)); saveDraft() }
function setBackground (colour) { background.value = colour; saveDraft() }
function addFill () {
  const defaults = ['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#fdd835', '#6d4c41', '#00acc1']
  fills.value = [...fills.value, defaults.find(c => !fills.value.includes(c)) || '#888888']
  selected.value = fills.value.length
  saveDraft()
}
function removeFill (i) {
  photo.dropColour(i + 1)
  fills.value = fills.value.filter((_, j) => j !== i)
  if (selected.value > fills.value.length) selected.value = fills.value.length
  const next = removeColour(picture.value, i + 1)
  // Removing an unused colour renumbers the others: the blocks still fit.
  const unused = !picture.value.some(row => row.includes(i + 1))
  if (unused && information.value) {
    picture.value = next
    history.push(snapshot())
    saveDraft()
  } else {
    commit(next, null)
  }
}

// ---------------------------------------------------------------------------
// Image import (studio/ImageStudio.vue)
// ---------------------------------------------------------------------------

const importing = ref(false)
const studioOpened = ref(false) // stays mounted after the first visit, with its picture

function openStudio () {
  studioOpened.value = true
  importing.value = true
}

function acceptImport ({ grid: imported, colors, photo: url }) {
  importing.value = false
  selection.clear()
  fills.value = colors.length > 1 ? colors.slice(0, -1) : ['#000000']
  background.value = colors[colors.length - 1]
  selected.value = 1
  commit(imported, null)
  syncSizeInput()
  photo.converted(url, imported)
}
// The picture only goes behind the drawing, to trace it.
function traceImport ({ photo: url, ratio }) {
  importing.value = false
  photo.trace(url, ratio)
}
watch(importing, (on) => { if (!on) nextTick(fitToScreen) })

// ---------------------------------------------------------------------------
// "Schwerer machen": other numbers for the same picture (engine/useHarden.js)
// ---------------------------------------------------------------------------

const harden = useHarden({
  key: () => snapshot(),
  apply (step) {
    commit(picture.value, step.numbers)
  }
})
const runHarden = () => harden.run({ kind: 'harden', type: 'blocklog', picture: picture.value, information: information.value })

// ---------------------------------------------------------------------------
// Test play
// ---------------------------------------------------------------------------

const playing = ref(false)
const playSolved = ref(false)
const PLAY_ID = 'editor-preview'
const playPuzzle = ref(null)
const playCard = ref(null)
let playData = null

// The puzzle as the server would store it (shared/puzzles/blocklog.js).
const puzzleData = () => ({
  width: width.value,
  height: height.value,
  numColor: fills.value.length,
  colors: [...fills.value, background.value],
  information: information.value,
  solution: picture.value
})

// The board sends the coloured grid; here it must equal the picture.
const checkTestAnswer = async answer => blocklog.validate(playData, answer)
// "Tipp" and "Prüfen" worked out here, as the server would.
const testAssist = async (kind, state) => ({ data: blocklog.assist(playData, kind, state) })

function togglePlay () {
  if (playing.value) { playing.value = false; return }
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(`logivilia:blocklog:${PLAY_ID}`)) localStorage.removeItem(key)
    }
  } catch { /* ignore */ }
  playData = plain(puzzleData())
  playPuzzle.value = { id: PLAY_ID, type: 'blocklog', name: name.value, ...blocklog.computeClues(playData) }
  playSolved.value = false
  playing.value = true
  nextTick(() => playCard.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

// Back from the test: the editor shows again, and the board re-fits.
watch(playing, (on) => { if (!on) nextTick(fitToScreen) })

// ---------------------------------------------------------------------------
// Draft and saving
// ---------------------------------------------------------------------------

// On the server for logged-in creators, else in localStorage (engine/useDraft.js).
const draft = useDraft({
  type: 'blocklog',
  storageKey: DRAFT_KEY,
  editId,
  content: () => ({
    name: name.value, fills: fills.value, background: background.value, picture: picture.value,
    information: information.value, rects: rects.value
  }),
  isValid: d => !!d && Array.isArray(d.picture) && d.picture.length > 0 && Array.isArray(d.fills)
})
const draftStatus = draft.status
const saveDraft = draft.save
watch(name, saveDraft)

const saving = ref(false)
const saveError = ref('')
const saveBlocker = computed(() => {
  if (!name.value) return t('editor.needName')
  if (!hasPicture.value) return t('blocklogEditor.status.empty')
  if (!information.value) return t('blocklogEditor.needNumbers')
  return ''
})
const canSave = computed(() => store.isUserLoggedIn && store.user?.emailVerified !== false && !saveBlocker.value && !generating.value)

async function save () {
  saving.value = true
  saveError.value = ''
  const puzzle = { type: 'blocklog', name: name.value, difficulty: difficulty.value, ...puzzleData() }
  try {
    const { data } = editId.value
      ? await PuzzleService.put({ ...puzzle, id: editId.value })
      : await PuzzleService.post({
        ...puzzle, ...draft.publishFields(), date: new Date().toISOString().slice(0, 10), author: store.user?.username
      })
    if (!editId.value) await draft.published()
    photo.remove()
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
  const available = (gridArea.value?.clientWidth || 600) - 8
  zoom.setCellSize(Math.min(Math.max(Math.floor(available / width.value), 14), 36))
}

// "Vom Bild" only exists while there is a converted picture.
function pickTool (id) {
  if (tools.value.some(item => item.id === id)) tool.value = id
}

function onKey (event) {
  if (event.target.closest?.('input:not([type="range"]), textarea, select, [contenteditable]')) return
  // A slider only needs its arrow keys.
  if (event.target.type === 'range' && event.key.startsWith('Arrow')) return
  if (playing.value || importing.value || selection.onKey(event)) return
  const ctrl = event.ctrlKey || event.metaKey
  const key = event.key.toLowerCase()
  if (ctrl && key === 'z') {
    event.preventDefault()
    event.shiftKey ? redo() : undo()
  } else if (ctrl && key === 'y') {
    event.preventDefault()
    redo()
  } else if (!ctrl && /^[0-9]$/.test(key) && Number(key) <= fills.value.length) {
    pickColour(Number(key))
  } else if (!ctrl && TOOL_KEYS[key]) {
    pickTool(TOOL_KEYS[key])
  } else if (!ctrl && key === 'v') {
    photo.toggle()
  }
}

async function load () {
  if (editId.value) {
    try {
      const { data } = await PuzzleService.source(editId.value)
      if (data.type !== 'blocklog') throw new Error('not a blocklog')
      // Published puzzles are locked for their author (only Admins edit them).
      if (data.status === 'published' && !isAdmin.value) { loadError.value = t('editor.locked'); return }
      const w = Number(data.width)
      const h = Number(data.height)
      name.value = data.name || ''
      difficulty.value = Number(data.difficulty) || 2
      difficultyTouched = true
      fills.value = data.colors.slice(0, -1)
      background.value = data.colors[data.colors.length - 1]
      picture.value = data.solution.slice(0, h).map(row => row.slice(0, w).map(Number))
      const numbers = data.information.slice(0, h).map(row => row.slice(0, w).map(Number))
      // The blocks are not stored; the solver finds them again.
      const layout = await ask({ kind: 'layout', picture: picture.value, information: numbers })
      if (layout) {
        information.value = numbers
        rects.value = layout
      } else {
        generateNote.value = t('blocklogEditor.layoutNotFound')
      }
    } catch (err) {
      loadError.value = err.response ? apiErrorMessage(err) : t('editor.cannotEdit')
      return
    }
  } else {
    const saved = await draft.load()
    if (saved) {
      name.value = saved.name || ''
      fills.value = saved.fills.length ? saved.fills : ['#000000']
      background.value = saved.background || '#ffffff'
      picture.value = saved.picture
      if (saved.information && Array.isArray(saved.rects) && numbersFit(saved.picture, saved.information)) {
        information.value = saved.information
        rects.value = saved.rects
      }
    }
    draft.ready()
  }
  photo.restore()
  syncSizeInput()
  history.reset(snapshot())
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
  load()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  worker?.terminate()
})
</script>

<style lang="scss" scoped>
@import '../engine/editor.scss';

.picture {
  pointer-events: none;

  &.pale { opacity: 0.4; }
}

.block {
  fill: none;
  stroke: #1f2937;
  stroke-width: 2;
  pointer-events: none;
}

.number {
  pointer-events: none;

  circle { stroke: #111827; stroke-width: 1.5; }

  text {
    font-weight: 700;
    text-anchor: middle;
    dominant-baseline: middle;
  }
}

.button-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
}

.stats { margin-top: 6px; }
</style>
