<template>
  <div class="editor-page">
    <h1 v-if="loadError || playing" class="page-title">{{ editId ? $t('linelogEditor.titleEdit') : $t('linelogEditor.titleCreate') }}</h1>
    <EditorHead v-else-if="!importing" :title="editId ? $t('linelogEditor.titleEdit') : $t('linelogEditor.titleCreate')" :editing="!!editId" :can-test="hasPicture" :can-save="canSave" :saving="saving"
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

          <div class="tool-group">
            <button class="tool" :class="{ active: pictureOnly }" :aria-pressed="pictureOnly" :title="$t('linelogEditor.pictureOnlyTitle')"
                    @click="pictureOnly = !pictureOnly">
              <ion-icon name="eye-outline"></ion-icon><span>{{ $t('linelogEditor.pictureOnly') }}</span>
            </button>
          </div>

          <!-- Also there with the path tool, or the grid would move when the tool changes -->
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

          <label class="tool-group mirror" :class="{ old: tool === 'path' }" :title="$t('editor.mirror.title')">
            <ion-icon name="git-compare-outline"></ion-icon>
            <select v-model="mirror" :disabled="tool === 'path'" :aria-label="$t('editor.mirror.title')">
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
            <rect :width="width * cell" :height="height * cell" :fill="pictureOnly ? background : '#ffffff'" />

            <!-- The picture, pale, so paths and numbers stand out -->
            <g class="picture" :class="{ pale: !pictureOnly }">
              <template v-for="(row, y) in shownPicture" :key="`r${y}`">
                <template v-for="(value, x) in row" :key="`c${x}`">
                  <rect v-if="value > 0" :x="x * cell" :y="y * cell" :width="cell" :height="cell" :fill="fills[value - 1]" />
                </template>
              </template>
            </g>

            <image v-if="photo.image.value" v-bind="photo.image.value" class="photo" />
            <path :d="gridLines.thin" class="grid-thin" />
            <path :d="gridLines.thick" class="grid-thick" />
            <path v-if="mosaic.size.value" :d="mosaic.borders.value" class="tile-border" />
            <rect v-for="f in mosaic.failedFrames(analysis)" :key="`tf${f.key}`" class="tile-failed"
                  :x="f.x" :y="f.y" :width="f.width" :height="f.height" />

            <!-- Where another solution colours differently -->
            <g v-if="showAmbiguous">
              <rect v-for="c in analysis.cells" :key="`a${c.x}-${c.y}`" :x="c.x * cell + 1.5" :y="c.y * cell + 1.5"
                    :width="cell - 3" :height="cell - 3" class="ambiguous" />
            </g>

            <!-- Paths -->
            <g v-for="(path, k) in pictureOnly ? [] : displayPaths" :key="`p${k}`" class="path" :class="{ conflict: showAmbiguous && conflictSet.has(k) }">
              <path :d="pathD(path)" class="path-outline" :stroke-width="strokeWidth + 2" />
              <path :d="pathD(path)" :stroke="fills[colourAt(path[0]) - 1]" :stroke-width="strokeWidth" />
            </g>

            <!-- Numbers -->
            <template v-for="(row, y) in pictureOnly ? [] : shownNumbers" :key="`nr${y}`">
              <template v-for="(n, x) in row" :key="`nc${x}`">
                <g v-if="n > 0" class="number" :transform="`translate(${x * cell}, ${y * cell})`">
                  <circle :cx="cell / 2" :cy="cell / 2" :r="cell * 0.4" :fill="fills[shownPicture[y][x] - 1]" />
                  <text :x="cell / 2" :y="cell / 2 + 1" :fill="textOn(fills[shownPicture[y][x] - 1])"
                        :style="{ fontSize: `${n > 9 ? cell * 0.42 : cell * 0.52}px` }">{{ n }}</text>
                </g>
              </template>
            </template>

            <g v-if="selection.count.value" class="selection">
              <path :d="selection.outline(cell)" />
              <path :d="selection.outline(cell)" class="dashes" />
            </g>
            <g v-if="drawing" class="hover-label" :transform="labelAt({ x: drawing[drawing.length - 1][0], y: drawing[drawing.length - 1][1] })">
              <rect x="-20" y="-11" width="40" height="22" rx="11" />
              <text>{{ drawing.length }}</text>
            </g>
            <g v-else-if="hover" class="hover-label" :transform="labelAt(hover)">
              <rect x="-30" y="-11" width="60" height="22" rx="11" />
              <text>{{ dragText || `${hover.x + 1}, ${hover.y + 1}` }}</text>
            </g>
          </svg>
        </div>
        <p class="help">{{ tool === 'path' ? $t('linelogEditor.helpPath') : $t('linelogEditor.helpPaint') }}</p>
      </section>

      <!-- Side panel -->
      <aside class="side">
        <section class="card status-card" :class="statusClass">
          <h2>{{ $t('editor.check') }}</h2>
          <!-- Always the same height: what does not apply right now is greyed out, not gone. -->
          <p class="status-line">
            <ion-icon :name="statusIcon"></ion-icon>
            <span>{{ statusText }}</span>
          </p>
          <p v-if="mosaic.size.value" class="muted tile-status" :class="{ old: !analysis.tiles }">
            <template v-if="lastResult.tiles">
              {{ $t('mosaic.editor.tileStatus', mosaic.tileCounts(lastResult)) }}
              <template v-if="mosaic.failedList(lastResult)">{{ $t('mosaic.editor.problemTiles', { list: mosaic.failedList(lastResult) }) }}</template>
            </template>
          </p>
          <label class="checkbox-line" :class="{ old: analysis.status !== 'ambiguous' }">
            <input v-model="showOther" type="checkbox" :disabled="analysis.status !== 'ambiguous'"> {{ $t('editor.showOther') }}
          </label>
          <button class="button is-small" :disabled="!conflictSet.size" @click="dissolveConflicts">
            {{ conflictSet.size ? $t('linelogEditor.dissolve', { n: conflictSet.size }, conflictSet.size) : $t('linelogEditor.dissolveNone') }}
          </button>
          <div class="check-row">
            <label class="checkbox-line"><input v-model="autoCheck" type="checkbox"> {{ $t('linelogEditor.autoCheck') }}</label>
            <button class="button is-small" :disabled="analysis.status !== 'stale'" @click="checkNow()">{{ $t('linelogEditor.checkNow') }}</button>
          </div>
          <p class="muted stats">{{ $t('linelogEditor.stats', { paths: paths.length, ones: onesCount, max: maxNumber }) }}</p>
        </section>

        <section class="card">
          <h2>{{ $t('linelogEditor.generateTitle') }}</h2>
          <p class="muted">{{ $t('linelogEditor.generateText') }}</p>
          <label class="field-label">{{ $t('linelogEditor.maxNumber') }}
            <input v-model.number="maxNumberInput" class="input" type="number" min="2" max="40">
          </label>
          <div class="button-row">
            <button class="button is-small is-primary" :disabled="generating || !hasPicture" @click="runGenerate(false)">
              {{ generating ? $t('linelogEditor.generating') : $t('linelogEditor.generate') }}
            </button>
            <button class="button is-small" :disabled="generating || !hasPicture" :title="$t('linelogEditor.regenerateTitle')"
                    @click="runGenerate(true)">{{ $t('linelogEditor.regenerate') }}</button>
            <button class="button is-small" :disabled="generating || !paths.length" @click="clearPaths">
              {{ $t('linelogEditor.clearPaths') }}
            </button>
          </div>
          <p v-if="generateNote" class="muted">{{ generateNote }}</p>
        </section>

        <DifficultyScore type="linelog" :score="analysis.status === 'unique' && Number.isFinite(analysis.score) ? analysis.score : null"
                         :checking="analysis.status === 'checking'" :stale="analysis.status === 'stale'" :edit-id="editId" />

        <HardenCard type="linelog" :harden="harden" :ready="analysis.status === 'unique'" @run="runHarden" />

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

        <MosaicSettings :mosaic="mosaic" type="linelog" @change="onMosaicChange" />
      </aside>
    </div>

    <ImageStudio v-if="studioOpened" v-show="importing" type="linelog" :visible="importing" @accept="acceptImport" @trace="traceImport" @close="importing = false" />

    <section v-if="playing" ref="playCard" class="card play-card">
      <div class="play-head">
        <h2>{{ $t('editor.testTitle') }}</h2>
        <button class="button" @click="togglePlay">
          <ion-icon name="arrow-back-outline"></ion-icon><span>{{ $t('editor.backToEditor') }}</span>
        </button>
      </div>
      <p class="muted">{{ playPuzzle?.tiles ? $t('mosaic.editor.testText') : $t('editor.testText') }}</p>
      <component :is="playPuzzle?.tiles ? MosaicBoard : LinelogBoard" :puzzle="playPuzzle" :submit="checkTestAnswer"
                 @solved="playSolved = true" />
      <p v-if="playSolved" class="success-text">{{ $t('editor.testSolved') }}</p>
    </section>
  </div>
