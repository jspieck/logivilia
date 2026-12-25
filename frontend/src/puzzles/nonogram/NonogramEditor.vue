<template>
  <div class="editor-page">
    <h1 v-if="loadError || playing" class="page-title">{{ editId ? $t('editor.titleEdit') : $t('editor.titleCreate') }}</h1>
    <EditorHead v-else-if="!importing" :title="editId ? $t('editor.titleEdit') : $t('editor.titleCreate')" :editing="!!editId" :can-save="canSave" :saving="saving"
                :blocker="saveBlocker" :error="saveError" :draft-status="draftStatus" @import="openStudio" @test="togglePlay" @save="save" />
    <div v-if="loadError" class="notification is-danger">{{ loadError }}</div>

    <!-- Hidden (not destroyed) while test-playing or importing: the drawing stays as it is. -->
    <div v-else v-show="!playing && !importing" class="editor-layout">
      <!-- Drawing -->
      <section class="card canvas-card">
        <div class="toolbar">
          <div class="tool-group" role="radiogroup" :aria-label="$t('editor.tool')">
            <button v-for="t in tools" :key="t.id" class="tool" :class="{ active: tool === t.id }"
                    :title="$t(t.title)" role="radio" :aria-checked="tool === t.id" @click="tool = t.id">
              <ion-icon :name="t.icon"></ion-icon><span>{{ $t(t.label) }}</span>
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
            <button class="tool" :title="$t('editor.shiftLeft')" @click="transform(g => shift(g, -1, 0))"><ion-icon name="arrow-back-outline"></ion-icon></button>
            <button class="tool" :title="$t('editor.shiftUp')" @click="transform(g => shift(g, 0, -1))"><ion-icon name="arrow-up-outline"></ion-icon></button>
            <button class="tool" :title="$t('editor.shiftDown')" @click="transform(g => shift(g, 0, 1))"><ion-icon name="arrow-down-outline"></ion-icon></button>
            <button class="tool" :title="$t('editor.shiftRight')" @click="transform(g => shift(g, 1, 0))"><ion-icon name="arrow-forward-outline"></ion-icon></button>
            <button class="tool" :title="$t('editor.flipH')" @click="transform(flipHorizontal)"><ion-icon name="swap-horizontal-outline"></ion-icon></button>
            <button class="tool" :title="$t('editor.flipV')" @click="transform(flipVertical)"><ion-icon name="swap-vertical-outline"></ion-icon></button>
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

          <span class="grid-size" :title="$t('nonogram.gridSize')">
            <ion-icon name="grid-outline"></ion-icon>{{ $t('nonogram.sizeValue', { width, height }) }}
          </span>

          <PhotoBar :photo="photo" />
        </div>

        <SelectionBar :selection="selection" :tool="tool" />

        <div ref="gridArea" class="grid-area">
          <svg class="editor-svg" :width="left + width * cell + 2" :height="top + height * cell + 2"
               :style="{ '--cell': `${cell}px` }">
            <rect :width="left" :height="top" fill="transparent" />
            <rect :y="top" :width="left" :height="height * cell" class="clue-bg" />
            <rect :x="left" :width="width * cell" :height="top" class="clue-bg" />
            <template v-for="(clues, y) in shownClues.rowClues" :key="`r${y}`">
              <g v-for="(block, i) in clues" :key="i" class="clue"
                 :transform="`translate(${left - (clues.length - i) * cell}, ${top + y * cell})`">
                <rect v-if="fills.length > 1" :width="cell - 2" :height="cell - 2" x="1" y="1" rx="3" :fill="fills[block[0] - 1]" />
                <text :x="cell / 2" :y="cell / 2 + 1" :style="fills.length > 1 ? { fill: textOn(fills[block[0] - 1]) } : null">{{ block[1] }}</text>
              </g>
            </template>
            <template v-for="(clues, x) in shownClues.columnClues" :key="`c${x}`">
              <g v-for="(block, i) in clues" :key="i" class="clue"
                 :transform="`translate(${left + x * cell}, ${top - (clues.length - i) * cell})`">
                <rect v-if="fills.length > 1" :width="cell - 2" :height="cell - 2" x="1" y="1" rx="3" :fill="fills[block[0] - 1]" />
                <text :x="cell / 2" :y="cell / 2 + 1" :style="fills.length > 1 ? { fill: textOn(fills[block[0] - 1]) } : null">{{ block[1] }}</text>
              </g>
            </template>

            <svg :x="left" :y="top" :width="width * cell + 2" :height="height * cell + 2" class="main-grid"
                 v-on="gridHandlers">
              <rect :width="width * cell" :height="height * cell" :fill="background" />
              <template v-for="(row, y) in shown" :key="`gr${y}`">
                <template v-for="(value, x) in row" :key="`gc${x}`">
                  <rect v-if="value > 0" :x="x * cell" :y="y * cell" :width="cell" :height="cell" :fill="fills[value - 1]" />
                </template>
              </template>

              <!-- Ambiguous cells and the suggestion under the mouse -->
              <g v-if="showAmbiguous">
                <rect v-for="c in analysis.cells" :key="`a${c.x}-${c.y}`" :x="c.x * cell + 1.5" :y="c.y * cell + 1.5"
                      :width="cell - 3" :height="cell - 3" class="ambiguous" />
              </g>
              <rect v-if="previewFix" :x="previewFix.x * cell" :y="previewFix.y * cell" :width="cell" :height="cell"
                    class="fix-preview" />

              <image v-if="photo.image.value" v-bind="photo.image.value" class="photo" />
              <path :d="gridLines.thin" class="grid-thin" />
              <path :d="gridLines.thick" class="grid-thick" />
              <path v-if="mosaic.size.value" :d="mosaic.borders.value" class="tile-border" />
              <rect v-for="f in mosaic.failedFrames(analysis)" :key="`tf${f.key}`" class="tile-failed"
                    :x="f.x" :y="f.y" :width="f.width" :height="f.height" />
              <g v-if="selection.count.value" class="selection">
                <path :d="selection.outline(cell)" />
                <path :d="selection.outline(cell)" class="dashes" />
              </g>
              <g v-if="hover" class="hover-label" :transform="labelAt(hover)">
                <rect x="-30" y="-11" width="60" height="22" rx="11" />
                <text>{{ dragText || `${hover.x + 1}, ${hover.y + 1}` }}</text>
              </g>
            </svg>
          </svg>
        </div>
        <p class="help">
          {{ $t('editor.help') }}
        </p>
      </section>

      <!-- Side panel -->
      <aside class="side">
        <section class="card status-card" :class="statusClass">
          <h2>{{ $t('editor.check') }}</h2>
          <p class="status-line">
            <ion-icon :name="statusIcon"></ion-icon>
            <span>{{ statusText }}</span>
          </p>
          <p v-if="mosaic.size.value && analysis.tiles" class="muted">
            {{ $t('mosaic.editor.tileStatus', mosaic.tileCounts(analysis)) }}
            <template v-if="mosaic.failedList(analysis)">{{ $t('mosaic.editor.problemTiles', { list: mosaic.failedList(analysis) }) }}</template>
          </p>
          <template v-if="analysis.status === 'ambiguous'">
            <label class="checkbox-line">
              <input v-model="showOther" type="checkbox"> {{ $t('editor.showOther') }}
            </label>
            <div class="button-row">
              <button class="button is-small is-primary" :disabled="!!harden.busy.value" :title="$t('editor.makeUniqueTitle')" @click="runUnique">
                {{ harden.busy.value === 'unique' ? $t('editor.makingUnique') : $t('editor.makeUnique') }}
              </button>
              <button class="button is-small" :disabled="fixState === 'searching'" @click="findFixes">
                {{ fixState === 'searching' ? $t('editor.searchingFixes') : $t('editor.suggestFixes') }}
              </button>
            </div>
            <p v-if="harden.outcome.value && !harden.outcome.value.ok" class="muted">{{ $t('editor.makeUniqueFailed') }}</p>
            <p v-if="fixState === 'none'" class="muted">{{ $t('editor.noFix') }}</p>
            <ul v-if="fixes.length" class="fix-list">
              <li v-for="fix in fixes" :key="`${fix.x}-${fix.y}-${fix.value}`"
                  @mouseenter="previewFix = fix" @mouseleave="previewFix = null">
                <span class="fix-swatch" :style="{ backgroundColor: fix.value ? fills[fix.value - 1] : background }"></span>
                <span class="fix-text">
                  {{ $t('editor.fixCell', { row: fix.y + 1, column: fix.x + 1 }) }}: {{ fix.value ? $t('editor.colourN', { n: fix.value }) : $t('editor.empty') }}
                  <span class="muted">· {{ fix.technique === 'line' ? $t('difficulty.easy') : $t('difficulty.hard') }}</span>
                </span>
                <button class="tool small apply" :title="$t('editor.apply')" @click="applyFix(fix)">{{ $t('editor.apply') }}</button>
              </li>
            </ul>
          </template>
        </section>

        <DifficultyScore type="nonogram" :score="analysis.status === 'unique' && Number.isFinite(analysis.score) ? analysis.score : null"
                         :checking="analysis.status === 'checking'" :edit-id="editId" />

        <HardenCard type="nonogram" :harden="harden" :ready="analysis.status === 'unique'" v-model:before="showBefore" @run="runHarden" />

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

        <MosaicSettings :mosaic="mosaic" type="nonogram" :colors="[...fills, background]" :backgrounds="tileBackgrounds" :grid="grid"
                        @change="onMosaicChange" />
      </aside>
    </div>

    <ImageStudio v-if="studioOpened" v-show="importing" type="nonogram" :visible="importing" @accept="acceptImport" @trace="traceImport" @close="importing = false" />

    <section v-if="playing" ref="playCard" class="card play-card">
      <div class="play-head">
        <h2>{{ $t('editor.testTitle') }}</h2>
        <button class="button" @click="togglePlay">
          <ion-icon name="arrow-back-outline"></ion-icon><span>{{ $t('editor.backToEditor') }}</span>
        </button>
      </div>
      <p class="muted">{{ playPuzzle?.tiles ? $t('mosaic.editor.testText') : $t('editor.testText') }}</p>
      <component :is="playPuzzle?.tiles ? MosaicBoard : NonogramBoard" :puzzle="playPuzzle" :submit="noSubmit" @solved="playSolved = true" />
      <p v-if="playSolved" class="success-text">{{ $t('editor.testSolved') }}</p>
    </section>
  </div>
