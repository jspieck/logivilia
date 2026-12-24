<template>
  <div v-if="selection.active.value" class="selection-bar">
    <strong>{{ $t('editor.selection.count', { n: selection.count.value }, selection.count.value) }}</strong>
    <button v-for="action in ACTIONS" :key="action.id" type="button" class="tool" :title="$t(`editor.selection.${action.id}`)"
            :disabled="!selection.count.value" @click="selection.actions[action.id]()">
      <ion-icon :name="action.icon"></ion-icon><span>{{ $t(`editor.selection.${action.id}`) }}</span>
    </button>
    <button type="button" class="tool add" :class="{ active: selection.adding.value }" :aria-pressed="selection.adding.value"
            :title="$t('editor.selection.addTitle')" @click="selection.toggleAdding()">
      <ion-icon name="add-circle-outline"></ion-icon><span>{{ $t('editor.selection.add') }}</span>
    </button>
    <p class="hint">{{ $t(tool === 'wand' ? 'editor.selection.helpWand' : 'editor.selection.helpSelect') }}</p>
  </div>
</template>

<script setup>
// What can be done with the selected cells (engine/useSelection.js); shown
// while one of the selection tools is active. Always the same height, or the
// grid below would move under the pointer while a selection is dragged out.
defineProps({
  selection: { type: Object, required: true },
  tool: { type: String, required: true }
})

const ACTIONS = [
  { id: 'duplicate', icon: 'copy-outline' },
  { id: 'flip', icon: 'swap-horizontal-outline' },
  { id: 'rotate', icon: 'refresh-outline' },
  { id: 'sameColour', icon: 'color-palette-outline' },
  { id: 'invert', icon: 'contrast-outline' },
  { id: 'erase', icon: 'trash-outline' },
  { id: 'clear', icon: 'close-outline' }
]
</script>

<style lang="scss" scoped>
@import './editor.scss';

.selection-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-height: 42px;
  margin-bottom: 10px;
  padding: 5px 10px;
  border-radius: 8px;
  background: var(--lv-accent-soft, #efeafc);
  font-size: 14px;

  strong { min-width: 6.5em; color: inherit; }
  .hint { flex-basis: 100%; font-size: 13px; }
  .tool.active { background: var(--lv-surface, #ffffff); }
}
</style>