</template>

<script setup>
// Linelog editor: paint a picture (or import one), then let the generator
// turn it into numbers, or draw paths yourself. A worker checks that the
// numbers lead to exactly one picture; for an ambiguous draft it marks the
// cells that could differ and offers to split the paths involved.
// New puzzles are drafted on the server (logged in) or in localStorage until
// published (engine/useDraft.js).
//
// Draft: `picture` (rows, 0 = background, k = colour k) and `paths` (lists of
// [x, y], all on one colour). Coloured cells on no path become 1s.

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
  DEFAULT_MAX_NUMBER, cleanPaths, informationOf, mapPaths, pathTransforms
} from '@shared/puzzles/linelogEditor.js'
import LinelogBoard from './LinelogBoard.vue'
import MosaicBoard from '../mosaic/MosaicBoard.vue'
import MosaicSettings from '../mosaic/MosaicSettings.vue'
import { useMosaicSettings } from '../mosaic/useMosaicSettings'
import DifficultyScore from '../score/DifficultyScore.vue'
import { tileIndexAt } from '@shared/puzzles/tiles.js'
import { useGridPointer } from '../engine/useGridPointer'
import { useEditorGrid } from '../engine/useEditorGrid'
import { usePhoto, PHOTO_TOOL } from '../engine/usePhoto'
import { useHistory } from '../engine/useHistory'
import { useZoom } from '../engine/useZoom'
import { useDraft } from '../engine/useDraft'
import { useSelection, SELECTION_TOOLS } from '../engine/useSelection'
import { useHarden } from '../engine/useHarden'
import { mirrorCells, transformPaths } from '@shared/puzzles/gridSelection.js'
import EditorHead from '../engine/EditorHead.vue'
import SelectionBar from '../engine/SelectionBar.vue'
import PhotoBar from '../engine/PhotoBar.vue'
import HardenCard from '../engine/HardenCard.vue'
import ImageStudio from '../studio/ImageStudio.vue'
import { textColorFor } from '../engine/colors'