</template>

<script setup>
// Nonogram editor: draw (or import) a picture, see its clues live, and let
// the solver (in a Web Worker) check that it has exactly one solution. For an
// ambiguous drawing it marks the cells that could differ and suggests
// one-cell fixes. New puzzles are drafted via engine/useDraft.js.

import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useMainStore } from '@/store/store'
import { apiErrorMessage } from '@/i18n'
import PuzzleService from '@/services/PuzzleService'
import {
  MIN_SIZE, MAX_SIZE, blankGrid, cluesOf, lineCells, rectCells, paint, floodFill, resize, shift,
  flipHorizontal, flipVertical, removeColour
} from '@shared/puzzles/nonogramEditor.js'
import NonogramBoard from './NonogramBoard.vue'
import MosaicBoard from '../mosaic/MosaicBoard.vue'
import MosaicSettings from '../mosaic/MosaicSettings.vue'
import { useMosaicSettings } from '../mosaic/useMosaicSettings'
import DifficultyScore from '../score/DifficultyScore.vue'
import nonogramPlugin from '@shared/puzzles/nonogram.js'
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
import { clueSlots } from '../engine/clueSpace'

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
const DRAFT_KEY = 'logivilia:nonogram-draft'

const route = useRoute()
const router = useRouter()
const store = useMainStore()
const { t } = useI18n()
const editId = computed(() => (route.params.id ? Number(route.params.id) : null))
// Admins publish directly; everyone else submits for review.
const isAdmin = computed(() => store.user?.role === 'Admin')

