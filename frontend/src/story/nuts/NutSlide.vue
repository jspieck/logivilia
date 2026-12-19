<template>
  <div class="nut nut-slide">
    <p class="nut-intro">{{ d.task }}</p>
    <p class="nut-rule">{{ d.rule }}</p>
    <p class="nut-keyhelp">{{ t('story.nut.slideHelp') }}</p>
    <div class="slide-wrap">
      <div class="slide-shelf" :style="{ '--cols': cols, '--rows': rows }">
        <div v-for="n in cols * rows" :key="n" class="slide-slot"></div>
        <span class="slide-exit" :style="{ top: `${(d.exit.row / rows) * 100}%`, height: `${100 / rows}%` }" aria-hidden="true">→</span>
        <button
          v-for="p in pieces"
          :key="p.id"
          :ref="el => { if (el) refs[p.id] = el }"
          type="button"
          class="slide-piece"
          :class="[p.kind, { selected: selected === p.id, out: solved && p.kind === 'box' }]"
          :style="pieceStyle(p)"
          :aria-label="labelOf(p)"
          :aria-pressed="selected === p.id"
          :disabled="solved"
          @click="select(p.id)"
          @keydown.left.prevent="slide(p, -1, 0)"
          @keydown.right.prevent="slide(p, 1, 0)"
          @keydown.up.prevent="slide(p, 0, -1)"
          @keydown.down.prevent="slide(p, 0, 1)"
        >
          <span v-if="p.kind === 'box'" class="slide-glint">✦</span>
        </button>
      </div>
      <div class="slide-pad" role="group" :aria-label="t('story.nut.directions')">
        <button type="button" class="button" :disabled="!canMove(0, -1)" :aria-label="t('story.nut.up')" @click="slideSelected(0, -1)">↑</button>
        <div>
          <button type="button" class="button" :disabled="!canMove(-1, 0)" :aria-label="t('story.nut.left')" @click="slideSelected(-1, 0)">←</button>
          <button type="button" class="button" :disabled="!canMove(1, 0)" :aria-label="t('story.nut.right')" @click="slideSelected(1, 0)">→</button>
        </div>
        <button type="button" class="button" :disabled="!canMove(0, 1)" :aria-label="t('story.nut.down')" @click="slideSelected(0, 1)">↓</button>
      </div>
    </div>
    <div class="nut-actions">
      <span class="slide-moves">{{ t('story.nut.moves', { n: moves.length }) }}</span>
      <button type="button" class="button" :disabled="!moves.length || solved" @click="reset">{{ t('story.nut.reset') }}</button>
    </div>
    <p class="nut-message" :class="{ ok: solved }" aria-live="polite">{{ message }}</p>
  </div>
</template>

<script setup>
// Kopfnuss "Verschieben": crates slide along their length, the little box
// any way; one step per arrow. Consecutive steps of one piece in one
// direction count as one move. When the box reaches the exit, the moves go
// to the server, which replays them.
import { computed, nextTick, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  riddle: { type: Object, required: true },
  check: { type: Function, required: true }
})
const emit = defineEmits(['solved'])
const { t } = useI18n()

const d = computed(() => props.riddle.data)
const [cols, rows] = props.riddle.data.grid
const start = () => props.riddle.data.pieces.map(p => ({ ...p }))
const pieces = reactive(start())
const moves = ref([])
const selected = ref(props.riddle.data.pieces[0].id)
const solved = ref(false)
const message = ref('')
const refs = {}

const cellsOf = (p, x = p.x, y = p.y) => {
  const out = []
  for (let i = 0; i < p.w; i++) for (let j = 0; j < p.h; j++) out.push([x + i, y + j])
  return out
}
const axisOk = (p, dx, dy) => p.kind === 'box' || (p.w > 1 ? dy === 0 : dx === 0)

function free (p, dx, dy) {
  if (!axisOk(p, dx, dy)) return false
  return cellsOf(p, p.x + dx, p.y + dy).every(([x, y]) => x >= 0 && y >= 0 && x < cols && y < rows &&
    !pieces.some(o => o !== p && cellsOf(o).some(([ox, oy]) => ox === x && oy === y)))
}

const current = computed(() => pieces.find(p => p.id === selected.value))
const canMove = (dx, dy) => !solved.value && current.value && free(current.value, dx, dy)

const pieceStyle = p => ({
  left: `${(p.x / cols) * 100}%`, top: `${(p.y / rows) * 100}%`, width: `${(p.w / cols) * 100}%`, height: `${(p.h / rows) * 100}%`
})
const labelOf = p => {
  const what = p.kind === 'box' ? t('story.nut.box') : p.w > 1 ? t('story.nut.crateWide') : t('story.nut.crateTall')
  return t('story.nut.pieceAt', { what, col: p.x + 1, row: p.y + 1 })
}

function select (id) {
  selected.value = id
  message.value = ''
}

function slide (p, dx, dy) {
  if (solved.value) return
  selected.value = p.id
  if (!free(p, dx, dy)) {
    message.value = axisOk(p, dx, dy) ? t('story.nut.blocked') : t('story.nut.wrongAxis')
    return
  }
  message.value = ''
  p.x += dx
  p.y += dy
  const last = moves.value[moves.value.length - 1]
  if (last && last[0] === p.id && Math.sign(last[1]) === dx && Math.sign(last[2]) === dy) {
    last[1] += dx
    last[2] += dy
  } else {
    moves.value.push([p.id, dx, dy])
  }
  nextTick(() => refs[p.id]?.focus())
  if (p.kind === 'box' && p.y === d.value.exit.row && p.x === (d.value.exit.side === 'right' ? cols - 1 : 0)) submit()
}

const slideSelected = (dx, dy) => current.value && slide(current.value, dx, dy)

async function submit () {
  const reply = await props.check({ moves: moves.value.map(m => [...m]) })
  if (reply.solved) {
    solved.value = true
    message.value = t('story.nut.slideDone', { n: moves.value.length })
    emit('solved', reply)
  }
}

function reset () {
  start().forEach((p, i) => Object.assign(pieces[i], p))
  moves.value = []
  message.value = ''
}
</script>