const TOOLS = [
  { id: 'pen', label: 'editor.tools.pen', icon: 'pencil-outline', title: 'editor.tools.penTitle' },
  { id: 'path', label: 'linelogEditor.tools.path', icon: 'git-commit-outline', title: 'linelogEditor.tools.pathTitle' },
  { id: 'free', label: 'editor.tools.free', icon: 'brush-outline', title: 'editor.tools.freeTitle' },
  { id: 'line', label: 'editor.tools.line', icon: 'remove-outline', title: 'editor.tools.lineTitle' },
  { id: 'fill', label: 'editor.tools.fill', icon: 'color-fill-outline', title: 'editor.tools.fillTitle' },
  { id: 'pick', label: 'editor.tools.pick', icon: 'eyedrop-outline', title: 'editor.tools.pickTitle' },
  ...SELECTION_TOOLS
]
const TOOL_KEYS = { w: 'path', a: 'select', z: 'wand', p: 'pen', h: 'free', l: 'line', f: 'fill', i: 'pick', b: 'photo' }
const MAX_FILLS = 8
const DRAFT_KEY = 'logivilia:linelog-draft'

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
const fills = ref(['#000000'])
const background = ref('#ffffff')
const picture = ref(blankGrid(15, 15))
const paths = ref([])
const sizeInput = ref({ width: 15, height: 15 })
const tool = ref('pen')
const selected = ref(1)
// Drawing also paints the mirror image: '', 'v' (left and right), 'h' (top and bottom) or 'vh'.
const mirror = ref('')
const loadError = ref('')
// Hides paths and numbers, so the picture shows in its real colours.
const pictureOnly = ref(false)