const zoom = useZoom({ base: 25, min: 10, step: 3 })
const cell = zoom.cellSize
const history = useHistory()

const name = ref('')
const difficulty = ref(2)
const fills = ref(['#000000'])
const background = ref('#ffffff')
const grid = ref(blankGrid(15, 15))
const sizeInput = ref({ width: 15, height: 15 })
const tool = ref('pen')
const selected = ref(1)
// Drawing also paints the mirror image: '', 'v' (left and right), 'h' (top and bottom) or 'vh'.
const mirror = ref('')
const loadError = ref('')

const width = computed(() => grid.value[0]?.length || 0)
const height = computed(() => grid.value.length)
const { hover, dragText, gridLines, labelAt, withHover } = useEditorGrid({ cell, width, height })
// The picture behind the drawing, one per puzzle.
const photo = usePhoto({ storageKey: `logivilia:photo:nonogram:${editId.value || 'draft'}`, cell, width, height })
const tools = computed(() => (photo.hasCells.value ? [...TOOLS, PHOTO_TOOL] : TOOLS))
watch(photo.hasCells, (has) => { if (!has && tool.value === PHOTO_TOOL.id) tool.value = 'pen' })
const textOn = colour => textColorFor(colour || '#000000')

// Mosaic: the picture is cut into tiles, each a puzzle of its own
// (shared/puzzles/tiles.js). The canvas then shows tile borders instead of
// clues, and every tile is checked on its own.
const mosaic = useMosaicSettings({ width, height, cell })
const tilesForWorker = () => (mosaic.size.value ? { ...mosaic.size.value } : undefined)
// Each tile's background value (data.tileBackgrounds), or null.
const tileBackgrounds = computed(() => mosaic.backgroundsFor(grid.value, fills.value.length))
const backgroundsForWorker = () => (tileBackgrounds.value ? [...tileBackgrounds.value] : null)
function onMosaicChange () {
  saveDraft()
  scheduleAnalysis()
  nextTick(fitToScreen)
}

