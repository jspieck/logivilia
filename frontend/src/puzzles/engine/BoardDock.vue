<template>
  <div class="board-dock" role="toolbar" :aria-label="t('board.dock')">
    <div v-if="$slots.default" class="dock-tools"><slot></slot></div>
    <div class="dock-fixed">
      <button class="tool labelled" :class="{ active: panning }" :title="t('board.panTitle')"
              :aria-pressed="panning" @click="emit('update:panning', !panning)">
        <ion-icon name="move-outline"></ion-icon><span>{{ t('board.pan') }}</span>
      </button>
      <button class="tool" :title="t('nonogram.undo')" :disabled="!canUndo" @click="emit('undo')">
        <ion-icon name="return-up-back-outline"></ion-icon>
      </button>
      <button class="tool" :title="t('nonogram.redo')" :disabled="!canRedo" @click="emit('redo')">
        <ion-icon name="return-up-forward-outline"></ion-icon>
      </button>
    </div>
  </div>
</template>

<script setup>
// Bar for touch screens that floats at the bottom of the window while the
// board is in view, so the tools stay in reach however far the page is
// scrolled. The slot takes the board's own tools (colours, display switches).
//
// "Verschieben" (panning): one finger scrolls the page instead of drawing;
// the board passes it on to useGridPointer. Must be the last child of .board,
// which position: sticky needs to stay in view over the whole board.
import { useI18n } from 'vue-i18n'

defineProps({
  panning: { type: Boolean, default: false },
  canUndo: { type: Boolean, default: false },
  canRedo: { type: Boolean, default: false }
})
const emit = defineEmits(['update:panning', 'undo', 'redo'])
const { t } = useI18n()
</script>

<style lang="scss" scoped>
@import './tool.scss';

.board-dock {
  position: sticky;
  bottom: calc(8px + env(safe-area-inset-bottom, 0px));
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: fit-content;
  max-width: 100%;
  margin: 12px auto 0;
  padding: 5px 7px;
  background: var(--lv-surface, #ffffff);
  border: 1px solid var(--lv-border, #e3e6ea);
  border-radius: 12px;
  box-shadow: 0 3px 14px rgba(0, 0, 0, 0.2);
  user-select: none;
  -webkit-user-select: none;
}

.dock-tools {
  display: flex;
  align-items: center;
  min-width: 0;
}

.dock-fixed {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.tool,
.dock-tools :slotted(.tool) {
  height: 44px;
  min-width: 40px;
  flex-shrink: 0;
}

// The label under the icon, so everything fits next to each other on a phone.
.tool.labelled,
.dock-tools :slotted(.tool.labelled) {
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  padding: 0 5px;
  font-size: 11px;
  line-height: 1.1;
}
</style>