const width = computed(() => picture.value[0]?.length || 0)
const height = computed(() => picture.value.length)
const { hover, dragText, gridLines, labelAt, withHover } = useEditorGrid({ cell, width, height })
// The picture behind the drawing, one per puzzle.
const photo = usePhoto({ storageKey: `logivilia:photo:linelog:${editId.value || 'draft'}`, cell, width, height })
const tools = computed(() => (photo.hasCells.value ? [...TOOLS, PHOTO_TOOL] : TOOLS))
watch(photo.hasCells, (has) => { if (!has && tool.value === PHOTO_TOOL.id) tool.value = 'pen' })
const textOn = colour => textColorFor(colour || '#000000')
const colourAt = ([x, y]) => picture.value[y]?.[x] || 0
const hasPicture = computed(() => picture.value.some(row => row.some(Boolean)))
const strokeWidth = computed(() => Math.max(cell.value * 0.3, 3))

// Mosaic: the picture is cut into tiles, each a puzzle of its own
// (shared/puzzles/tiles.js). No path crosses a tile border; the generator
// and the check work tile by tile.
const mosaic = useMosaicSettings({ width, height, cell })
const tilesForWorker = () => (mosaic.size.value ? { ...mosaic.size.value } : undefined)
const tileOf = ([x, y]) => (mosaic.size.value ? tileIndexAt(x, y, width.value, mosaic.size.value) : 0)
// Paths that cross a new tile border are dropped (with undo).
function onMosaicChange () {
  commit(picture.value, paths.value, { force: true })
}

// ---------------------------------------------------------------------------
// Analysis and generator in a Web Worker
// ---------------------------------------------------------------------------

// 'stale': changed since the last check, which waits for the button.
const analysis = ref({ status: 'checking' })
const lastResult = ref({}) // of the last finished check, shown until the next one
watch(analysis, (a) => { if (a.status !== 'checking' && a.status !== 'stale') lastResult.value = a })
// Check after every change, or only on "Jetzt prüfen"; remembered in this browser.
const AUTO_CHECK_KEY = 'logivilia:linelog-auto-check'
const storedAutoCheck = () => { try { return localStorage.getItem(AUTO_CHECK_KEY) !== 'off' } catch { return true } }
const autoCheck = ref(storedAutoCheck())
watch(autoCheck, (on) => {
  try { localStorage.setItem(AUTO_CHECK_KEY, on ? 'on' : 'off') } catch { /* ignore */ }
  if (on && analysis.value.status === 'stale') checkNow()
})
const showOther = ref(false)
const generating = ref(false)
const generateNote = ref('')
const maxNumberInput = ref(DEFAULT_MAX_NUMBER)
let generateSeed = 1
let worker = null
let requestId = 0
let analyzeTimer = null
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

