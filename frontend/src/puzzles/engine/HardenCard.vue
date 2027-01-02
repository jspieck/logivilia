<template>
  <section class="card">
    <h2>{{ $t('editor.harden.title') }}</h2>
    <p class="muted">{{ $t(`editor.harden.text.${type}`) }}</p>
    <template v-if="type === 'nonogram'">
      <label class="field-label">
        <span class="range-head"><span>{{ $t('editor.harden.share') }}</span><span>{{ $t('editor.harden.shareValue', { n: share }) }}</span></span>
        <input v-model.number="share" type="range" min="1" max="15" :disabled="running">
      </label>
      <label class="checkbox-line"><input v-model="guess" type="checkbox" :disabled="running"> {{ $t('editor.harden.guess') }}</label>
    </template>
    <button v-if="running" type="button" class="button is-small" @click="harden.stop()">{{ $t('editor.harden.stop') }}</button>
    <button v-else type="button" class="button is-small is-primary" :disabled="!ready || !!harden.busy.value"
            @click="$emit('run', { share, guess })">{{ $t('editor.harden.start') }}</button>

    <p class="note" aria-live="polite">{{ note }}</p>
    <div v-if="outcome?.before" class="tool-group compare" role="group" :aria-label="$t('editor.harden.compare')">
      <button type="button" class="tool" :class="{ active: before }" :aria-pressed="before" @click="$emit('update:before', true)">{{ $t('editor.harden.before') }}</button>
      <button type="button" class="tool" :class="{ active: !before }" :aria-pressed="!before" @click="$emit('update:before', false)">{{ $t('editor.harden.after') }}</button>
    </div>
  </section>
</template>

<script setup>
// "Schwerer machen": looks for a harder version of the puzzle that still has
// exactly one solution (engine/useHarden.js, run by the editor).
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  type: { type: String, required: true },
  harden: { type: Object, required: true },
  // The puzzle is unique, so there is something to start from.
  ready: { type: Boolean, default: false },
  // Nonogram: the canvas shows the picture from before.
  before: { type: Boolean, default: false }
})
defineEmits(['run', 'update:before'])

const { t, locale } = useI18n()
const share = ref(3)
const guess = ref(false)
const running = computed(() => props.harden.busy.value === 'harden')
const outcome = computed(() => (props.harden.outcome.value?.kind === 'harden' ? props.harden.outcome.value : null))
const format = n => Number(n).toLocaleString(locale.value)

const note = computed(() => {
  if (running.value) {
    const { score } = props.harden.live.value || {}
    return score ? t('editor.harden.running', { score: format(score) }) : t('editor.harden.searching')
  }
  if (!outcome.value) return props.ready ? '' : t(`editor.harden.notReady.${props.type}`)
  const { ok, from, to, changed } = outcome.value
  if (!ok) return t(`editor.harden.none.${props.type}`)
  const gain = t('editor.harden.done', { from: format(from), to: format(to) })
  return changed ? `${gain} ${t('editor.harden.changed', { n: changed }, changed)}` : gain
})
</script>

<style lang="scss" scoped>
@import './editor.scss';

.muted { margin-bottom: 8px; }

.range-head { display: flex; justify-content: space-between; }

input[type='range'] { width: 100%; accent-color: #7957d5; }

.note { font-size: 14px; }

// Keeps its line while empty, so the cards below stay where they are.
.note { margin-top: 8px; min-height: 1.5em; }

.compare {
  display: inline-flex;
  margin-top: 8px;
}
</style>