// ---------------------------------------------------------------------------
// Analysis in a Web Worker
// ---------------------------------------------------------------------------

const analysis = ref({ status: 'checking' })
const showOther = ref(false)
const fixes = ref([])
const fixState = ref('idle')
const previewFix = ref(null)
let worker = null
let requestId = 0
let analyzeTimer = null
const pending = new Map()

function ask (message) {
  return new Promise((resolve, reject) => {
    const id = ++requestId
    pending.set(id, { resolve, reject })
    worker.postMessage({ id, ...message })
  })
}

const analysisKey = () => JSON.stringify([grid.value, mosaic.size.value, tileBackgrounds.value])

function scheduleAnalysis () {
  fixes.value = []
  fixState.value = 'idle'
  previewFix.value = null
  analysis.value = { status: 'checking' }
  clearTimeout(analyzeTimer)
  analyzeTimer = setTimeout(async () => {
    const snapshot = analysisKey()
    try {
      const result = await ask({
        kind: 'analyze', grid: grid.value.map(r => [...r]), colourCount: fills.value.length, tiles: tilesForWorker(),
        backgrounds: backgroundsForWorker()
      })
      // Ignore answers for a drawing (or tiling) that has changed since.
      if (analysisKey() === snapshot) {
        analysis.value = result
        if (result.status === 'unique' && !difficultyTouched) difficulty.value = result.difficulty
      }
    } catch {
      analysis.value = { status: 'too-complex' }
    }
  }, 350)
}

async function findFixes () {
  fixState.value = 'searching'
  const snapshot = analysisKey()
  try {
    const result = await ask({
      kind: 'fixes',
      grid: grid.value.map(r => [...r]),
      colourCount: fills.value.length,
      // Plain copies: a reactive proxy cannot be sent to a worker.
      cells: analysis.value.cells.map(({ x, y }) => ({ x, y })),
      tiles: tilesForWorker(),
      backgrounds: backgroundsForWorker()
    })
    if (analysisKey() !== snapshot) return
    fixes.value = result
    fixState.value = result.length ? 'done' : 'none'
  } catch {
    fixState.value = 'none'
  }
}

function applyFix (fix) {
  commit(paint(grid.value, [fix], fix.value))
}

const suggested = computed(() => (analysis.value.status === 'unique' ? analysis.value.difficulty : null))
let difficultyTouched = false
watch(difficulty, (value) => { if (value !== suggested.value) difficultyTouched = true })

