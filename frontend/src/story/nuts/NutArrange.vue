<template>
  <div class="nut nut-arrange" @keydown="onKey">
    <p class="nut-intro">{{ d.task }}</p>
    <p class="nut-keyhelp">{{ t('story.nut.arrangeHelp') }}</p>

    <div class="arrange-layout">
      <!-- The card: a grid of square cells; placed pieces sit on it. -->
      <div class="arrange-board" :class="`card-${d.card.kind}`" :style="boardStyle">
        <button
          v-for="cell in cells"
          :key="cell.key"
          type="button"
          class="arrange-cell"
          :style="cellStyle(cell)"
          :aria-label="t('story.nut.cell', { col: cell.c + 1, row: cell.r + 1 })"
          :disabled="solved"
          @click="clickCell(cell)"
        ></button>
        <button
          v-for="p in placedPieces"
          :key="p.id"
          type="button"
          class="arrange-piece placed"
          :class="{ selected: selected === p.id }"
          :style="placedStyle(p)"
          :aria-label="pieceLabel(p)"
          :aria-pressed="selected === p.id"
          :disabled="solved"
          @click="pick(p.id)"
        >
          <PieceArt :piece="p" :rot="pos[p.id].rot" :kind="d.card.kind" />
        </button>
      </div>

      <div class="arrange-tray" :aria-label="t('story.nut.tray')" role="group">
        <button
          v-for="p in trayPieces"
          :key="p.id"
          type="button"
          class="arrange-piece"
          :class="{ selected: selected === p.id }"
          :style="trayStyle(p)"
          :aria-label="pieceLabel(p)"
          :aria-pressed="selected === p.id"
          :disabled="solved"
          @click="pick(p.id)"
        >
          <PieceArt :piece="p" :rot="pos[p.id].rot" :kind="d.card.kind" />
        </button>
        <p v-if="!trayPieces.length && !solved" class="arrange-empty">{{ t('story.nut.trayEmpty') }}</p>
      </div>
    </div>

    <div class="nut-actions">
      <button type="button" class="button" :disabled="!selected || solved" @click="rotate">⟳ {{ t('story.nut.rotate') }}</button>
      <button v-if="selected && pos[selected].at" type="button" class="button" :disabled="solved" @click="takeBack">{{ t('story.nut.takeBack') }}</button>
    </div>
    <p class="nut-message" :class="{ ok: solved }" aria-live="polite">{{ message }}</p>
  </div>
</template>

<script setup>
// Kopfnuss "Legen und Drehen": torn pieces of a card go back onto it.
// Pick a piece (tray or card), turn it in quarter turns, click a cell to put
// its top left corner there. Once every piece lies on the card, the server
// says whether all are at home and turned right.
import { computed, h, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  riddle: { type: Object, required: true },
  check: { type: Function, required: true }
})
const emit = defineEmits(['solved'])
const { t } = useI18n()

const d = computed(() => props.riddle.data)
const [cols, rows] = props.riddle.data.grid
const UNIT = 100

// { [pieceId]: { at: [c, r] | null, rot } }
const pos = reactive(Object.fromEntries(props.riddle.data.pieces.map(p => [p.id, { at: null, rot: p.start || 0 }])))
const selected = ref(null)
const message = ref('')
const solved = ref(false)
const busy = ref(false)

const cells = computed(() => {
  const out = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ c, r, key: `${c},${r}` })
  return out
})
const pieces = computed(() => d.value.pieces)
const placedPieces = computed(() => pieces.value.filter(p => pos[p.id].at))
const trayPieces = computed(() => pieces.value.filter(p => !pos[p.id].at))

const turned = p => pos[p.id].rot % 180 !== 0
const dims = p => (turned(p) ? [p.h, p.w] : [p.w, p.h])

function covered (p, at) {
  const [w, hh] = dims(p)
  const out = []
  for (let i = 0; i < w; i++) for (let j = 0; j < hh; j++) out.push([at[0] + i, at[1] + j])
  return out
}

/** Can piece p lie with its top left at `at` (inside, on free cells)? */
function fits (p, at) {
  return covered(p, at).every(([c, r]) => c >= 0 && r >= 0 && c < cols && r < rows &&
    !placedPieces.value.some(o => o.id !== p.id && covered(o, pos[o.id].at).some(([oc, or]) => oc === c && or === r)))
}

const boardStyle = computed(() => ({ aspectRatio: `${cols} / ${rows}`, '--cols': cols, '--rows': rows }))
const cellStyle = cell => ({ left: `${(cell.c / cols) * 100}%`, top: `${(cell.r / rows) * 100}%`, width: `${100 / cols}%`, height: `${100 / rows}%` })
const placedStyle = p => {
  const [w, hh] = dims(p)
  const [c, r] = pos[p.id].at
  return { left: `${(c / cols) * 100}%`, top: `${(r / rows) * 100}%`, width: `${(w / cols) * 100}%`, height: `${(hh / rows) * 100}%` }
}
const trayStyle = p => {
  const [w, hh] = dims(p)
  return { width: `calc(var(--cell) * ${w})`, height: `calc(var(--cell) * ${hh})` }
}

