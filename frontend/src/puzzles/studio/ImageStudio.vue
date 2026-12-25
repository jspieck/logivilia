<template>
  <div class="studio" @dragover.prevent @drop.prevent="openFile($event.dataTransfer.files[0])">
    <header class="studio-head">
      <h1 class="page-title">{{ $t('studio.title') }}</h1>
      <button type="button" class="button" @click="$emit('close')">{{ $t('studio.cancel') }}</button>
      <button v-if="source" type="button" class="button" :title="$t('studio.traceTitle')" @click="trace">{{ $t('studio.trace') }}</button>
      <button v-if="source" type="button" class="button is-primary" :disabled="!hasPicture" @click="accept">{{ $t('studio.accept') }}</button>
    </header>

    <p v-if="failed" class="error-text failed" role="alert">{{ $t('studio.failed') }}</p>

    <label v-if="!source" class="dropzone">
      <ion-icon name="image-outline"></ion-icon>
      <span class="button is-primary">{{ $t('studio.choose') }}</span>
      <span>{{ $t('studio.chooseHint') }}</span>
      <span class="muted">{{ $t('studio.rights') }}</span>
      <input type="file" accept="image/*" :aria-label="$t('studio.choose')" @change="chooseFile">
    </label>

    <!-- Nothing here may change its height while a slider moves: every text
         and control has its room reserved. -->
    <div v-else class="studio-layout">
      <!-- Source -->
      <section class="card source">
        <h2>{{ $t('studio.source') }}</h2>
        <canvas ref="sourceCanvas" class="source-canvas" :style="{ cursor }" :aria-label="$t('studio.sourceLabel')"
                @pointerdown="sourceDown" @pointermove="sourceMove" @pointerup="sourceUp" @pointercancel="cancelDrag" @pointerleave="brushAt = null; paintSource()"></canvas>
        <div class="tool-group segments source-modes" role="group" :aria-label="$t('studio.sourceMode')">
          <button v-for="mode in SOURCE_MODES" :key="mode" type="button" class="tool" :class="{ active: sourceMode === mode }"
                  :aria-pressed="sourceMode === mode" @click="sourceMode = mode">{{ $t(`studio.mode.${mode}`) }}</button>
        </div>
        <p class="muted mode-hint">{{ $t(`studio.modeHint.${sourceMode}`) }}</p>
        <div class="brush-row">
          <label class="slider"><span>{{ $t('studio.brush') }}</span>
            <input v-model.number="brush" type="range" min="1" max="12" step="0.5" :disabled="!brushing">
          </label>
          <button type="button" class="tool" :disabled="!options.strokes.length" :title="$t('studio.undoStroke')" :aria-label="$t('studio.undoStroke')"
                  @click="set({ strokes: options.strokes.slice(0, -1) })"><ion-icon name="return-up-back-outline"></ion-icon></button>
        </div>
        <div class="button-row">
          <button type="button" class="button is-small" @click="cropToSubject">{{ $t('studio.cropSubject') }}</button>
          <button type="button" class="button is-small" @click="set({ crop: WHOLE_PICTURE })">{{ $t('studio.cropAll') }}</button>
          <button type="button" class="button is-small" :title="$t('studio.turn')" :aria-label="$t('studio.turn')" @click="turn"><ion-icon name="refresh-outline"></ion-icon></button>
          <button type="button" class="button is-small" :title="$t('studio.mirror')" :aria-label="$t('studio.mirror')" @click="mirror"><ion-icon name="swap-horizontal-outline"></ion-icon></button>
        </div>
        <label class="button is-small choose">
          <span>{{ $t('studio.chooseOther') }}</span>
          <input type="file" accept="image/*" :aria-label="$t('studio.chooseOther')" @change="chooseFile">
        </label>

        <hr>
        <!-- Closed on phones, where it would push the result far down. -->
        <details :open="wideScreen">
          <summary>{{ $t('studio.adjust') }}</summary>
          <label class="checkbox-line"><input type="checkbox" :checked="options.enhance" @change="set({ enhance: $event.target.checked })"> {{ $t('studio.enhance') }}</label>
          <div class="adjust">
            <label v-for="slider in ADJUST_SLIDERS" :key="slider.id" class="slider">
              <span>{{ $t(`studio.${slider.id}`) }}</span><span class="value">{{ options[slider.id] }}</span>
              <input type="range" :min="slider.min" :max="slider.max" :value="options[slider.id]" @input="set({ [slider.id]: Number($event.target.value) })">
            </label>
          </div>
          <button type="button" class="button is-small" @click="set(ADJUST_DEFAULTS)">{{ $t('studio.reset') }}</button>
        </details>
      </section>

      <!-- Result -->
      <section class="result">
        <div class="card">
          <div ref="stage" class="stage"><canvas ref="gridCanvas" role="img" :aria-label="$t('studio.previewLabel')"></canvas></div>
          <div class="result-foot">
            <p class="status" :class="statusClass" aria-live="polite">{{ statusText }}</p>
            <button v-if="type === 'nonogram'" type="button" class="button is-small" :disabled="analysis.status !== 'ambiguous' || !!harden.busy.value"
                    @click="harden.run({ kind: 'unique', type: 'nonogram', grid: result.grid })">{{ $t('editor.makeUnique') }}</button>
            <label v-if="type === 'nonogram'" class="checkbox-line"><input v-model="showClues" type="checkbox"> {{ $t('studio.showClues') }}</label>
          </div>
        </div>
        <h2>{{ $t('studio.styles') }}</h2>
        <div class="presets">
          <button v-for="(look, i) in LOOKS" :key="look" type="button" class="preset" :class="{ active: activeLook === look }"
                  :aria-pressed="activeLook === look" @click="setLook(look)">
            <span class="thumb"><canvas :ref="el => { thumbs[i] = el }" aria-hidden="true"></canvas></span>
            <strong>{{ $t(`studio.style.${look}`) }}</strong>
          </button>
        </div>
        <p class="muted">{{ $t('studio.stylesHint') }}</p>
      </section>

      <!-- Settings -->
      <section class="card settings">
        <div class="settings-head">
          <h2>{{ $t('studio.settings') }}</h2>
          <button type="button" class="tool" @click="resetOptions">{{ $t('studio.reset') }}</button>
        </div>
        <label class="slider main"><span>{{ $t('studio.size') }}</span><span class="value">{{ sizeOf(result) }}</span>
          <input type="range" :min="MIN_STUDIO_SIZE" :max="MAX_STUDIO_SIZE" :value="options.size" @input="set({ size: Number($event.target.value) })">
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
        <fieldset :disabled="options.backgroundMode === 'none'">
          <label class="slider"><span>{{ $t('studio.tolerance') }}</span><span class="value">{{ options.tolerance }}</span>
            <input type="range" min="0" max="100" :value="options.tolerance" @input="set({ tolerance: Number($event.target.value) })">
          </label>
          <label class="checkbox-line"><input type="checkbox" :checked="options.enclosed" @change="set({ enclosed: $event.target.checked })"> {{ $t('studio.enclosed') }}</label>
          <label class="checkbox-line">
            <input type="color" :value="options.background" @input="set({ background: $event.target.value })"> {{ $t('studio.newBackground') }}
          </label>
        </fieldset>

        <hr>
        <details>
          <summary>{{ $t('studio.fine') }}</summary>
          <label v-for="slider in FINE_SLIDERS" :key="slider.id" class="slider">
            <span>{{ $t(`studio.${slider.id}`) }}</span><span class="value">{{ options[slider.id] }}{{ slider.unit }}</span>
            <input type="range" :min="slider.min" :max="slider.max" :value="options[slider.id]" :disabled="slider.id === 'darkShare' && options.colours > 1" @input="set({ [slider.id]: Number($event.target.value) })">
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
// accept: { grid, colors, photo } (colors: fill colours, then the background;
//         photo: the cropped picture as a data URL, to show behind the drawing)
// trace:  { photo, ratio } the picture only, without converting it