const showAmbiguous = computed(() => analysis.value.status === 'ambiguous' && !showOther.value && !selection.preview.value && !harden.live.value)
// Nonogram before "Schwerer machen", to compare.
const showBefore = ref(false)
const shown = computed(() => {
  if (selection.preview.value) return selection.preview.value
  if (harden.live.value) return harden.live.value.grid
  if (showBefore.value && harden.outcome.value?.before) return harden.outcome.value.before
  return analysis.value.status === 'ambiguous' && showOther.value ? analysis.value.other : grid.value
})

const statusText = computed(() => {
  const a = analysis.value
  switch (a.status) {
    case 'checking': return t('editor.status.checking')
    case 'empty': return t('editor.status.empty')
    case 'unique': return a.technique === 'line'
      ? t('editor.status.uniqueLine')
      : t('editor.status.uniqueHard')
    case 'ambiguous': return t('editor.status.ambiguous', { n: a.cells.length })
    default: return t('editor.status.tooComplex')
  }
})
const statusClass = computed(() => ({
  ok: analysis.value.status === 'unique',
  bad: analysis.value.status === 'ambiguous' || analysis.value.status === 'too-complex'
}))
const statusIcon = computed(() => ({
  checking: 'hourglass-outline', empty: 'brush-outline', unique: 'checkmark-circle', ambiguous: 'alert-circle'
}[analysis.value.status] || 'alert-circle'))

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

const clueSet = computed(() => cluesOf(grid.value))
// A mosaic's clues belong to its tiles; the canvas shows none.
const shownClues = computed(() => (mosaic.size.value ? { rowClues: [], columnClues: [] } : clueSet.value))
// Clue space beside and above the grid: reserved and grow-only, so the
// drawing stays put while numbers come and go (engine/clueSpace.js).
const rowSlots = ref(0)
const columnSlots = ref(0)
watch([clueSet, width, height], ([clues, w, h], previous) => {
  const resized = !previous || previous[1] !== w || previous[2] !== h
  rowSlots.value = clueSlots(rowSlots.value, w, Math.max(0, ...clues.rowClues.map(c => c.length)), resized)
  columnSlots.value = clueSlots(columnSlots.value, h, Math.max(0, ...clues.columnClues.map(c => c.length)), resized)
}, { immediate: true })
const left = computed(() => (mosaic.size.value ? 0 : rowSlots.value * cell.value) + 4)
const top = computed(() => (mosaic.size.value ? 0 : columnSlots.value * cell.value) + 4)

function commit (next, { force = false } = {}) {
  if (!force && JSON.stringify(next) === JSON.stringify(grid.value)) return
  grid.value = next
  history.push(next)
  saveDraft()
  scheduleAnalysis()
}

const transform = fn => commit(fn(grid.value))
const clearAll = () => commit(blankGrid(width.value, height.value))

const undo = () => {
  const previous = history.undo()
  if (previous) { selection.clear(); grid.value = previous; syncSizeInput(); saveDraft(); scheduleAnalysis() }
}
const redo = () => {
  const next = history.redo()
  if (next) { selection.clear(); grid.value = next; syncSizeInput(); saveDraft(); scheduleAnalysis() }
}

let before = null
let start = null
let last = null
let value = 0
let picked = false // this press was the colour picker's

// Cells to paint, with their mirror images.
const mirrored = cells => mirrorCells(cells, width.value, height.value, mirror.value)

