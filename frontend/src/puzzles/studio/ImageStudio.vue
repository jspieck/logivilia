<template>
  <div class="studio" @dragover.prevent @drop.prevent="openFile($event.dataTransfer.files[0])">
    <header class="studio-head">
      <h1 class="page-title">{{ $t('studio.title') }}</h1>
      <button type="button" class="button" @click="$emit('close')">{{ $t('studio.cancel') }}</button>
      <button type="button" class="button is-primary" :disabled="!hasPicture" @click="accept">{{ $t('studio.accept') }}</button>
    </header>

    <div class="studio-layout">
      <!-- Source -->
      <section class="card source">
        <h2>{{ $t('studio.source') }}</h2>
        <label class="button is-primary choose">
          <span>{{ $t('studio.choose') }}</span>
          <input type="file" accept="image/*" @change="chooseFile">
        </label>
        <p class="muted">{{ $t('studio.chooseHint') }}</p>
        <p v-if="failed" class="error-text" role="alert">{{ $t('studio.failed') }}</p>
        <canvas ref="sourceCanvas" class="source-canvas" :aria-label="$t('studio.sourceLabel')"
                @pointerdown="sourceDown" @pointermove="sourceMove" @pointerup="sourceUp" @pointercancel="sourceUp"></canvas>
        <div class="tool-group segments" role="group" :aria-label="$t('studio.sourceMode')">
          <button v-for="mode in ['crop', 'pick']" :key="mode" type="button" class="tool" :class="{ active: sourceMode === mode }"
                  :aria-pressed="sourceMode === mode" @click="sourceMode = mode">{{ $t(`studio.mode.${mode}`) }}</button>
        </div>
        <p class="muted">{{ $t(`studio.modeHint.${sourceMode}`) }}</p>
        <div class="button-row">
          <button type="button" class="button is-small" @click="cropToSubject">{{ $t('studio.cropSubject') }}</button>
          <button type="button" class="button is-small" @click="set({ crop: WHOLE_PICTURE })">{{ $t('studio.cropAll') }}</button>
        </div>
        <div class="field-label">{{ $t('studio.samples') }}</div>
        <div class="button-row">
          <button v-for="sample in SAMPLES" :key="sample.id" type="button" class="button is-small"
                  @click="openSample(sample)">{{ $t(`studio.sample.${sample.id}`) }}</button>
        </div>
      </section>

      <!-- Result -->
      <section class="result">
        <div class="card">
          <div ref="stage" class="stage"><canvas ref="gridCanvas" role="img" :aria-label="$t('studio.previewLabel')"></canvas></div>
          <div class="result-foot">
            <p class="status" :class="statusClass" aria-live="polite">{{ statusText }}</p>
            <button v-if="analysis.status === 'ambiguous' && !harden.busy.value" type="button" class="button is-small"
                    @click="harden.run({ kind: 'unique', type: 'nonogram', grid: result.grid })">{{ $t('editor.makeUnique') }}</button>
            <label v-if="type === 'nonogram'" class="checkbox-line"><input v-model="showClues" type="checkbox"> {{ $t('studio.showClues') }}</label>
          </div>
        </div>
        <h2>{{ $t('studio.presets') }}</h2>
        <div class="presets">
          <button v-for="(preset, i) in PRESETS" :key="preset.id" type="button" class="preset" @click="set({ ...preset.options, overrides: {} })">
            <span class="thumb"><canvas :ref="el => { thumbs[i] = el }" aria-hidden="true"></canvas></span>
            <strong>{{ $t(`studio.preset.${preset.id}`) }}</strong>
            <span v-if="presetResults[i]" class="muted">{{ sizeOf(presetResults[i]) }}, {{ coloursOf(presetResults[i]) }}</span>
          </button>
        </div>
      </section>

      <!-- Settings -->
      <section class="card settings">
        <div class="settings-head">
          <h2>{{ $t('studio.settings') }}</h2>
          <button type="button" class="tool" @click="resetOptions">{{ $t('studio.reset') }}</button>
        </div>
        <label class="slider main"><span>{{ $t('studio.size') }}</span><span class="value">{{ sizeOf(result) }}</span>
          <input type="range" :min="MIN_STUDIO_SIZE" :max="MAX_STUDIO_SIZE" :value="options.width" @input="set({ width: Number($event.target.value) })">
        </label>
        <label class="slider main"><span>{{ $t('overview.colors') }}</span><span class="value">{{ options.colours }}</span>
          <input type="range" min="1" :max="MAX_STUDIO_COLOURS" :value="options.colours" @input="set({ colours: Number($event.target.value), overrides: {} })">
        </label>
        <div class="palette-row">
          <input v-for="(colour, i) in result.colors.slice(0, -1)" :key="i" type="color" :value="colour" :title="$t('studio.changeColour', { n: i + 1 })"
                 :aria-label="$t('studio.changeColour', { n: i + 1 })" @change="setColour(i, $event.target.value)">
        </div>
        <p class="muted">{{ $t('studio.paletteHint') }}</p>

        <hr>
        <h3>{{ $t('studio.background') }}</h3>
        <div class="tool-group segments" role="group" :aria-label="$t('studio.background')">
          <button v-for="mode in ['auto', 'pick', 'none']" :key="mode" type="button" class="tool" :class="{ active: options.backgroundMode === mode }"
                  :aria-pressed="options.backgroundMode === mode" @click="setBackgroundMode(mode)">{{ $t(`studio.backgroundMode.${mode}`) }}</button>
        </div>
        <template v-if="options.backgroundMode !== 'none'">
          <label class="slider"><span>{{ $t('studio.tolerance') }}</span><span class="value">{{ options.tolerance }}</span>
            <input type="range" min="0" max="100" :value="options.tolerance" @input="set({ tolerance: Number($event.target.value) })">
          </label>
          <label class="checkbox-line"><input type="checkbox" :checked="options.enclosed" @change="set({ enclosed: $event.target.checked })"> {{ $t('studio.enclosed') }}</label>
          <label class="checkbox-line">
            <input type="color" :value="options.background" @input="set({ background: $event.target.value })"> {{ $t('studio.newBackground') }}
          </label>
        </template>

        <hr>
        <details>
          <summary>{{ $t('studio.fine') }}</summary>
          <label v-for="slider in fineSliders" :key="slider.id" class="slider">
            <span>{{ $t(`studio.${slider.id}`) }}</span><span class="value">{{ options[slider.id] }}{{ slider.unit }}</span>
            <input type="range" :min="slider.min" :max="slider.max" :value="options[slider.id]" @input="set({ [slider.id]: Number($event.target.value) })">
          </label>
          <label class="checkbox-line"><input type="checkbox" :checked="options.outline" @change="set({ outline: $event.target.checked })"> {{ $t('studio.outline') }}</label>
        </details>
      </section>
    </div>
  </div>
