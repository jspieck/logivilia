<template>
  <section class="card mosaic-settings">
    <h2>{{ $t('mosaic.editor.title') }}</h2>
    <label class="checkbox-line">
      <input type="checkbox" :checked="mosaic.enabled.value" @change="onToggle($event.target.checked)">
      {{ $t('mosaic.editor.enable') }}
    </label>
    <p class="muted">{{ type === 'linelog' ? $t('mosaic.editor.textLinelog') : $t('mosaic.editor.text') }}</p>
    <template v-if="mosaic.enabled.value">
      <div class="size-row">
        <label class="field-label">{{ $t('mosaic.editor.tileWidth') }}
          <input :value="mosaic.input.value.width" class="input" type="number"
                 :min="mosaic.MIN_TILE" :max="mosaic.MAX_TILE" @change="onInput('width', $event.target.value)">
        </label>
        <label class="field-label">{{ $t('mosaic.editor.tileHeight') }}
          <input :value="mosaic.input.value.height" class="input" type="number"
                 :min="mosaic.MIN_TILE" :max="mosaic.MAX_TILE" @change="onInput('height', $event.target.value)">
        </label>
      </div>
      <p v-if="mosaic.problem.value === 'tooFew'" class="error-text">{{ $t('mosaic.editor.tooFew') }}</p>
      <p v-else-if="mosaic.problem.value === 'tooMany'" class="error-text">{{ $t('mosaic.editor.tooMany', { max: mosaic.MAX_TILES }) }}</p>
      <p v-else class="muted">
        {{ $t('mosaic.editor.count', { n: mosaic.count.value, columns: mosaic.grid.value.columns, rows: mosaic.grid.value.rows }) }}
      </p>

      <!-- Nonograms: a background colour per tile -->
      <template v-if="type === 'nonogram' && !mosaic.problem.value">
        <h3 class="bg-title">{{ $t('mosaic.editor.backgroundsTitle') }}</h3>
        <p class="muted">{{ $t('mosaic.editor.backgroundsText') }}</p>
        <div class="bg-map" :style="{ gridTemplateColumns: `repeat(${mosaic.grid.value.columns}, ${mapCell}px)` }">
          <button v-for="tile in mosaic.tiles.value" :key="tile.index" type="button" class="bg-tile"
                  :class="{ picked: picked === tile.index, manual: tile.index in mosaic.overrides.value }"
                  :style="{ backgroundColor: colourOf(backgroundOf(tile.index)), width: `${mapCell}px`, height: `${mapCell}px` }"
                  :title="$t('mosaic.editor.tileBackground', { n: tile.index + 1 })"
                  :aria-label="$t('mosaic.editor.tileBackground', { n: tile.index + 1 })"
                  :aria-pressed="picked === tile.index"
                  @click="picked = picked === tile.index ? null : tile.index"><span v-if="mapCell >= 26">{{ tile.index + 1 }}</span></button>
        </div>
        <div v-if="picked !== null && picked < mosaic.tiles.value.length" class="bg-pick">
          <span class="muted">{{ $t('mosaic.editor.tileBackground', { n: picked + 1 }) }}</span>
          <div class="bg-swatches">
            <button type="button" class="button is-small" :class="{ 'is-selected': !(picked in mosaic.overrides.value) }"
                    @click="setBackground(null)">{{ mosaic.ownBackgrounds.value ? $t('mosaic.editor.automatic') : $t('mosaic.editor.likePicture') }}</button>
            <!-- Only the colours that occur in this tile (and the picture's background). -->
            <button v-for="value in tileColours(picked)" :key="value" type="button" class="bg-swatch"
                    :class="{ active: picked in mosaic.overrides.value && backgroundOf(picked) === value }"
                    :style="{ backgroundColor: colourOf(value) }"
                    :title="colourOf(value)" :aria-label="colourOf(value)" @click="setBackground(value)"></button>
          </div>
        </div>
        <label class="checkbox-line own-bg">
          <input type="checkbox" :checked="mosaic.ownBackgrounds.value" @change="onOwnBackgrounds($event.target.checked)">
          {{ $t('mosaic.editor.ownBackgrounds') }}
        </label>
        <p class="muted">{{ $t('mosaic.editor.ownBackgroundsText') }}</p>
      </template>
    </template>
  </section>
</template>

<script setup>
// Side-panel card of the nonogram and linelog editors: cut the picture into
// tiles (a mosaic, see ./useMosaicSettings.js). Emits `change` after every
// change, so the editor saves its draft and checks the puzzle again.
// Nonograms: `colors` (fills, then background) and `backgrounds` (each
// tile's stored background value, or null) show and change the background
// colour of every tile.
import { ref, computed } from 'vue'
import { sliceGrid } from '@shared/puzzles/tiles.js'

const props = defineProps({
  mosaic: { type: Object, required: true },
  type: { type: String, required: true },
  colors: { type: Array, default: () => [] },
  backgrounds: { type: Array, default: null },
  // The picture (rows of stored values), for the colours of each tile.
  grid: { type: Array, default: () => [] }
})
const emit = defineEmits(['change'])
const picked = ref(null)

// Stored value -> colour: 0 is the background (last), k is colors[k - 1].
const colourOf = value => (value === 0 ? props.colors[props.colors.length - 1] : props.colors[value - 1])

// Tiles without own backgrounds all have the picture's (0).
const backgroundOf = index => (props.backgrounds ? props.backgrounds[index] : 0)
// Bigger squares (with numbers) when there are few tiles.
const mapCell = computed(() => (props.mosaic.grid.value.columns <= 8 ? 30 : 22))

/** Stored values occurring in a tile, the picture's background (0) first. */
function tileColours (index) {
  const tile = props.mosaic.tiles.value[index]
  const used = new Set([0])
  if (tile) for (const row of sliceGrid(props.grid, tile)) for (const value of row) used.add(value)
  return [...used].filter(v => v < props.colors.length).sort((a, b) => a - b)
}

function onToggle (on) {
  props.mosaic.toggle(on)
  emit('change')
}

function onInput (side, value) {
  props.mosaic.setInput({ [side]: value })
  picked.value = null
  emit('change')
}

function onOwnBackgrounds (on) {
  props.mosaic.setOwnBackgrounds(on)
  emit('change')
}

function setBackground (value) {
  props.mosaic.setOverride(picked.value, value)
  emit('change')
}
</script>

<style lang="scss" scoped>
@import '../engine/editor.scss';

.mosaic-settings .muted { margin-top: 4px; }

.own-bg { margin-top: 14px; }

.bg-title {
  margin-top: 16px;
  font-size: 0.95rem;
  font-weight: 600;
}

.bg-map {
  display: grid;
  gap: 3px;
  margin-top: 8px;
}

.bg-tile {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid #0003;
  cursor: pointer;

  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.7rem;
  font-weight: 600;
  color: #0009;
  text-shadow: 0 0 2px #fff;

  &.manual { box-shadow: inset 0 0 0 2px #fff, inset 0 0 0 3px #0006; }
  &.picked { outline: 2px solid var(--lv-accent, #2563eb); outline-offset: 1px; }
}

.bg-pick {
  margin-top: 10px;

  .muted { display: block; margin-bottom: 6px; }
}

.bg-swatches {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.bg-swatch {
  width: 26px;
  height: 26px;
  padding: 0;
  border: 1px solid #0003;
  cursor: pointer;

  &.active { outline: 2px solid var(--lv-accent, #2563eb); outline-offset: 1px; }
}
</style>
