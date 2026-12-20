<template>
  <div ref="root" class="mosaic" :class="{ 'is-done': done }">
    <!-- Overview: the whole picture, tile by tile -->
    <template v-if="openIndex === null">
      <div class="mosaic-head">
        <div class="mosaic-count">
          <strong>{{ t('mosaic.progress', { solved: solvedCount, total: playable.length }) }}</strong>
          <div class="bar" role="progressbar" :aria-valuenow="solvedCount" :aria-valuemin="0" :aria-valuemax="playable.length">
            <div class="bar-fill" :style="{ width: `${(solvedCount / Math.max(1, playable.length)) * 100}%` }"></div>
          </div>
        </div>
        <div class="mosaic-side">
          <span v-if="timerShown && totalSeconds" class="mosaic-time" :title="t('mosaic.totalTime')">
            <ion-icon name="time-outline"></ion-icon>{{ formatTime(totalSeconds) }}
          </span>
          <button v-if="!done && nextOpen !== null" class="button is-primary is-small" @click="openTile(nextOpen)">
            {{ started ? t('mosaic.continue') : t('mosaic.start') }}
          </button>
          <button v-if="!done && started" class="button is-small" :title="t('mosaic.restartTitle')" @click="restartAll">
            <ion-icon name="refresh-outline"></ion-icon>
          </button>
        </div>
      </div>

      <p v-if="message" class="mosaic-message" :class="message.kind" role="status">{{ message.text }}</p>

      <div ref="area" class="mosaic-area">
        <svg class="mosaic-svg" :width="width * px + 1" :height="height * px + 1" role="group" :aria-label="t('mosaic.overview')">
          <g v-for="tile in tiles" :key="tile.index" class="tile" :class="tileClass(tile)"
             :role="done || isSolved(tile.index) ? null : 'button'" :tabindex="done || isSolved(tile.index) ? null : 0"
             :aria-label="tileLabel(tile)"
             @click="pickTile(tile.index)" @keydown.enter.prevent="pickTile(tile.index)" @keydown.space.prevent="pickTile(tile.index)">
            <title>{{ tileLabel(tile) }}</title>
            <rect class="tile-bg" :x="tile.x * px" :y="tile.y * px" :width="tile.width * px" :height="tile.height * px"
                  :style="isSolved(tile.index) ? { fill: backgroundOf(tile.index) } : null" />
            <path v-for="layer in tileLayers[tile.index]" :key="layer.colour" :d="layer.d" :fill="layer.colour"
                  :class="{ partial: !isSolved(tile.index) }" />
            <text v-if="!isSolved(tile.index) && labelShown" class="tile-number"
                  :x="(tile.x + tile.width / 2) * px" :y="(tile.y + tile.height / 2) * px">{{ numberOf(tile.index) }}</text>
          </g>
          <path v-if="!done" :d="tileBorders" class="tile-borders" />
        </svg>
      </div>

      <p v-if="!done" class="help">{{ t('mosaic.help') }}</p>
      <p v-else class="solved-note">{{ t('mosaic.solved', { time: formatTime(totalSeconds) }) }}</p>
    </template>

    <!-- One tile -->
    <template v-else>
      <div class="tile-head">
        <button class="button is-small" @click="closeTile">
          <ion-icon name="grid-outline"></ion-icon><span>{{ t('mosaic.back') }}</span>
        </button>
        <div class="tile-title">
          <strong>{{ t('mosaic.tileN', { n: numberOf(openIndex), total: playable.length }) }}</strong>
          <span class="muted">{{ t('mosaic.position', { column: openTileInfo.column + 1, row: openTileInfo.row + 1 }) }}</span>
        </div>
        <div class="tile-nav">
          <button class="tool" :title="t('mosaic.previous')" :disabled="neighbour(-1) === null" @click="openTile(neighbour(-1))">
            <ion-icon name="chevron-back-outline"></ion-icon>
          </button>
          <button class="tool" :title="t('mosaic.next')" :disabled="neighbour(1) === null" @click="openTile(neighbour(1))">
            <ion-icon name="chevron-forward-outline"></ion-icon>
          </button>
        </div>
        <svg class="minimap" :width="width * miniPx + 1" :height="height * miniPx + 1" :aria-label="t('mosaic.overview')" role="img">
          <rect v-for="tile in tiles" :key="tile.index" class="mini-tile"
                :class="{ solved: isSolved(tile.index), empty: isEmptyTile(tile.index), current: tile.index === openIndex }"
                :x="tile.x * miniPx + 0.5" :y="tile.y * miniPx + 0.5" :width="tile.width * miniPx - 1" :height="tile.height * miniPx - 1"
                @click="isEmptyTile(tile.index) || openTile(tile.index)" />
        </svg>
      </div>

      <div v-if="tileJustSolved" class="tile-solved" role="status">
        <ion-icon name="checkmark-circle-outline"></ion-icon>
        <span>{{ done ? t('mosaic.lastTileSolved') : t('mosaic.tileSolved', { left: playable.length - solvedCount }) }}</span>
        <button v-if="!done && nextOpen !== null" class="button is-primary is-small" @click="openTile(nextOpen)">
          {{ t('mosaic.nextOpen') }}<ion-icon name="arrow-forward-outline"></ion-icon>
        </button>
        <button class="button is-small" @click="closeTile">{{ done ? t('mosaic.showPicture') : t('mosaic.back') }}</button>
      </div>
      <p v-else-if="isSolved(openIndex)" class="tile-solved muted">
        <ion-icon name="checkmark-circle-outline"></ion-icon>{{ t('mosaic.alreadySolved') }}
      </p>

      <component
        :is="tileBoard"
        v-if="!isSolved(openIndex) || tileJustSolved"
        :key="tileId(openIndex)"
        :puzzle="openPuzzle"
        :submit="submitTile"
        :assist-request="type === 'linelog' ? assistTile : undefined"
        @solved="tileJustSolved = true"
      />
      <svg v-else class="solved-tile" :width="openTileInfo.width * solvedPx" :height="openTileInfo.height * solvedPx">
        <rect :width="openTileInfo.width * solvedPx" :height="openTileInfo.height * solvedPx" :fill="backgroundOf(openIndex)" />
        <path v-for="layer in layersOf(gridOf(openIndex), solvedPx, colorsOf(openIndex))" :key="layer.colour" :d="layer.d" :fill="layer.colour" />
      </svg>
    </template>
  </div>