const snapshot = () => JSON.stringify({ picture: picture.value, paths: paths.value, tiles: mosaic.size.value })

function scheduleAnalysis () {
  clearTimeout(analyzeTimer)
  if (autoCheck.value) checkNow(350)
  else analysis.value = { status: 'stale' }
}

function checkNow (delay = 0) {
  analysis.value = { status: 'checking' }
  clearTimeout(analyzeTimer)
  analyzeTimer = setTimeout(async () => {
    const before = snapshot()
    try {
      const result = await ask({ kind: 'analyze', picture: picture.value, paths: paths.value, tiles: tilesForWorker() })
      // Ignore answers for a draft that has changed since.
      if (snapshot() === before) {
        analysis.value = result
      }
    } catch {
      if (snapshot() === before) analysis.value = { status: 'too-complex' }
    }
  }, delay)
}

async function runGenerate (fresh) {
  const max = Math.min(40, Math.max(2, Math.round(Number(maxNumberInput.value) || DEFAULT_MAX_NUMBER)))
  maxNumberInput.value = max
  generating.value = true
  generateNote.value = ''
  if (fresh) generateSeed += 1
  const before = snapshot()
  try {
    const result = await ask({
      kind: 'generate', picture: picture.value, paths: fresh ? [] : paths.value, maxNumber: max, seed: generateSeed,
      tiles: tilesForWorker()
    })
    if (snapshot() !== before) return
    commit(picture.value, result.paths)
    if (!result.complete) generateNote.value = t('linelogEditor.generatePartial')
  } catch {
    generateNote.value = t('linelogEditor.generateFailed')
  } finally {
    generating.value = false
  }
}

// Follows from the score (difficultyScore.js); the server sets it the same way on save.
const difficulty = computed(() => (analysis.value.status === 'unique' ? analysis.value.difficulty : null))

const showAmbiguous = computed(() => analysis.value.status === 'ambiguous' && !showOther.value)
const conflictSet = computed(() => new Set(analysis.value.conflicts || []))

const statusText = computed(() => {
  const a = analysis.value
  switch (a.status) {
    case 'checking': return t('editor.status.checking')
    case 'stale': return t('linelogEditor.status.stale')
    case 'empty': return t('linelogEditor.status.empty')
    case 'unique': return t('linelogEditor.status.unique')
    case 'ambiguous': return t('linelogEditor.status.ambiguous', { n: a.cells.length })
    default: return t('linelogEditor.status.tooComplex')
  }
})
const statusClass = computed(() => ({
  ok: analysis.value.status === 'unique',
  bad: analysis.value.status === 'ambiguous' || analysis.value.status === 'too-complex'
}))
const statusIcon = computed(() => ({
  checking: 'hourglass-outline', stale: 'help-circle-outline', empty: 'brush-outline', unique: 'checkmark-circle', ambiguous: 'alert-circle'
}[analysis.value.status] || 'alert-circle'))

function dissolveConflicts () {
  const drop = conflictSet.value
  commit(picture.value, paths.value.filter((_, i) => !drop.has(i)))
}

// ---------------------------------------------------------------------------
// What is shown
// ---------------------------------------------------------------------------

const drawing = ref(null)
// While painting, paths broken by the new picture disappear at once.
const livePaths = computed(() => {
  const list = cleanPaths(picture.value, paths.value, mosaic.size.value)
  return drawing.value && drawing.value.length > 1 ? [...list, drawing.value] : list
})
const otherShown = computed(() => analysis.value.status === 'ambiguous' && showOther.value)
const shownPicture = computed(() => selection.preview.value || (otherShown.value ? analysis.value.other : picture.value))
const displayPaths = computed(() => (selection.preview.value ? [] : otherShown.value ? analysis.value.otherPaths.filter(p => p.length > 1) : livePaths.value))
// The numbers are the same for every solution, so they come from the draft.
const shownNumbers = computed(() => (selection.preview.value ? [] : informationOf(picture.value, livePaths.value).information))