</template>

<script setup>
// "Bildstudio": turns a picture into the grid of a nonogram, linelog or
// blocklog, with a live preview (shared/puzzles/imageStudio.js). The editors
// show it in place of the drawing and keep it mounted, so the picture and
// its settings are still there on the next visit. For nonograms it also checks
// the solution; the other types get their numbers later, in the editor.
//
// accept: { grid, colors } (colors: fill colours, then the background)

import { ref, shallowRef, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  STUDIO_DEFAULTS, WHOLE_PICTURE, MIN_STUDIO_SIZE, MAX_STUDIO_SIZE, MAX_STUDIO_COLOURS, convertImage, subjectBox, previewPixels
} from '@shared/puzzles/imageStudio.js'
import { useHarden } from '../engine/useHarden'
import { drawGrid, drawSource } from './draw'
import { loadPicture, loadPictureFile } from './loadPicture'
import fox from '@/assets/studio/fuchs.svg?url'
import owl from '@/assets/studio/eule.svg?url'
import lighthouse from '@/assets/studio/leuchtturm.svg?url'
import parrot from '@/assets/studio/papagei.svg?url'
import balloons from '@/assets/studio/ballons.svg?url'
import penguin from '@/assets/studio/pinguin.svg?url'

const props = defineProps({
  type: { type: String, required: true },
  visible: { type: Boolean, default: true }
})
const emit = defineEmits(['accept', 'close'])
const { t } = useI18n()