const pieceLabel = p => {
  const where = pos[p.id].at ? t('story.nut.onCard') : t('story.nut.inTray')
  return `${p.lines.join(' ')}${p.big ? ` (${p.big})` : ''}, ${t('story.nut.turned', { deg: pos[p.id].rot })}, ${where}`
}

function pick (id) {
  selected.value = selected.value === id ? null : id
  message.value = ''
}

function rotate () {
  const p = pieces.value.find(x => x.id === selected.value)
  if (!p) return
  const before = pos[p.id].rot
  pos[p.id].rot = (before + 90) % 360
  // A placed piece that no longer fits goes back to the tray.
  if (pos[p.id].at && !fits(p, pos[p.id].at)) pos[p.id].at = null
  afterChange()
}

function takeBack () {
  if (!selected.value) return
  pos[selected.value].at = null
  message.value = ''
}

function clickCell (cell) {
  const p = pieces.value.find(x => x.id === selected.value)
  if (!p) {
    message.value = t('story.nut.pickFirst')
    return
  }
  if (!fits(p, [cell.c, cell.r])) {
    message.value = t('story.nut.noRoom')
    return
  }
  pos[p.id].at = [cell.c, cell.r]
  selected.value = null
  afterChange()
}

async function afterChange () {
  message.value = ''
  if (trayPieces.value.length || busy.value) return
  busy.value = true
  try {
    const answer = Object.fromEntries(pieces.value.map(p => [p.id, { at: pos[p.id].at, rot: pos[p.id].rot }]))
    const reply = await props.check(answer)
    if (reply.solved) {
      solved.value = true
      selected.value = null
      message.value = t('story.nut.arrangeDone')
      emit('solved', reply)
    } else {
      message.value = t('story.nut.arrangeWrong')
    }
  } finally {
    busy.value = false
  }
}

function onKey (event) {
  if ((event.key === 'r' || event.key === 'R') && selected.value) {
    event.preventDefault()
    rotate()
  }
}

// One piece drawn in SVG: torn edges where it meets other pieces, the
// card's border on outer edges, its text; turned with the piece.
const PieceArt = {
  props: { piece: Object, rot: Number, kind: String },
  setup (p) {
    return () => {
      const piece = p.piece
      const W = piece.w * UNIT
      const H = piece.h * UNIT
      const turnedNow = p.rot % 180 !== 0
      const vw = turnedNow ? H : W
      const vh = turnedNow ? W : H
      const lines = piece.lines
      const big = piece.big
      const paper = p.kind === 'ticket' ? '#fbf3d9' : '#f4e6c8'
      const children = [
        h('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 4, fill: paper, stroke: '#8a7350', 'stroke-width': 2, 'stroke-dasharray': '6 3' })
      ]
      if (big) {
        children.push(h('text', { x: 18, y: H / 2 + 22, 'font-size': 64, 'font-weight': 800, fill: '#262664' }, big))
        children.push(h('text', { x: 62, y: H / 2 + 8, 'font-size': 17, fill: '#262664' }, lines[0].replace(/^P/, '')))
      } else {
        const size = piece.w > 1 ? 30 : Math.min(19, 150 / Math.max(...lines.map(l => l.length)))
        lines.forEach((line, i) => {
          children.push(h('text', {
            x: W / 2, y: H / 2 + (i - (lines.length - 1) / 2) * (size + 6) + size / 3,
            'text-anchor': 'middle', 'font-size': size, 'font-weight': piece.w > 1 ? 800 : 600, fill: '#262664', 'letter-spacing': piece.w > 1 ? 4 : 0
          }, line))
        })
      }
      if (piece.detail === 'hair') {
        children.push(h('path', { d: `M${W - 30} ${H - 6} C ${W - 20} ${H - 40}, ${W - 6} ${H - 30}, ${W - 4} ${H - 60}`, stroke: '#c0392b', 'stroke-width': 2.5, fill: 'none' }))
      }
      if (p.kind === 'tag' && piece.id === 'a') {
        children.push(h('circle', { cx: 24, cy: H / 2, r: 9, fill: 'none', stroke: '#8a7350', 'stroke-width': 3 }))
      }
      return h('svg', { viewBox: `0 0 ${vw} ${vh}`, 'aria-hidden': 'true', class: 'piece-svg' }, [
        h('g', { transform: `translate(${vw / 2} ${vh / 2}) rotate(${p.rot}) translate(${-W / 2} ${-H / 2})` }, children)
      ])
    }
  }
}
</script>