import { ref, shallowRef, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  STUDIO_DEFAULTS, WHOLE_PICTURE, MIN_STUDIO_SIZE, MAX_STUDIO_SIZE, MAX_STUDIO_COLOURS,
  STYLE_IDS, convertImage, subjectBox, suggestColours, hasClearBackground, previewPixels, turnPicture, mirrorPicture
} from '@shared/puzzles/imageStudio.js'
import { useHarden } from '../engine/useHarden'
import { drawGrid, drawSource } from './draw'
import { loadPictureFile, cropToUrl } from './loadPicture'

const props = defineProps({
  type: { type: String, required: true },
  visible: { type: Boolean, default: true }
})
const emit = defineEmits(['accept', 'trace', 'close'])
const { t } = useI18n()

const wideScreen = window.innerWidth > 760
// The variants below the preview: every style, and one colour on its own.
const LOOKS = [...STYLE_IDS, 'blackWhite']
const SOURCE_MODES = ['crop', 'pick', 'erase', 'keep']
const FINE_SLIDERS = [
  { id: 'darkShare', min: 20, max: 100, unit: ' %' },
  { id: 'detail', min: 0, max: 100, unit: '' },
  { id: 'specks', min: 0, max: 8, unit: '' }
]
const ADJUST_SLIDERS = [
  { id: 'smooth', min: 0, max: 100 },
  { id: 'brightness', min: -60, max: 60 },
  { id: 'shadows', min: -60, max: 100 },
  { id: 'contrast', min: -60, max: 100 },
  { id: 'saturation', min: -100, max: 100 },
  { id: 'warmth', min: -60, max: 60 }
]
const ADJUST_DEFAULTS = Object.fromEntries(['enhance', ...ADJUST_SLIDERS.map(slider => slider.id)].map(id => [id, STUDIO_DEFAULTS[id]]))