const SAMPLES = [
  { id: 'fox', url: fox }, { id: 'owl', url: owl }, { id: 'lighthouse', url: lighthouse },
  { id: 'parrot', url: parrot }, { id: 'balloons', url: balloons }, { id: 'penguin', url: penguin }
]
const PRESETS = [
  { id: 'simple', options: { width: 15, colours: 1, detail: 40, specks: 2, darkShare: 90 } },
  { id: 'balanced', options: { width: 25, colours: 3, detail: 45, specks: 2 } },
  { id: 'detailed', options: { width: 45, colours: 5, detail: 65, specks: 1 } },
  { id: 'blackWhite', options: { width: 30, colours: 1, detail: 65, specks: 1, darkShare: 70 } }
]
const FINE_SLIDERS = [
  { id: 'darkShare', min: 20, max: 100, unit: ' %' },
  { id: 'detail', min: 0, max: 100, unit: '' },
  { id: 'specks', min: 0, max: 8, unit: '' },
  { id: 'brightness', min: -60, max: 60, unit: '' },
  { id: 'contrast', min: -60, max: 100, unit: '' },
  { id: 'saturation', min: -100, max: 100, unit: '' }
]

// A white pixel until the first picture is there.
const source = shallowRef({ data: new Uint8ClampedArray([255, 255, 255, 255]), width: 1, height: 1 })
const options = ref({ ...STUDIO_DEFAULTS })
const result = shallowRef({ grid: [[0]], colors: ['#ffffff'], origins: [] })
const presetResults = shallowRef([])
const sourceMode = ref('crop')
const showClues = ref(false)
const failed = ref(false)

const fineSliders = computed(() => FINE_SLIDERS.filter(s => s.id !== 'darkShare' || options.value.colours === 1))
const hasPicture = computed(() => result.value.grid.some(row => row.some(Boolean)))
const sizeOf = ({ grid }) => t('nonogram.sizeValue', { width: grid[0].length, height: grid.length })
const coloursOf = ({ colors }) => t('studio.colourCount', { n: colors.length - 1 }, colors.length - 1)

// ---------------------------------------------------------------------------
// Settings -> picture
// ---------------------------------------------------------------------------

let frame = 0
let presetTimer = null

function set (patch) {
  options.value = { ...options.value, ...patch }
  // At most one conversion per frame, however fast the slider moves.
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(convert)
}

function convert () {
  result.value = convertImage(source.value, options.value)
  paintSource()
  clearTimeout(presetTimer)
  presetTimer = setTimeout(updatePresets, 250)
}

function updatePresets () {
  presetResults.value = PRESETS.map(preset => convertImage(source.value, { ...options.value, ...preset.options, overrides: {} }))
  paintPresets()
}

// Colours changed by hand belong to a place in the converted palette, which
// is not the shown one once equal colours have merged (origins).
function setColour (i, colour) {
  const key = result.value.origins[i]
  if (key !== undefined) set({ overrides: { ...options.value.overrides, [key]: colour } })
}

function setBackgroundMode (backgroundMode) {
  sourceMode.value = backgroundMode === 'pick' ? 'pick' : 'crop'
  set({ backgroundMode, picks: [] })
}

const cropToSubject = () => set({ crop: subjectBox(source.value, options.value) })
const resetOptions = () => set({ ...STUDIO_DEFAULTS, crop: subjectBox(source.value, STUDIO_DEFAULTS) })

// ---------------------------------------------------------------------------
// Pictures
// ---------------------------------------------------------------------------

function open (picture) {
  source.value = picture
  sourceMode.value = 'crop'
  failed.value = false
  const { width, colours } = options.value
  set({ ...STUDIO_DEFAULTS, width, colours, crop: subjectBox(picture, STUDIO_DEFAULTS) })
}

async function openFile (file) {
  if (!file) return
  try {
    open(await loadPictureFile(file))
  } catch {
    failed.value = true
  }
}
async function openSample (sample) {
  try {
    open(await loadPicture(sample.url))
  } catch {
    failed.value = true
  }
}
function chooseFile (event) {
  openFile(event.target.files?.[0])
  event.target.value = '' // the same file can be chosen again
}
function onPaste (event) {
  if (!props.visible) return
  const file = [...(event.clipboardData?.files || [])].find(f => f.type.startsWith('image/'))
  if (file) { event.preventDefault(); openFile(file) }
}

