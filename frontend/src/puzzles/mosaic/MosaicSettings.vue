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
    </template>
  </section>
</template>

<script setup>
// Side-panel card of the nonogram and linelog editors: cut the picture into
// tiles (a mosaic, see ./useMosaicSettings.js). Emits `change` after every
// change, so the editor saves its draft and checks the puzzle again.

const props = defineProps({
  mosaic: { type: Object, required: true },
  type: { type: String, required: true }
})
const emit = defineEmits(['change'])

function onToggle (on) {
  props.mosaic.toggle(on)
  emit('change')
}

function onInput (side, value) {
  props.mosaic.setInput({ [side]: value })
  emit('change')
}
</script>

<style lang="scss" scoped>
@import '../engine/editor.scss';

.mosaic-settings .muted { margin-top: 4px; }
</style>