const selection = useSelection({
  grid: grid,
  tool,
  enabled: () => !playing.value && !importing.value,
  commit: next => commit(next)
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
      selected.value = grid.value[pos.y][pos.x]
      tool.value = 'pen'
      picked = true
      return
    }
    before = grid.value
    start = pos
    last = pos
    value = event.button === 2 ? 0 : selected.value
    if (tool.value === 'fill') {
      grid.value = floodFill(before, pos.x, pos.y, value)
    } else if (tool.value === 'photo') {
      grid.value = photo.paintFrom(before, mirrored([pos]))
    } else {
      grid.value = paint(before, mirrored([pos]), value)
    }
  },
  onMove (pos) {
    hover.value = pos
    if (selection.active.value) { selection.move(pos); return }
    if (picked) return
    if (tool.value === 'free') {
      grid.value = paint(grid.value, mirrored(lineCells(last, pos)), value)
    } else if (tool.value === 'line') {
      grid.value = paint(before, mirrored(lineCells(start, pos)), value)
    } else if (tool.value === 'pen' || tool.value === 'photo') {
      // A drag fills a row, a column or a rectangle, as when playing.
      const cells = mirrored(rectCells(start, pos))
      grid.value = tool.value === 'photo' ? photo.paintFrom(before, cells) : paint(before, cells, value)
      dragText.value = `${Math.abs(pos.x - start.x) + 1} × ${Math.abs(pos.y - start.y) + 1}`
    }
    last = pos
  },
  onEnd () {
    dragText.value = ''
    if (selection.active.value) { selection.end(); return }
    if (picked) { picked = false; return }
    const next = grid.value
    grid.value = before
    if (JSON.stringify(next) !== JSON.stringify(before)) commit(next)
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
    commit(resize(grid.value, w, h))
    nextTick(fitToScreen)
  }
}

function setFill (i, colour) { fills.value = fills.value.map((c, j) => (j === i ? colour : c)); saveDraft() }
function setBackground (colour) { background.value = colour; saveDraft() }
function addFill () {
  const defaults = ['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#fdd835', '#6d4c41', '#00acc1']
  fills.value = [...fills.value, defaults.find(c => !fills.value.includes(c)) || '#888888']
  selected.value = fills.value.length
  saveDraft()
  scheduleAnalysis()
}
function removeFill (i) {
  photo.dropColour(i + 1)
  fills.value = fills.value.filter((_, j) => j !== i)
  if (selected.value > fills.value.length) selected.value = fills.value.length
  commit(removeColour(grid.value, i + 1), { force: true })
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
  commit(imported, { force: true })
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
// "Eindeutig machen" and "Schwerer machen" (engine/useHarden.js)
// ---------------------------------------------------------------------------

const harden = useHarden({
  key: () => analysisKey(),
  apply (step) {
    showBefore.value = false
    commit(step.grid)
  }
})
const hardenInput = () => ({ type: 'nonogram', grid: grid.value, tiles: tilesForWorker(), backgrounds: backgroundsForWorker() })
const runUnique = () => harden.run({ kind: 'unique', ...hardenInput() })
const runHarden = options => harden.run({ kind: 'harden', ...hardenInput(), ...options })

// ---------------------------------------------------------------------------
// Test play
// ---------------------------------------------------------------------------

const playing = ref(false)
const playSolved = ref(false)
const PLAY_ID = 'editor-preview'
const playPuzzle = ref(null)
const playCard = ref(null)
const noSubmit = async () => true

function togglePlay () {
  if (playing.value) { playing.value = false; return }
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(`logivilia:nonogram:${PLAY_ID}`)) localStorage.removeItem(key)
    }
  } catch { /* ignore */ }
  const colors = [...fills.value, background.value]
  playPuzzle.value = mosaic.size.value
    ? {
        id: PLAY_ID,
        type: 'nonogram',
        name: name.value,
        ...nonogramPlugin.computeClues({
          width: width.value, height: height.value, numColor: fills.value.length, colors, solution: grid.value, tiles: { ...mosaic.size.value },
          ...(tileBackgrounds.value ? { tileBackgrounds: [...tileBackgrounds.value] } : {})
        })
      }
    : { id: PLAY_ID, name: name.value, width: width.value, height: height.value, colors, ...cluesOf(grid.value) }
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
  type: 'nonogram',
  storageKey: DRAFT_KEY,
  editId,
  content: () => ({
    name: name.value, fills: fills.value, background: background.value, grid: grid.value, tiles: mosaic.size.value, tileBackgrounds: tileBackgrounds.value
  }),
  isValid: d => !!d && Array.isArray(d.grid) && d.grid.length > 0 && Array.isArray(d.fills)
})
const draftStatus = draft.status
const saveDraft = draft.save
watch(name, saveDraft)