// ---------------------------------------------------------------------------
// Pointer on the source: drag a crop, or tap background
// ---------------------------------------------------------------------------

let cropFrom = null

function pointOf (event) {
  const box = event.currentTarget.getBoundingClientRect()
  const inside = value => Math.min(0.999, Math.max(0, value))
  return { x: inside((event.clientX - box.left) / box.width), y: inside((event.clientY - box.top) / box.height) }
}
function sourceDown (event) {
  const point = pointOf(event)
  if (sourceMode.value === 'pick') {
    const picks = options.value.backgroundMode === 'pick' ? options.value.picks : []
    set({ backgroundMode: 'pick', picks: [...picks, point] })
    return
  }
  event.currentTarget.setPointerCapture(event.pointerId)
  cropFrom = point
}
function sourceMove (event) {
  if (!cropFrom) return
  const to = pointOf(event)
  const crop = {
    x: Math.min(cropFrom.x, to.x), y: Math.min(cropFrom.y, to.y), w: Math.abs(cropFrom.x - to.x), h: Math.abs(cropFrom.y - to.y)
  }
  if (crop.w > 0.05 && crop.h > 0.05) set({ crop })
}
const sourceUp = () => { cropFrom = null }

// ---------------------------------------------------------------------------
// Solution check (nonograms), in the editor's kind of worker
// ---------------------------------------------------------------------------

const analysis = shallowRef({ status: 'none' })
let worker = null
let checkTimer = null

function stopCheck () {
  clearTimeout(checkTimer)
  worker?.terminate()
  worker = null
}
function check () {
  stopCheck()
  if (props.type !== 'nonogram') return
  analysis.value = { status: 'checking' }
  checkTimer = setTimeout(() => {
    worker = new Worker(new URL('../nonogram/solverWorker.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      analysis.value = data.result || { status: 'too-complex' }
      stopCheck()
    }
    worker.postMessage({ id: 1, kind: 'analyze', grid: result.value.grid, colourCount: result.value.colors.length - 1 })
  }, 300)
}

const harden = useHarden({
  key: () => JSON.stringify(result.value.grid),
  apply: ({ grid }) => { result.value = { ...result.value, grid } }
})

watch(result, () => {
  harden.cancel()
  check()
  paintGrid()
})

const statusText = computed(() => {
  if (props.type !== 'nonogram') return t(hasPicture.value ? 'studio.numbersLater' : 'studio.empty')
  if (harden.busy.value) return t('editor.makingUnique')
  const { status, difficulty, cells } = analysis.value
  if (status === 'unique') return t('studio.unique', { n: difficulty })
  if (status === 'ambiguous') {
    return harden.outcome.value && !harden.outcome.value.ok ? t('editor.makeUniqueFailed') : t('studio.ambiguous', { n: cells.length }, cells.length)
  }
  if (status === 'empty') return t('studio.empty')
  return status === 'too-complex' ? t('studio.tooComplex') : t('editor.status.checking')
})
const statusClass = computed(() => {
  if (props.type !== 'nonogram' || harden.busy.value) return ''
  return { unique: 'ok', ambiguous: 'bad', 'too-complex': 'bad' }[analysis.value.status] || ''
})

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

const sourceCanvas = ref(null)
const gridCanvas = ref(null)
const stage = ref(null)
const thumbs = []

function paintGrid () {
  if (!stage.value?.clientWidth) return // hidden
  drawGrid(gridCanvas.value, { grid: harden.live.value?.grid || result.value.grid, colors: result.value.colors }, {
    maxWidth: stage.value.clientWidth,
    maxHeight: stage.value.clientHeight,
    clues: showClues.value,
    marks: analysis.value.status === 'ambiguous' ? analysis.value.cells : []
  })
}
function paintSource () {
  const room = sourceCanvas.value?.parentElement.clientWidth
  if (!room) return
  const { width, height } = source.value
  const scale = Math.min((room - 30) / width, 320 / height)
  const w = Math.max(1, Math.round(width * scale))
  const h = Math.max(1, Math.round(height * scale))
  drawSource(sourceCanvas.value, previewPixels(source.value, options.value, w, h), w, h, options.value)
}
function paintPresets () {
  presetResults.value.forEach((preset, i) => {
    if (thumbs[i]) drawGrid(thumbs[i], preset, { maxWidth: 110, maxHeight: 100, lines: false })
  })
}
watch([analysis, showClues, harden.live], paintGrid)

let resizeObserver = null
onMounted(() => {
  resizeObserver = new ResizeObserver(() => { paintGrid(); paintSource() })
  resizeObserver.observe(stage.value)
  window.addEventListener('paste', onPaste)
  openSample(SAMPLES[0])
})
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  window.removeEventListener('paste', onPaste)
  cancelAnimationFrame(frame)
  clearTimeout(presetTimer)
  stopCheck()
})