const source = shallowRef(null) // { data, width, height } once a picture is chosen
const options = ref({ ...STUDIO_DEFAULTS })
const result = shallowRef({ grid: [[0]], colors: ['#ffffff'], origins: [] })
const sourceMode = ref('crop')
const showClues = ref(false)
const failed = ref(false)

const hasPicture = computed(() => result.value.grid.some(row => row.some(Boolean)))
const sizeOf = ({ grid }) => t('nonogram.sizeValue', { width: grid[0].length, height: grid.length })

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
  sourcePixels = null
  paintSource()
  clearTimeout(presetTimer)
  presetTimer = setTimeout(paintLook, 250, 0)
}

const optionsOf = look => (look === 'blackWhite'
  ? { colours: 1 }
  : { style: look, colours: options.value.colours > 1 ? options.value.colours : lastColours })
const activeLook = computed(() => (options.value.colours === 1 ? 'blackWhite' : options.value.style))
let lastColours = STUDIO_DEFAULTS.colours // to go back from black and white
watch(() => options.value.colours, (n) => { if (n > 1) lastColours = n })
const setLook = look => set({ ...optionsOf(look), overrides: {} })

// One thumbnail at a time, so a slider can move on in between.
function paintLook (i) {
  if (!thumbs[i]) return
  const picture = convertImage(source.value, { ...options.value, ...optionsOf(LOOKS[i]), overrides: {} })
  drawGrid(thumbs[i], picture, { maxWidth: 96, maxHeight: 84, ratio: cropRatio(), lines: false })
  if (i + 1 < LOOKS.length) presetTimer = setTimeout(paintLook, 0, i + 1)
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

// A quarter turn or a mirror image takes the frame, taps and strokes along.
function rearrange (turned, movePoint, moveCrop) {
  const { crop, picks, strokes } = options.value
  source.value = turned
  set({ crop: moveCrop(crop), picks: picks.map(movePoint), strokes: strokes.map(s => ({ ...s, points: s.points.map(movePoint) })) })
}
const turn = () => rearrange(turnPicture(source.value), p => ({ x: 1 - p.y, y: p.x }), r => ({ x: 1 - r.y - r.h, y: r.x, w: r.h, h: r.w }))
const mirror = () => rearrange(mirrorPicture(source.value), p => ({ x: 1 - p.x, y: p.y }), r => ({ ...r, x: 1 - r.x - r.w }))

const cropToSubject = () => set({ crop: subjectBox(source.value, options.value) })
// Cropped to the subject, with as many colours as suit the picture. A photo
// that fills its frame keeps its background: there is nothing to cut out.
function startOptions (picture) {
  const start = hasClearBackground(picture, STUDIO_DEFAULTS)
    ? { ...STUDIO_DEFAULTS, crop: subjectBox(picture, STUDIO_DEFAULTS) }
    : { ...STUDIO_DEFAULTS, backgroundMode: 'none' }
  return { ...start, colours: suggestColours(picture, start) }
}
const resetOptions = () => set(startOptions(source.value))

// ---------------------------------------------------------------------------
// Pictures
// ---------------------------------------------------------------------------

async function open (picture) {
  source.value = picture
  sourceMode.value = 'crop'
  failed.value = false
  await nextTick() // the canvases appear with the first picture
  set({ ...startOptions(picture), size: options.value.size })
}

async function openFile (file) {
  if (!file) return
  try {
    open(await loadPictureFile(file))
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
// Pointer on the source: the crop frame, tapping background, or the brush that
// rubs out or brings back parts by hand. For the frame, dragging a
// corner resizes the frame, dragging inside moves it, anywhere else draws a
// new one. The puzzle follows once the frame is let go.
// ---------------------------------------------------------------------------

const MIN_CROP = 0.05
const cropDrag = shallowRef(null) // { kind, from, start, crop } while dragging
const cursor = ref('crosshair')
const brush = ref(4) // percent of the picture's longer side
const brushing = computed(() => sourceMode.value === 'erase' || sourceMode.value === 'keep')
const brushAt = shallowRef(null) // the brush under the pointer
let stroke = null // while brushing

function pointOf (event) {
  const box = event.currentTarget.getBoundingClientRect()
  const inside = value => Math.min(0.999, Math.max(0, value))
  return {
    x: inside((event.clientX - box.left) / box.width),
    y: inside((event.clientY - box.top) / box.height),
    // How close to a corner counts as on it.
    reach: { x: (event.pointerType === 'touch' ? 22 : 10) / box.width, y: (event.pointerType === 'touch' ? 22 : 10) / box.height }
  }
}

/** What a press at this point would do: `fixed` is the corner opposite the one grabbed. */
function gripAt ({ x, y, reach }) {
  const { crop } = options.value
  const right = crop.x + crop.w
  const bottom = crop.y + crop.h
  for (const [cx, cy, fx, fy, cursorName] of [
    [crop.x, crop.y, right, bottom, 'nwse-resize'], [right, bottom, crop.x, crop.y, 'nwse-resize'],
    [right, crop.y, crop.x, bottom, 'nesw-resize'], [crop.x, bottom, right, crop.y, 'nesw-resize']
  ]) {
    if (Math.abs(x - cx) < reach.x && Math.abs(y - cy) < reach.y) return { kind: 'draw', from: { x: fx, y: fy }, cursor: cursorName }
  }
  // The whole picture cannot be moved: a drag there draws a frame.
  const movable = crop.w < 0.98 || crop.h < 0.98
  if (movable && x > crop.x && x < right && y > crop.y && y < bottom) return { kind: 'move', from: { x, y }, cursor: 'move' }
  return { kind: 'draw', from: { x, y }, cursor: 'crosshair' }
}

function sourceDown (event) {
  if (event.button) return
  const point = pointOf(event)
  if (sourceMode.value === 'pick') {
    const picks = options.value.backgroundMode === 'pick' ? options.value.picks : []
    set({ backgroundMode: 'pick', picks: [...picks, { x: point.x, y: point.y }] })
    return
  }
  event.currentTarget.setPointerCapture(event.pointerId)
  if (brushing.value) {
    stroke = { keep: sourceMode.value === 'keep', radius: brush.value / 100, points: [{ x: point.x, y: point.y }] }
    set({ strokes: [...options.value.strokes, stroke] })
    return
  }
  cropDrag.value = { ...gripAt(point), start: options.value.crop, crop: null }
}
function sourceMove (event) {
  const point = pointOf(event)
  if (brushing.value) {
    cursor.value = 'none'
    brushAt.value = point
    if (stroke) {
      stroke = { ...stroke, points: [...stroke.points, { x: point.x, y: point.y }] }
      set({ strokes: [...options.value.strokes.slice(0, -1), stroke] })
    } else paintSource()
    return
  }
  const drag = cropDrag.value
  if (!drag) {
    cursor.value = sourceMode.value === 'pick' ? 'crosshair' : gripAt(point).cursor
    return
  }
  const { from, start } = drag
  const crop = drag.kind === 'move'
    ? {
        ...start,
        x: Math.min(1 - start.w, Math.max(0, start.x + point.x - from.x)),
        y: Math.min(1 - start.h, Math.max(0, start.y + point.y - from.y))
      }
    : { x: Math.min(from.x, point.x), y: Math.min(from.y, point.y), w: Math.abs(from.x - point.x), h: Math.abs(from.y - point.y) }
  cropDrag.value = { ...drag, crop }
  paintSource()
}
function cancelDrag () {
  stroke = null
  cropDrag.value = null
  paintSource()
}
function sourceUp () {
  stroke = null
  const crop = cropDrag.value?.crop
  cropDrag.value = null
  if (crop && crop.w >= MIN_CROP && crop.h >= MIN_CROP) set({ crop })
  else if (crop) paintSource() // too small, back to the old frame
}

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

function cropRatio () {
  const { crop } = options.value
  return source.value ? (crop.w * source.value.width) / (crop.h * source.value.height) : 0
}

function paintGrid () {
  if (!stage.value?.clientWidth) return // hidden
  drawGrid(gridCanvas.value, { grid: harden.live.value?.grid || result.value.grid, colors: result.value.colors }, {
    maxWidth: stage.value.clientWidth,
    maxHeight: stage.value.clientHeight,
    ratio: cropRatio(),
    clues: showClues.value,
    marks: analysis.value.status === 'ambiguous' ? analysis.value.cells : []
  })
}
let sourcePixels = null // kept while only the crop frame moves

function paintSource () {
  const room = sourceCanvas.value?.parentElement.clientWidth
  if (!room || !source.value) return
  const { width, height } = source.value
  const scale = Math.min((room - 30) / width, 320 / height)
  const w = Math.max(1, Math.round(width * scale))
  const h = Math.max(1, Math.round(height * scale))
  if (sourcePixels?.width !== w || sourcePixels.height !== h) {
    sourcePixels = { data: previewPixels(source.value, options.value, w, h), width: w, height: h }
  }
  drawSource(sourceCanvas.value, sourcePixels.data, w, h, {
    ...options.value,
    crop: cropDrag.value?.crop || options.value.crop,
    brush: brushing.value && brushAt.value ? { ...brushAt.value, radius: brush.value / 100, keep: sourceMode.value === 'keep' } : null
  })
}
watch([analysis, showClues, harden.live], paintGrid)

let resizeObserver = null
onMounted(() => {
  resizeObserver = new ResizeObserver(() => { paintGrid(); paintSource() })
  window.addEventListener('paste', onPaste)
})
watch(stage, (el) => { if (el) resizeObserver.observe(el) }, { flush: 'post' })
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
  emit('accept', { grid: grid.map(row => [...row]), colors: [...colors], photo: cropToUrl(source.value, options.value.crop) })
}
function trace () {
  harden.cancel()
  emit('trace', { photo: cropToUrl(source.value, options.value.crop), ratio: cropRatio() })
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

.failed { margin-bottom: 10px; }

.dropzone {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 420px;
  padding: 24px;
  border: 2px dashed var(--lv-border-strong, #d1d5db);
  border-radius: 14px;
  background: var(--lv-surface, #ffffff);
  color: var(--lv-text, #374151);
  text-align: center;

  ion-icon { font-size: 52px; color: var(--lv-muted, #6b7280); }
  &:hover { border-color: #7957d5; }
}

.mode-hint { min-height: 4.5em; }

.source-modes { display: grid; grid-template-columns: 1fr 1fr; }

.brush-row {
  display: flex;
  align-items: end;
  gap: 8px;

  .slider { flex: 1; }
}

.adjust {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 6px 16px;
}

fieldset {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: none;

  &:disabled { opacity: 0.45; }
}

.choose, .dropzone {
  position: relative;

  input { position: absolute; inset: 0; opacity: 0; cursor: pointer; font-size: 0; }
  &:focus-within { outline: 3px solid var(--accent); outline-offset: 2px; }
}

.source-canvas {
  align-self: center;
  max-width: 100%;
  touch-action: none;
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

  // Two lines for the longest text, so the variants below stay put.
  .status {
    flex-basis: 100%;
    min-height: 3em;
    line-height: 1.5;
    font-weight: 600;

    @media (max-width: 760px) { min-height: 6em; }
  }
  .ok { color: var(--lv-success-text, #15803d); }
  .bad { color: var(--lv-danger-text, #b91c1c); }
  .checkbox-line { margin: 0; }
}

.presets {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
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

  strong { font-size: 13px; }
  &:hover { border-color: #7957d5; }
  &.active { border-color: #7957d5; box-shadow: inset 0 0 0 1px #7957d5; }
}

.presets + .muted { margin-top: 8px; }

.thumb { height: 86px; display: flex; align-items: center; }

.source { input:disabled { opacity: 0.45; } }

.settings-head { display: flex; justify-content: space-between; align-items: center; h2 { margin: 0; } }

.settings h3 { font-size: 0.95rem; font-weight: 600; }

hr { width: 100%; margin: 4px 0; height: 1px; background: var(--lv-border, #e3e6ea); }

.slider {
  display: grid;
  grid-template-columns: 1fr auto;
  font-size: 14px;

  &.main span:first-child { font-weight: 600; }
  .value { font-variant-numeric: tabular-nums; }
  input { grid-column: 1 / -1; min-width: 0; width: 100%; height: 28px; margin: 0; accent-color: #7957d5; }
}

// One row for all eight colours.
.palette-row {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 5px;
  min-height: 34px;

  input[type='color'] { width: 100%; }
}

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
  // Browsers do not pass the inherited box-sizing on inside <details>.
  > * { box-sizing: border-box; }
  summary { cursor: pointer; font-size: 14px; font-weight: 600; margin-bottom: 8px; }
  .slider { margin-bottom: 6px; }
}
</style>
