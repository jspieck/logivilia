<template>
  <div class="nut nut-matches">
    <p class="nut-intro">{{ d.task }}</p>
    <p class="nut-keyhelp">{{ t('story.nut.matchesHelp') }}</p>
    <svg class="matches-board" :viewBox="`0 0 ${width} 140`" role="group" :aria-label="t('story.nut.matchesBoard')">
      <g v-for="(pos, i) in layout" :key="i" :transform="`translate(${offsetOf(i)} 10)`">
        <g
          v-for="slot in slotsOf(pos)"
          :key="slot.id"
          class="match-slot"
          :class="{ lit: isLit(i, slot.id), held: isHeld(i, slot.id) }"
          role="button"
          tabindex="0"
          :aria-label="slotLabel(i, slot.id)"
          :aria-pressed="isLit(i, slot.id)"
          @click="toggle(i, slot.id)"
          @keydown.enter.prevent="toggle(i, slot.id)"
          @keydown.space.prevent="toggle(i, slot.id)"
        >
          <line :x1="slot.x1" :y1="slot.y1" :x2="slot.x2" :y2="slot.y2" class="match-hit" />
          <line :x1="slot.x1" :y1="slot.y1" :x2="slot.x2" :y2="slot.y2" class="match-stick" />
          <circle v-if="isLit(i, slot.id)" :cx="slot.x1" :cy="slot.y1" r="5" class="match-head" />
        </g>
      </g>
    </svg>
    <div class="nut-actions">
      <span class="slide-moves">{{ held ? t('story.nut.holding') : t('story.nut.movedSticks', { n: moved }) }}</span>
      <button type="button" class="button" :disabled="solved || (!moved && !held)" @click="reset">{{ t('story.nut.reset') }}</button>
    </div>
    <p class="nut-message" :class="{ ok: solved }" aria-live="polite">{{ message }}</p>
  </div>
</template>

<script setup>
// Kopfnuss "Streichhölzer": digits as seven sticks, + and - and =. Click a
// lit stick to pick it up, an empty place to lay it down. When as many
// sticks as allowed were moved, the server checks the equation.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  riddle: { type: Object, required: true },
  check: { type: Function, required: true }
})
const emit = defineEmits(['solved'])
const { t } = useI18n()

const d = computed(() => props.riddle.data)
const layout = props.riddle.data.layout
const startSticks = () => props.riddle.data.sticks.map(list => [...list])
const sticks = ref(startSticks())
const held = ref(null) // { pos, slot }
const solved = ref(false)
const message = ref('')

// Slot geometry: a digit cell is 60 wide, 120 tall.
const DIGIT = {
  a: [8, 4, 52, 4], b: [56, 8, 56, 56], c: [56, 64, 56, 112], d: [8, 116, 52, 116], e: [4, 64, 4, 112], f: [4, 8, 4, 56], g: [8, 60, 52, 60]
}
const OP = { h: [6, 60, 54, 60], v: [30, 36, 30, 84] }
const EQ = { t: [6, 46, 54, 46], u: [6, 74, 54, 74] }
const GEOM = { digit: DIGIT, op: OP, eq: EQ }

const slotsOf = pos => Object.entries(GEOM[pos]).map(([id, [x1, y1, x2, y2]]) => ({ id, x1, y1, x2, y2 }))
const offsetOf = i => 20 + i * 84
const width = 20 + layout.length * 84
const isLit = (i, s) => sticks.value[i].includes(s)
const isHeld = (i, s) => held.value && held.value.pos === i && held.value.slot === s

const moved = computed(() => {
  const start = startSticks()
  return start.reduce((sum, list, i) => sum + list.filter(s => !sticks.value[i].includes(s)).length, 0)
})

function slotLabel (i, s) {
  const kind = { digit: t('story.nut.digitPos', { n: i + 1 }), op: t('story.nut.opPos'), eq: t('story.nut.eqPos') }[layout[i]]
  return `${kind}, ${t(`story.nut.slots.${s}`)}: ${isLit(i, s) ? t('story.nut.stick') : t('story.nut.empty')}`
}

function toggle (i, s) {
  if (solved.value) return
  message.value = ''
  if (isLit(i, s)) {
    if (held.value) {
      message.value = t('story.nut.handFull')
      return
    }
    const fromStart = props.riddle.data.sticks[i].includes(s)
    if (fromStart && moved.value >= (d.value.moves || 1)) {
      message.value = t('story.nut.tooMany', { n: d.value.moves || 1 })
      return
    }
    sticks.value[i] = sticks.value[i].filter(x => x !== s)
    held.value = { pos: i, slot: s }
    return
  }
  if (!held.value) {
    message.value = t('story.nut.pickStick')
    return
  }
  sticks.value[i] = [...sticks.value[i], s]
  held.value = null
  if (moved.value === (d.value.moves || 1)) submit()
}

async function submit () {
  const reply = await props.check({ sticks: sticks.value.map(list => [...list]) })
  if (reply.solved) {
    solved.value = true
    message.value = t('story.nut.matchesDone', { equation: reply.equation || '' })
    emit('solved', reply)
  } else {
    message.value = t('story.nut.matchesWrong')
  }
}

function reset () {
  sticks.value = startSticks()
  held.value = null
  message.value = ''
}
</script>