const onesCount = computed(() => informationOf(picture.value, paths.value).information.flat().filter(n => n === 1).length)
const maxNumber = computed(() => Math.max(hasPicture.value ? 1 : 0, ...paths.value.map(p => p.length)))

const pathD = cells => cells.map(([x, y], i) => `${i ? 'L' : 'M'}${(x + 0.5) * cell.value} ${(y + 0.5) * cell.value}`).join(' ')

// ---------------------------------------------------------------------------
// Changes and history
// ---------------------------------------------------------------------------

// Paths run from their top-left end, so the same path always compares equal.
const orient = path => {
  const [a, b] = [path[0], path[path.length - 1]]
  return a[1] * MAX_SIZE + a[0] <= b[1] * MAX_SIZE + b[0] ? path : [...path].reverse()
}

function commit (nextPicture, nextPaths, { force = false } = {}) {
  const cleaned = cleanPaths(nextPicture, nextPaths, mosaic.size.value).map(orient)
  const next = JSON.stringify({ picture: nextPicture, paths: cleaned, tiles: mosaic.size.value })
  if (!force && next === snapshot()) return
  picture.value = nextPicture
  paths.value = cleaned
  history.push(next)
  saveDraft()
  scheduleAnalysis()
}

function restore (json) {
  const state = JSON.parse(json)
  selection.clear()
  picture.value = state.picture
  paths.value = state.paths
  mosaic.restore(state.tiles)
  syncSizeInput()
  saveDraft()
  scheduleAnalysis()
}
const undo = () => { const previous = history.undo(); if (previous) restore(previous) }
const redo = () => { const next = history.redo(); if (next) restore(next) }

const moveBy = (dx, dy) => commit(shift(picture.value, dx, dy),
  mapPaths(paths.value, pathTransforms.shift(width.value, height.value, dx, dy)))
const flip = axis => commit(
  axis === 'h' ? flipHorizontal(picture.value) : flipVertical(picture.value),
  mapPaths(paths.value, axis === 'h' ? pathTransforms.flipHorizontal(width.value) : pathTransforms.flipVertical(width.value, height.value)))
const clearAll = () => commit(blankGrid(width.value, height.value), [])
const clearPaths = () => commit(picture.value, [])

// ---------------------------------------------------------------------------
// Pointer input: painting the picture, or drawing paths
// ---------------------------------------------------------------------------

let beforePicture = null
let beforePaths = null
let start = null
let last = null
let value = 0
let picked = false // this press was the colour picker's

const same = (a, b) => a[0] === b[0] && a[1] === b[1]
const pathIndexAt = cellXY => paths.value.findIndex(path => path.some(c => same(c, cellXY)))

// Removes one cell from path k; pieces of two or more cells stay paths.
function cutOut (k, cellXY) {
  const path = paths.value[k]
  const at = path.findIndex(c => same(c, cellXY))
  const pieces = [path.slice(0, at), path.slice(at + 1)].filter(p => p.length > 1)
  paths.value = [...paths.value.filter((_, i) => i !== k), ...pieces]
}

function startPath (pos, event) {
  const here = [pos.x, pos.y]
  if (!colourAt(here)) return
  pictureOnly.value = false // the path has to be visible
  const k = pathIndexAt(here)
  if (event.button === 2) {
    if (k !== -1) paths.value = paths.value.filter((_, i) => i !== k)
    return
  }
  if (k === -1) {
    drawing.value = [here]
    return
  }
  // A path's end continues it; a cell in the middle cuts it there.
  const path = paths.value[k]
  const at = path.findIndex(c => same(c, here))
  const rest = path.slice(at + 1)
  const cells = at === 0 ? [...path].reverse() : path.slice(0, at + 1)
  paths.value = [...paths.value.filter((_, i) => i !== k), ...(at > 0 && rest.length > 1 ? [rest] : [])]
  drawing.value = cells.map(c => [...c])
}