function accept () {
  harden.cancel()
  const { grid, colors } = result.value
  emit('accept', { grid: grid.map(row => [...row]), colors: [...colors] })
}
</script>

<style lang="scss" scoped>
@import '../engine/editor.scss';

.studio-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;

  .page-title { flex: 1 1 220px; margin: 0; }
}

.studio-layout {
  display: grid;
  grid-template-columns: 270px minmax(0, 1fr) 290px;
  gap: 16px;
  align-items: start;

  @media (max-width: 1100px) { grid-template-columns: minmax(0, 1fr) 290px; .source { grid-column: 1 / -1; } }
  @media (max-width: 760px) { grid-template-columns: minmax(0, 1fr); }
}

.source, .settings {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.choose {
  position: relative;

  input { position: absolute; inset: 0; opacity: 0; cursor: pointer; font-size: 0; }
  &:focus-within { outline: 3px solid var(--accent); outline-offset: 2px; }
}

.source-canvas {
  align-self: center;
  max-width: 100%;
  touch-action: none;
  cursor: crosshair;
}

.segments .tool { flex: 1; justify-content: center; }

.button-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.result {
  min-width: 0;

  > h2 { font-size: 1rem; font-weight: 600; margin: 16px 0 8px; }
}

.stage {
  height: clamp(280px, 90vw, 520px);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--lv-text, #111827);
}

.result-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 14px;
  margin-top: 12px;

  .status { flex: 1 1 220px; font-weight: 600; }
  .ok { color: var(--lv-success-text, #15803d); }
  .bad { color: var(--lv-danger-text, #b91c1c); }
  .checkbox-line { margin: 0; }
}

.presets {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(125px, 1fr));
  gap: 10px;
}

.preset {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 6px;
  border: 1px solid var(--lv-border, #e3e6ea);
  border-radius: 12px;
  background: var(--lv-surface, #ffffff);
  color: var(--lv-text, #374151);
  font: inherit;
  cursor: pointer;

  &:hover { border-color: #7957d5; }
}

.thumb { height: 102px; display: flex; align-items: center; }

.settings-head { display: flex; justify-content: space-between; align-items: center; h2 { margin: 0; } }

.settings h3 { font-size: 0.95rem; font-weight: 600; }

.settings hr { margin: 4px 0; height: 1px; background: var(--lv-border, #e3e6ea); }

.slider {
  display: grid;
  grid-template-columns: 1fr auto;
  font-size: 14px;

  &.main span:first-child { font-weight: 600; }
  .value { font-variant-numeric: tabular-nums; }
  input { grid-column: 1 / -1; width: 100%; height: 28px; accent-color: #7957d5; }
}

.palette-row { display: flex; flex-wrap: wrap; gap: 6px; }

input[type='color'] {
  width: 38px;
  height: 34px;
  padding: 2px;
  border: 1px solid var(--lv-border-strong, #d1d5db);
  border-radius: 6px;
  background: none;
  cursor: pointer;
}

details {
  summary { cursor: pointer; font-size: 14px; font-weight: 600; margin-bottom: 8px; }
  .slider { margin-bottom: 6px; }
}
</style>
