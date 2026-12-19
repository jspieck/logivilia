<template>
  <div
    ref="box"
    class="story-dialog"
    :class="{ done: finished, pop: popping }"
    role="button"
    tabindex="0"
    :aria-label="`${speaker.name}: ${step.text}`"
    @click="advance"
    @keydown.enter.prevent="advance"
    @keydown.space.prevent="advance"
  >
    <div class="story-portrait" :class="`m-${moodKey}`">
      <img :src="avatarUrl(speaker.avatar)" alt="" />
      <span class="story-mood">{{ t(`story.moods.${moodKey}`) }}</span>
    </div>
    <div class="story-dialog-text">
      <strong>{{ speaker.name }}</strong>
      <p aria-hidden="true">{{ shown }}<span v-if="!finished" class="story-caret">▍</span></p>
    </div>
    <span class="story-dialog-next" aria-hidden="true">{{ t('story.next') }} ▸</span>
  </div>
</template>

<script setup>
// One dialog line: portrait with mood, name, text typed out letter by letter.
// A click (or Enter / Space) first shows the whole line, the next one goes
// on. Reduced motion: the line is there at once, no pop-in.
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { avatarUrl } from './index.js'

const props = defineProps({
  step: { type: Object, required: true },
  characters: { type: Object, required: true },
  // Line number, so the same text twice still starts a new line.
  serial: { type: Number, default: 0 }
})
const emit = defineEmits(['next'])

const { t } = useI18n()
const MOODS = { normal: 'normal', überrascht: 'surprised', verärgert: 'annoyed', froh: 'happy' }
const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

const box = ref(null)
const shown = ref('')
const finished = ref(false)
const popping = ref(false)
let timer = null
let lastWho = null

const speaker = computed(() => props.characters[props.step.who] || { name: props.step.who, avatar: 'hedgehog' })
const moodKey = computed(() => MOODS[props.step.mood] || 'normal')

function finish () {
  clearInterval(timer)
  shown.value = props.step.text
  finished.value = true
}

function start () {
  clearInterval(timer)
  finished.value = false
  if (!still && props.step.who !== lastWho) {
    popping.value = true
    requestAnimationFrame(() => requestAnimationFrame(() => { popping.value = false }))
  }
  lastWho = props.step.who
  if (still) return finish()
  shown.value = ''
  let i = 0
  const text = props.step.text
  timer = setInterval(() => {
    i += 1
    shown.value = text.slice(0, i)
    if (i >= text.length) finish()
  }, 22)
  nextTick(() => box.value?.focus({ preventScroll: true }))
}

function advance () {
  if (!finished.value) finish()
  else emit('next')
}

watch(() => [props.step, props.serial], start, { immediate: true })
onBeforeUnmount(() => clearInterval(timer))

defineExpose({ focus: () => box.value?.focus({ preventScroll: true }) })
</script>
