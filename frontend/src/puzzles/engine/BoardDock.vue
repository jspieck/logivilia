<template>
  <div class="board-dock" role="toolbar" :aria-label="t('board.dock')">
    <div v-if="$slots.default" class="dock-tools"><slot></slot></div>
    <div class="dock-fixed">
      <!-- The joystick works in usePinchZoom, which looks for data-pan and
           moves the knob (--knob). -->
      <div class="stick" data-pan role="img" :aria-label="t('board.pan')" :title="t('board.panTitle')"
           @pointerdown="press" @pointerup="release">
        <svg viewBox="0 0 60 60" aria-hidden="true">
          <path d="M26 8.5 30 4.5 34 8.5M26 51.5 30 55.5 34 51.5M8.5 26 4.5 30 8.5 34M51.5 26 55.5 30 51.5 34" />
        </svg>
        <span class="knob"></span>
      </div>
      <button class="tool" :title="t('nonogram.undo')" :disabled="!canUndo" @click="emit('undo')">
        <ion-icon name="return-up-back-outline"></ion-icon>
      </button>
      <button class="tool" :title="t('nonogram.redo')" :disabled="!canRedo" @click="emit('redo')">
        <ion-icon name="return-up-forward-outline"></ion-icon>
      </button>
    </div>
    <p v-if="tip" class="dock-tip" role="status">{{ t('board.panTitle') }}</p>
  </div>
</template>

<script setup>
// Bar for touch screens that floats at the bottom of the window while the
// board is in view, so the tools stay in reach however far the page is
// scrolled. The slot takes the board's own tools (colours, display switches).
//
// The joystick scrolls the page while it is held and pushed; a mere tap on it
// says so. Must be the last child of .board,
// which position: sticky needs to stay in view over the whole board.
import { ref, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'

defineProps({
  canUndo: { type: Boolean, default: false },
  canRedo: { type: Boolean, default: false }
})
const emit = defineEmits(['undo', 'redo'])
const { t } = useI18n()

const tip = ref(false)
let pressed = null
let timer = null
function press (event) {
  pressed = { x: event.clientX, y: event.clientY, at: Date.now() }
  tip.value = false
}
function release (event) {
  const still = pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < 6
  // A long press may have held the handle for the other hand; no advice then.
  if (still && Date.now() - pressed.at < 500) {
    tip.value = true
    window.clearTimeout(timer)
    timer = window.setTimeout(() => { tip.value = false }, 3500)
  }
  pressed = null
}
onBeforeUnmount(() => window.clearTimeout(timer))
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

// The joystick: a round well with an arrow for each direction, and a knob that
// follows the finger (--knob, set by usePinchZoom) and springs back.
.stick {
  position: relative;
  width: 60px;
  height: 60px;
  margin: 0 6px;
  border-radius: 50%;
  background: var(--lv-surface-3, #e9ecf1);
  box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.28), inset 0 0 0 1px rgba(0, 0, 0, 0.08);
  cursor: grab;
  touch-action: none;
  -webkit-touch-callout: none;

  svg {
    display: block;
    width: 100%;
    height: 100%;
    fill: none;
    stroke: var(--lv-muted, #6b7280);
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
}

.knob {
  position: absolute;
  inset: 15px;
  border-radius: 50%;
  // Grey on purpose: next to the colours, any other would look like one.
  background: linear-gradient(#ffffff, #cbd2dc);
  box-shadow: 0 3px 6px rgba(0, 0, 0, 0.42), 0 0 0 1px rgba(0, 0, 0, 0.14);
  transform: translate(var(--knob, 0, 0));
  transition: transform 0.15s ease-out;

  // The dent for the thumb
  &::after {
    content: '';
    position: absolute;
    inset: 7px;
    border-radius: 50%;
    background: linear-gradient(#c3cbd6, #f1f3f6);
  }

  // Held: right under the finger, without delay.
  .stick:active & { transition: none; }
}

[data-theme='dark'] .knob {
  background: linear-gradient(#8a8ab4, #55557f);

  &::after { background: linear-gradient(#4d4d76, #7c7ca6); }
}

@media (prefers-reduced-motion: reduce) {
  .knob { transition: none; }
}

.dock-tip {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  width: max-content;
  max-width: 270px;
  margin: 0;
  padding: 7px 11px;
  border-radius: 8px;
  background: #1f2937;
  color: #ffffff;
  font-size: 13px;
  line-height: 1.35;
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
