<template>
  <div class="nut nut-answer">
    <p v-if="d.intro && !d.clocks" class="nut-intro">{{ d.intro }}</p>
    <table v-if="d.table" class="table nut-table">
      <thead><tr><th v-for="h in d.table.head" :key="h">{{ h }}</th></tr></thead>
      <tbody>
        <tr v-for="(row, i) in d.table.rows" :key="i"><td v-for="(cell, j) in row" :key="j">{{ cell }}</td></tr>
      </tbody>
    </table>

    <!-- Clocks (Hennis Uhren): drawn from data.clocks. -->
    <div v-if="d.clocks" class="nut-clocks">
      <figure v-for="c in d.clocks" :key="c.label">
        <svg viewBox="-50 -50 100 100" role="img" :aria-label="t('story.nut.clock', { label: c.label, time: c.time })">
          <circle r="46" class="clock-face" />
          <line v-for="n in 12" :key="n" :x1="0" :y1="-40" :x2="0" :y2="n % 3 ? -36 : -32" class="clock-tick" :transform="`rotate(${n * 30})`" />
          <line x1="0" y1="0" x2="0" y2="-22" class="clock-hour" :transform="`rotate(${hourAngle(c.time)})`" />
          <line x1="0" y1="0" x2="0" y2="-34" class="clock-minute" :transform="`rotate(${minuteAngle(c.time)})`" />
          <circle r="3" class="clock-pin" />
        </svg>
        <figcaption>{{ t('story.nut.clockLabel', { label: c.label }) }} · {{ c.time }}</figcaption>
      </figure>
    </div>

    <!-- Triangle figure (Fenjas Fensterbild): apex, base, spokes, cross line. -->
    <svg v-if="d.figure" class="nut-figure" viewBox="0 0 100 100" role="img" :aria-label="d.intro">
      <polygon :points="`${f.apex} ${f.base[0]} ${f.base[1]}`" class="fig-line fig-fill" />
      <line v-for="(s, i) in f.spokesTo" :key="i" :x1="f.apex[0]" :y1="f.apex[1]" :x2="s[0]" :y2="s[1]" class="fig-line" />
      <line :x1="crossX(f.base[0])" :y1="f.crossAtY" :x2="crossX(f.base[1])" :y2="f.crossAtY" class="fig-line" />
    </svg>

    <p v-if="d.rule" class="nut-rule">{{ d.rule }}</p>
    <h3 class="nut-question">{{ d.question }}</h3>

    <div v-if="d.input === 'choice'" class="nut-choices" role="group" :aria-label="d.question">
      <button v-for="o in d.options" :key="o" type="button" class="button" :disabled="busy || solved" @click="send(o)">
        {{ d.clocks ? t('story.nut.clockLabel', { label: o }) : o }}
      </button>
    </div>
    <form v-else class="nut-input-row" @submit.prevent="send(value)">
      <label class="nut-label" :for="inputId">{{ t('story.nut.yourAnswer') }}</label>
      <div class="nut-input-line">
        <input
          :id="inputId"
          ref="input"
          v-model="value"
          class="input nut-input"
          type="text"
          :inputmode="d.input === 'number' ? 'numeric' : 'text'"
          :placeholder="d.input === 'time' ? t('story.nut.timePlaceholder') : ''"
          autocomplete="off"
          :disabled="solved"
        />
        <button type="submit" class="button is-primary story-main-button" :disabled="busy || solved || !value.trim()">{{ t('story.nut.check') }}</button>
      </div>
    </form>
    <p class="nut-message" :class="{ ok: solved }" aria-live="polite">{{ message }}</p>
  </div>
</template>

<script setup>
// Kopfnuss "Antwort eingeben": a number, a time or one of a few choices,
// with optional table, clocks or figure. The server checks the answer.
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  riddle: { type: Object, required: true },
  check: { type: Function, required: true }
})
const emit = defineEmits(['solved'])
const { t } = useI18n()

const d = computed(() => props.riddle.data)
const f = computed(() => d.value.figure)
const value = ref('')
const message = ref('')
const busy = ref(false)
const solved = ref(false)
const input = ref(null)
const inputId = `nut-answer-${props.riddle.id}`

const minutesOf = time => { const [h, m] = time.split(':').map(Number); return h * 60 + m }
const hourAngle = time => (minutesOf(time) % 720) / 2
const minuteAngle = time => (minutesOf(time) % 60) * 6
// Where the cross line meets a side of the triangle.
const crossX = base => {
  const [ax, ay] = f.value.apex
  const k = (f.value.crossAtY - ay) / (base[1] - ay)
  return ax + (base[0] - ax) * k
}

async function send (answer) {
  if (busy.value || solved.value) return
  busy.value = true
  message.value = ''
  try {
    const reply = await props.check({ value: answer })
    if (reply.solved) {
      solved.value = true
      message.value = reply.explanation ? `${t('story.nut.right')} ${reply.explanation}` : t('story.nut.right')
      emit('solved', reply)
    } else {
      message.value = t('story.nut.wrong')
    }
  } finally {
    busy.value = false
  }
}

onMounted(() => input.value?.focus())
</script>