function extendPath (pos) {
  const cells = drawing.value
  if (!cells) return
  const target = [pos.x, pos.y]
  const back = cells.findIndex(c => same(c, target))
  if (back !== -1) {
    drawing.value = cells.slice(0, back + 1)
    return
  }
  const colour = colourAt(cells[0])
  // Fast moves skip cells: walk there one neighbour at a time.
  for (let guard = 0; guard < width.value + height.value; guard++) {
    const [lx, ly] = cells[cells.length - 1]
    if (lx === pos.x && ly === pos.y) break
    const dx = pos.x - lx
    const dy = pos.y - ly
    const next = Math.abs(dx) >= Math.abs(dy) ? [lx + Math.sign(dx), ly] : [lx, ly + Math.sign(dy)]
    if (colourAt(next) !== colour || cells.some(c => same(c, next))) break
    // Mosaic: a path stays inside its tile.
    if (tileOf(next) !== tileOf(cells[0])) break
    // Drawing over another path cuts that path there.
    const k = pathIndexAt(next)
    if (k !== -1) cutOut(k, next)
    cells.push(next)
  }
  drawing.value = [...cells]
}

// Cells to paint, with their mirror images.
const mirrored = cells => mirrorCells(cells, width.value, height.value, mirror.value)

const selection = useSelection({
  grid: picture,
  tool,
  enabled: () => !playing.value && !importing.value,
  commit (next, move) {
    commit(next, move ? transformPaths(paths.value, width.value, move.selected, move.moved, move.map, { copy: move.copy }) : paths.value)
  }
})

// A colour for drawing; selected cells take it at once.
function pickColour (value) {
  if (tool.value === 'path') tool.value = 'pen'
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
    beforePaths = paths.value
    start = pos
    last = pos
    if (tool.value === 'path') {
      startPath(pos, event)
      return
    }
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
    if (tool.value === 'path') {
      extendPath(pos)
    } else if (tool.value === 'free') {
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
    let nextPaths = paths.value
    if (drawing.value && drawing.value.length > 1) nextPaths = [...nextPaths, drawing.value]
    drawing.value = null
    picture.value = beforePicture
    paths.value = beforePaths
    commit(nextPicture, nextPaths)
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
    commit(resize(picture.value, w, h), mapPaths(paths.value, pathTransforms.resize(width.value, height.value, w, h)))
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
}
function removeFill (i) {
  photo.dropColour(i + 1)
  fills.value = fills.value.filter((_, j) => j !== i)
  if (selected.value > fills.value.length) selected.value = fills.value.length
  commit(removeColour(picture.value, i + 1), paths.value, { force: true })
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
  commit(imported, [], { force: true })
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
    commit(picture.value, step.paths)
  }
})
const runHarden = () => harden.run({
  kind: 'harden', type: 'linelog', picture: picture.value, paths: paths.value, tiles: tilesForWorker()
})

// ---------------------------------------------------------------------------
// Test play
// ---------------------------------------------------------------------------

const playing = ref(false)
const playSolved = ref(false)
const PLAY_ID = 'editor-preview'
const playPuzzle = ref(null)
const playCard = ref(null)
let playPicture = null
// The board sends the coloured grid; here it must equal the picture.
const checkTestAnswer = async answer => JSON.stringify(answer) === playPicture