</template>

<script setup>
// A mosaic puzzle (shared/puzzles/tiles.js): one big picture cut into tiles,
// each solved on its own with the type's normal board. The overview shows
// the picture as far as it is solved; a click opens a tile.
//
// Saved game (localStorage logivilia:<type>:<id>, mirrored to the server by
// ../engine/progress.js like every board's):
//   { mosaic: true, w, h, tileCount, solved: { [index]: { rows, seconds, assisted } },
//     tiles: { [index]: <the tile board's own save> }, elapsed, assisted }
// rows: the solved tile, one string per row, one base-36 digit per cell.
// Each tile board saves itself under logivilia:<type>:<id>-t<index> (local
// only); the mosaic copies those saves into its own, so a game continues on
// another device too.
//
// When the last tile is solved, the whole picture is submitted as the
// answer (PuzzlePage), with the summed time of all tiles.
//
// A nonogram tile may have its own background colour (tileClues[i].background,
// see tiles.js): the tile board then plays with the tile's palette
// (tileClues[i].colors), and tile grids here (saves, `solved`) are in the
// tile's encoding. Only the submitted picture is turned back into the puzzle's.

import { ref, computed, watch, onMounted, onBeforeUnmount, onUnmounted, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { tileSize, tileLayout, sliceGrid, joinTiles, swapBackground } from '@shared/puzzles/tiles.js'
import NonogramBoard from '../nonogram/NonogramBoard.vue'
import LinelogBoard from '../linelog/LinelogBoard.vue'
import PuzzleService from '@/services/PuzzleService'
import { useMainStore } from '@/store/store'
import { showTimer } from '@/settings/account'
import { readProgress, saveProgress, clearProgress, restoreProgress, formatTime } from '../engine/progress'

const props = defineProps({
  puzzle: { type: Object, required: true },
  submit: { type: Function, required: true },
  // { solved } once an answer given offline was checked (see PuzzlePage).
  offlineResult: { type: Object, default: null }
})
const emit = defineEmits(['solved'])
const { t } = useI18n()

const BOARDS = { nonogram: NonogramBoard, linelog: LinelogBoard }
const type = computed(() => props.puzzle.type)
const tileBoard = computed(() => BOARDS[type.value])
const width = computed(() => Number(props.puzzle.width))
const height = computed(() => Number(props.puzzle.height))
const tiles = computed(() => tileLayout(width.value, height.value, tileSize(props.puzzle)))
// A tile's palette (fill colours, then background) and stored background value.
const colorsOf = index => props.puzzle.tileClues?.[index]?.colors || props.puzzle.colors
const backgroundOf = index => { const colors = colorsOf(index); return colors[colors.length - 1] }
const backgroundValueOf = index => Number(props.puzzle.tileClues?.[index]?.background) || 0
const timerShown = computed(() => showTimer(useMainStore()))

const tileId = index => `${props.puzzle.id}-t${index}`

// ---------------------------------------------------------------------------
// Tiles as puzzles of their own
// ---------------------------------------------------------------------------

const numbers = computed(() => (props.puzzle.information || []).map(row => row.map(Number)))

function tilePuzzle (index) {
  const tile = tiles.value[index]
  const base = {
    id: tileId(index),
    type: type.value,
    name: props.puzzle.name,
    width: tile.width,
    height: tile.height,
    numColor: props.puzzle.numColor,
    colors: colorsOf(index)
  }
  if (type.value === 'nonogram') {
    const clues = props.puzzle.tileClues?.[index] || { rowClues: [], columnClues: [] }
    return { ...base, rowClues: clues.rowClues, columnClues: clues.columnClues }
  }
  return {
    ...base,
    information: sliceGrid(props.puzzle.information || [], tile),
    informationColors: sliceGrid(props.puzzle.informationColors || [], tile)
  }
}

// A tile without anything to draw needs no solving: it counts as solved.
function isEmptyTile (index) {
  if (type.value === 'nonogram') {
    const clues = props.puzzle.tileClues?.[index]
    return !clues || clues.rowClues.every(line => line.length === 0)
  }
  return sliceGrid(numbers.value, tiles.value[index]).every(row => row.every(n => n === 0))
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const solved = ref({})
// Copies of the tile boards' saves (refreshed from localStorage).
const tileSaves = ref({})
const openIndex = ref(null)
const tileJustSolved = ref(false)
const done = ref(false)
const message = ref(null)

const encodeRows = grid => grid.map(row => row.map(v => Number(v).toString(36)).join(''))
const decodeRows = rows => rows.map(row => [...row].map(c => parseInt(c, 36)))

const isSolved = index => Boolean(solved.value[index]) || isEmptyTile(index)
const gridOf = (index) => {
  const entry = solved.value[index]
  if (entry) return decodeRows(entry.rows)
  const tile = tiles.value[index]
  return Array.from({ length: tile.height }, () => new Array(tile.width).fill(0))
}
// Tiles with something to solve; empty ones are neither counted nor numbered.
const playable = computed(() => tiles.value.filter(tile => !isEmptyTile(tile.index)).map(tile => tile.index))
const numberOf = index => playable.value.indexOf(index) + 1
// The playable tile before (-1) or after (+1) the open one, or null.
const neighbour = (step) => {
  const at = playable.value.indexOf(openIndex.value)
  const index = playable.value[at + step]
  return at === -1 || index === undefined ? null : index
}
const solvedCount = computed(() => playable.value.filter(index => solved.value[index]).length)
const started = computed(() => Object.keys(solved.value).length > 0 || Object.keys(tileSaves.value).length > 0)
const totalSeconds = computed(() =>
  Object.values(solved.value).reduce((sum, entry) => sum + (Number(entry.seconds) || 0), 0) +
  Object.entries(tileSaves.value).reduce((sum, [index, save]) => sum + (solved.value[index] ? 0 : Number(save.elapsed) || 0), 0))
const assisted = computed(() => Object.values(solved.value).some(entry => entry.assisted) ||
  Object.values(tileSaves.value).some(save => save.assisted))

// The first open tile after the current one (wrapping round), else null.
const nextOpen = computed(() => {
  const count = tiles.value.length
  const from = openIndex.value === null ? -1 : openIndex.value
  for (let step = 1; step <= count; step++) {
    const index = (from + step + count) % count
    if (!isSolved(index)) return index
  }
  return null
})

const openTileInfo = computed(() => tiles.value[openIndex.value])
const openPuzzle = computed(() => (openIndex.value === null ? null : tilePuzzle(openIndex.value)))

// ---------------------------------------------------------------------------
// Saving: the mosaic's own save holds the tile boards' saves too
// ---------------------------------------------------------------------------

function readTileSaves () {
  const saves = {}
  tiles.value.forEach(tile => {
    if (solved.value[tile.index]) return
    const save = readProgress(type.value, tileId(tile.index))
    if (save) saves[tile.index] = save
  })
  return saves
}

let lastSaved = ''
function save () {
  if (done.value) return
  tileSaves.value = readTileSaves()
  if (!started.value) return
  const state = {
    mosaic: true,
    w: width.value,
    h: height.value,
    tileCount: tiles.value.length,
    solved: solved.value,
    tiles: tileSaves.value,
    elapsed: totalSeconds.value,
    assisted: assisted.value
  }
  const json = JSON.stringify(state)
  if (json === lastSaved) return
  lastSaved = json
  saveProgress(type.value, props.puzzle.id, state)
}

function clearAll () {
  clearProgress(type.value, props.puzzle.id)
  tiles.value.forEach(tile => clearProgress(type.value, tileId(tile.index)))
  lastSaved = ''
}

function load () {
  const saved = readProgress(type.value, props.puzzle.id)
  solved.value = {}
  if (saved && saved.mosaic && saved.w === width.value && saved.h === height.value && saved.tileCount === tiles.value.length) {
    for (const [index, entry] of Object.entries(saved.solved || {})) {
      const tile = tiles.value[index]
      if (tile && entry && Array.isArray(entry.rows) && entry.rows.length === tile.height) solved.value[index] = entry
    }
    // A tile's game from the mosaic's save wins when it is newer (e.g.
    // played on another device).
    for (const [index, tileSave] of Object.entries(saved.tiles || {})) {
      if (!tiles.value[index] || solved.value[index] || !tileSave || typeof tileSave !== 'object') continue
      const local = readProgress(type.value, tileId(index))
      if (!local || (Number(local.savedAt) || 0) < (Number(tileSave.savedAt) || 0)) restoreProgress(type.value, tileId(index), tileSave)
    }
  }
  tileSaves.value = readTileSaves()
  lastSaved = ''
  done.value = false
  message.value = null
  openIndex.value = null
}
watch(() => props.puzzle, () => { load(); nextTick(fitToScreen) }, { immediate: true })

// ---------------------------------------------------------------------------
// Playing
// ---------------------------------------------------------------------------

function openTile (index) {
  if (done.value || index === null || index < 0 || index >= tiles.value.length) return
  save()
  tileJustSolved.value = false
  openIndex.value = index
  nextTick(() => window.scrollTo({ top: Math.max(0, (rootTop() ?? 0) - 12), behavior: 'smooth' }))
}

// From the overview only open tiles can be picked.
const pickTile = index => { if (!isSolved(index)) openTile(index) }

function closeTile () {
  save()
  openIndex.value = null
  tileJustSolved.value = false
  nextTick(fitToScreen)
}

// The tile board's answer. Every tile is unique on its own (checked when the
// puzzle was saved), so a nonogram tile matching its clues or a linelog tile
// with every number joined is the tile of the picture.
async function submitTile (answer, { seconds = 0, assisted: helped = false } = {}) {
  const index = openIndex.value
  if (index === null) return false
  // Before `solved` changes: the board stays until the player moves on (a
  // linelog board says "solved" only after this returns).
  tileJustSolved.value = true
  solved.value ={ ...solved.value, [index]: { rows: encodeRows(answer), seconds: Number(seconds) || 0, assisted: Boolean(helped) } }
  clearProgress(type.value, tileId(index))
  if (tiles.value.every(tile => isSolved(tile.index))) {
    finishAll()
  } else {
    save()
  }
  return true
}

function assistTile (kind, state) {
  return PuzzleService.assist(props.puzzle.id, kind, { ...state, tile: openIndex.value })
}

const fullPicture = () => joinTiles(width.value, height.value, tiles.value,
  Object.fromEntries(tiles.value.map(tile => [tile.index, swapBackground(gridOf(tile.index), backgroundValueOf(tile.index))])))

let finishing = false
async function finishAll () {
  if (finishing || done.value) return
  finishing = true
  tileSaves.value = {}
  const seconds = totalSeconds.value
  const helped = assisted.value
  // A nonogram is proven by its clues; a linelog is checked by the server.
  if (type.value === 'nonogram') {
    complete()
    props.submit(fullPicture(), { seconds, verified: true, assisted: helped })
  } else {
    save()
    const result = await props.submit(fullPicture(), { seconds, assisted: helped })
    if (result === true) complete()
    else if (result === 'offline') message.value = { kind: 'info', text: t('puzzle.offlineCheckLater') }
    else message.value = { kind: 'error', text: t('mosaic.wrongPicture') }
  }
  finishing = false
}

function complete () {
  done.value = true
  message.value = null
  clearAll()
  emit('solved')
}

watch(() => props.offlineResult, (result) => {
  if (!result || done.value) return
  if (result.solved) complete()
  else message.value = { kind: 'error', text: t('mosaic.wrongPicture') }
})

function restartAll () {
  if (!window.confirm(t('mosaic.restartConfirm'))) return
  clearAll()
  solved.value = {}
  tileSaves.value = {}
  message.value = null
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

const root = ref(null)
const area = ref(null)
const rootTop = () => area.value?.getBoundingClientRect().top + window.scrollY
const px = ref(8)
const miniPx = computed(() => Math.max(1, Math.min(4, Math.floor(110 / Math.max(width.value, height.value)))))
const solvedPx = computed(() => Math.max(6, Math.min(24, Math.floor(480 / Math.max(openTileInfo.value?.width || 1, openTileInfo.value?.height || 1)))))
const labelShown = computed(() => Math.min(...tiles.value.map(tile => Math.min(tile.width, tile.height))) * px.value >= 22)

// One SVG path per colour: a rectangle per cell is too many elements for a
// 100 x 100 picture.
function layersOf (grid, size, colors, offsetX = 0, offsetY = 0) {
  const byColour = new Map()
  grid.forEach((row, y) => row.forEach((value, x) => {
    if (!(value > 0)) return
    const colour = colors[value - 1] || '#000000'
    byColour.set(colour, (byColour.get(colour) || '') + `M${(offsetX + x) * size} ${(offsetY + y) * size}h${size}v${size}h-${size}z`)
  }))
  return [...byColour].map(([colour, d]) => ({ colour, d }))
}

// What a started tile looks like so far, in the tile's encoding.
function partialGrid (index) {
  const tile = tiles.value[index]
  const save = tileSaves.value[index]
  const grid = Array.from({ length: tile.height }, () => new Array(tile.width).fill(0))
  if (!save) return grid
  if (type.value === 'nonogram' && Array.isArray(save.cells)) {
    save.cells.forEach((value, i) => {
      const y = Math.floor(i / tile.width)
      if (value > 0 && grid[y]) grid[y][i % tile.width] = value
    })
  } else if (Array.isArray(save.paths)) {
    for (const path of save.paths) {
      for (const [x, y] of path.cells || []) if (grid[y] && x < tile.width) grid[y][x] = Number(path.color) + 1
    }
  }
  return grid
}

const tileLayers = computed(() => tiles.value.map(tile =>
  layersOf(solved.value[tile.index] ? gridOf(tile.index) : partialGrid(tile.index), px.value, colorsOf(tile.index), tile.x, tile.y)))

const tileBorders = computed(() => {
  const size = tileSize(props.puzzle)
  let d = ''
  for (let x = 0; x <= width.value; x += size.width) d += `M${x * px.value + 0.5} 0V${height.value * px.value} `
  for (let y = 0; y <= height.value; y += size.height) d += `M0 ${y * px.value + 0.5}H${width.value * px.value} `
  return `${d}M${width.value * px.value + 0.5} 0V${height.value * px.value} M0 ${height.value * px.value + 0.5}H${width.value * px.value}`
})

const tileClass = tile => ({
  solved: isSolved(tile.index),
  started: !isSolved(tile.index) && Boolean(tileSaves.value[tile.index])
})
const tileLabel = (tile) => {
  if (isEmptyTile(tile.index)) return t('mosaic.emptyTile')
  const where = t('mosaic.tileN', { n: numberOf(tile.index), total: playable.value.length })
  if (isSolved(tile.index)) return `${where} · ${t('mosaic.solvedShort')}`
  return tileSaves.value[tile.index] ? `${where} · ${t('mosaic.startedShort')}` : where
}

function fitToScreen () {
  const available = (area.value?.clientWidth || root.value?.clientWidth || window.innerWidth) - 4
  const byHeight = Math.floor((window.innerHeight - 220) / height.value)
  px.value = Math.max(3, Math.min(24, Math.floor(available / width.value), Math.max(byHeight, 8)))
}

// While a tile is open, its board saves itself every few seconds; copy that
// into the mosaic's save now and then.
let timer = null
const onResize = () => { if (openIndex.value === null) fitToScreen() }
onMounted(() => {
  fitToScreen()
  window.addEventListener('resize', onResize)
  timer = window.setInterval(() => { if (openIndex.value !== null) save() }, 5000)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  window.clearInterval(timer)
})
// After the open tile board's own last save (children unmount first).
onUnmounted(() => save())
</script>

<style lang="scss" scoped>
.mosaic {
  --tile-open: #eef0f3;
  --tile-hover: #e1eafd;
  --tile-line: #ffffff;
  --accent: #2563eb;
}

[data-theme='dark'] .mosaic {
  --tile-open: #2a2a4a;
  --tile-hover: #2c3766;
  --tile-line: #15152b;
  --accent: #6d8ff5;
}

.mosaic-head, .tile-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  margin-bottom: 12px;
}

.mosaic-count {
  flex: 1 1 220px;
  max-width: 420px;

  strong { display: block; margin-bottom: 6px; }
}

.bar {
  height: 8px;
  background: var(--tile-open);
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  background: var(--accent);
  transition: width 0.3s ease;
}

.mosaic-side {
  display: flex;
  align-items: center;
  gap: 8px;
}

.mosaic-time {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-variant-numeric: tabular-nums;
  color: var(--lv-muted, #4b5563);
}

.button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.mosaic-message {
  margin-bottom: 10px;

  &.error { color: var(--lv-danger-text, #b91c1c); }
  &.info { color: var(--lv-muted, #4b5563); }
}

.mosaic-area {
  display: flex;
  justify-content: center;
  overflow-x: auto;
}

.mosaic-svg {
  display: block;
  font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
}

.tile {
  cursor: pointer;
  outline: none;

  .tile-bg { fill: var(--tile-open); transition: fill 0.12s ease; }
  .partial { opacity: 0.4; }

  &:hover .tile-bg, &:focus-visible .tile-bg { fill: var(--tile-hover); }
  &:focus-visible .tile-bg { stroke: var(--accent); stroke-width: 3; }

  &.solved { cursor: default; }
}

.tile-number {
  font-size: 13px;
  font-weight: 600;
  fill: var(--lv-muted, #6b7280);
  text-anchor: middle;
  dominant-baseline: middle;
  pointer-events: none;
}

.tile-borders {
  stroke: var(--tile-line);
  stroke-width: 2;
  fill: none;
  pointer-events: none;
}

.help, .solved-note {
  margin-top: 10px;
  text-align: center;
  color: var(--lv-muted, #6b7280);
  font-size: 14px;
}

.solved-note { color: var(--lv-success-text, #2e7d32); }

.tile-title {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;

  .muted { font-size: 13px; color: var(--lv-muted, #6b7280); }
}

.tile-nav {
  display: flex;
  gap: 4px;
}

.tool {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--lv-border, #e3e6ea);
  border-radius: 8px;
  background: var(--lv-surface, #ffffff);
  color: var(--lv-text, #374151);
  cursor: pointer;
  font-size: 18px;

  &:disabled { opacity: 0.4; cursor: default; }
}

.minimap {
  flex: 0 0 auto;

  .mini-tile {
    fill: var(--tile-open);
    stroke: var(--lv-border, #d5d9df);
    stroke-width: 0.5;
    cursor: pointer;

    &.solved { fill: var(--lv-success-soft, #bbf7d0); }
    &.empty { fill: none; cursor: default; }
    &.current { fill: var(--accent); }
  }
}

.tile-solved {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-bottom: 12px;
  padding: 10px 12px;
  background: var(--lv-success-soft, #dcfce7);
  color: var(--lv-success-text, #166534);

  > ion-icon { font-size: 20px; }

  &.muted {
    background: none;
    padding: 0;
    color: var(--lv-muted, #6b7280);
  }
}

.solved-tile {
  display: block;
  margin: 0 auto;
}
</style>