const saving = ref(false)
const saveError = ref('')
const saveBlocker = computed(() => {
  if (!name.value) return t('editor.needName')
  if (mosaic.problem.value) return mosaic.problem.value === 'tooMany' ? t('mosaic.editor.tooMany', { max: mosaic.MAX_TILES }) : t('mosaic.editor.tooFew')
  if (analysis.value.status !== 'unique') return t('editor.needUnique')
  return ''
})
const canSave = computed(() => store.isUserLoggedIn && store.user?.emailVerified !== false && !saveBlocker.value)

async function save () {
  saving.value = true
  saveError.value = ''
  const puzzle = {
    type: 'nonogram',
    name: name.value,
    difficulty: difficulty.value,
    width: width.value,
    height: height.value,
    numColor: fills.value.length,
    colors: [...fills.value, background.value],
    solution: grid.value,
    tiles: mosaic.size.value ? { ...mosaic.size.value } : null,
    tileBackgrounds: tileBackgrounds.value ? [...tileBackgrounds.value] : null
  }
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
  const columns = width.value + (mosaic.size.value ? 0 : Math.max(2, rowSlots.value))
  zoom.setCellSize(Math.min(Math.max(Math.floor(available / columns), 12), 30))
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
  if (ctrl && key === 'z') { event.preventDefault(); event.shiftKey ? redo() : undo() } else if (ctrl && key === 'y') { event.preventDefault(); redo() } else if (!ctrl && /^[0-9]$/.test(key) && Number(key) <= fills.value.length) pickColour(Number(key))
  else if (!ctrl && TOOL_KEYS[key]) pickTool(TOOL_KEYS[key])
  else if (!ctrl && key === 'v') photo.toggle()
}

async function load () {
  if (editId.value) {
    try {
      const { data } = await PuzzleService.source(editId.value)
      if (data.type !== 'nonogram') throw new Error('not a nonogram')
      // Published puzzles are locked for their author (only Admins edit them).
      if (data.status === 'published' && !isAdmin.value) { loadError.value = t('editor.locked'); return }
      name.value = data.name || ''
      difficulty.value = Number(data.difficulty) || 2
      difficultyTouched = true
      fills.value = data.colors.slice(0, -1)
      background.value = data.colors[data.colors.length - 1]
      grid.value = data.solution.slice(0, Number(data.height)).map(row => row.slice(0, Number(data.width)).map(Number))
      mosaic.restore(data.tiles, data.tileBackgrounds, grid.value)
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
      grid.value = saved.grid
      mosaic.restore(saved.tiles, saved.tileBackgrounds, saved.grid)
    }
    draft.ready()
  }
  photo.restore()
  syncSizeInput()
  history.reset(grid.value)
  scheduleAnalysis()
  await nextTick()
  fitToScreen()
}

onMounted(() => {
  worker = new Worker(new URL('./solverWorker.js', import.meta.url), { type: 'module' })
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
  clearTimeout(analyzeTimer)
  worker?.terminate()
})
</script>

<style lang="scss" scoped>
@import '../engine/editor.scss';

.clue-bg { fill: #f6f7f9; }

.grid-size {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  color: var(--lv-muted, #4b5563);

  ion-icon { font-size: 17px; }
}

.clue text {
  font-size: calc(var(--cell) * 0.56);
  font-weight: 600;
  fill: #111827;
  text-anchor: middle;
  dominant-baseline: middle;
}

.tile-border {
  stroke: var(--accent, #2563eb);
  stroke-width: 3;
  fill: none;
  pointer-events: none;
}

.tile-failed {
  fill: none;
  stroke: #dc2626;
  stroke-width: 3;
  stroke-dasharray: 6 4;
  pointer-events: none;
}

.fix-preview {
  fill: rgba(245, 158, 11, 0.35);
  stroke: #f59e0b;
  stroke-width: 3;
  pointer-events: none;
}

.fix-list {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;

  li {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    padding: 3px 6px;
    border-radius: 6px;

    &:hover { background: #fff7e6; }
  }

  .fix-text { flex: 1; }
  .apply { background: #e8f0fe; color: var(--lv-accent-text, #1e40af); font-weight: 600; }
}

.fix-swatch {
  width: 14px;
  height: 14px;
  border-radius: 3px;
  border: 1px solid rgba(0, 0, 0, 0.3);
}
</style>