function togglePlay () {
  if (playing.value) { playing.value = false; return }
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(`logivilia:linelog:${PLAY_ID}`)) localStorage.removeItem(key)
    }
  } catch { /* ignore */ }
  playPicture = JSON.stringify(picture.value)
  playPuzzle.value = {
    id: PLAY_ID,
    type: 'linelog',
    name: name.value,
    width: width.value,
    height: height.value,
    numColor: fills.value.length,
    colors: [...fills.value, background.value],
    ...informationOf(picture.value, paths.value),
    ...(mosaic.size.value ? { tiles: { ...mosaic.size.value } } : {})
  }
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
  type: 'linelog',
  storageKey: DRAFT_KEY,
  editId,
  content: () => ({
    name: name.value, fills: fills.value, background: background.value, picture: picture.value, paths: paths.value,
    tiles: mosaic.size.value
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
  if (!paths.value.length) return t('linelogEditor.needPaths')
  if (mosaic.problem.value) return mosaic.problem.value === 'tooMany' ? t('mosaic.editor.tooMany', { max: mosaic.MAX_TILES }) : t('mosaic.editor.tooFew')
  if (analysis.value.status === 'stale') return t('linelogEditor.needCheck')
  if (analysis.value.status !== 'unique') return t('editor.needUnique')
  return ''
})
const canSave = computed(() => store.isUserLoggedIn && store.user?.emailVerified !== false && !saveBlocker.value)

async function save () {
  saving.value = true
  saveError.value = ''
  const puzzle = {
    type: 'linelog',
    name: name.value,
    difficulty: difficulty.value,
    width: width.value,
    height: height.value,
    numColor: fills.value.length,
    colors: [...fills.value, background.value],
    information: informationOf(picture.value, paths.value).information,
    solution: picture.value,
    tiles: mosaic.size.value ? { ...mosaic.size.value } : null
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
  zoom.setCellSize(Math.min(Math.max(Math.floor(available / width.value), 14), 36))
}

// "Vom Bild" only exists while there is a converted picture.
function pickTool (id) {
  if (tools.value.some(item => item.id === id)) tool.value = id
}

function onKey (event) {
  if (event.target.closest?.('input:not([type="range"], [type="checkbox"]), textarea, select, [contenteditable]')) return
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
      if (data.type !== 'linelog') throw new Error('not a linelog')
      // Published puzzles are locked for their author (only Admins edit them).
      if (data.status === 'published' && !isAdmin.value) { loadError.value = t('editor.locked'); return }
      const w = Number(data.width)
      const h = Number(data.height)
      name.value = data.name || ''
      fills.value = data.colors.slice(0, -1)
      background.value = data.colors[data.colors.length - 1]
      picture.value = data.solution.slice(0, h).map(row => row.slice(0, w).map(Number))
      const information = data.information.slice(0, h).map(row => row.slice(0, w).map(Number))
      mosaic.restore(data.tiles)
      // The paths are not stored; find the ones that draw this picture.
      const layout = await ask({ kind: 'layout', picture: picture.value, information, tiles: tilesForWorker() })
      paths.value = layout || []
      if (!layout) generateNote.value = t('linelogEditor.layoutNotFound')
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
      mosaic.restore(saved.tiles)
      paths.value = cleanPaths(saved.picture, Array.isArray(saved.paths) ? saved.paths : [], mosaic.size.value)
    }
    draft.ready()
  }
  photo.restore()
  syncSizeInput()
  history.reset(snapshot())
  checkNow()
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
  clearTimeout(analyzeTimer)
  worker?.terminate()
})
</script>

<style lang="scss" scoped>
@import '../engine/editor.scss';

.picture { pointer-events: none; }

.picture.pale { opacity: 0.4; }

// Room for the longest message, so nothing below moves when it changes.
.status-line { min-height: 96px; }

.tile-status { min-height: 40px; margin-bottom: 8px; }

.old { opacity: 0.5; }

.check-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--lv-border, #e3e6ea);

  .checkbox-line { margin: 0; }
}

.path {
  pointer-events: none;

  path {
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .path-outline { stroke: rgba(0, 0, 0, 0.3); }
  &.conflict .path-outline { stroke: #dc2626; stroke-dasharray: 5 3; }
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

.button-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
}

.stats { margin-top: 6px; }
</style>
