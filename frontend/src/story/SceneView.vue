<template>
  <div class="story-stage-wrap">
    <div ref="stage" class="story-stage" :class="{ grey: grey, colouring: colouring, 'show-all': showAll, morning: scene.id === 'morgen' }">
      <img v-if="imageUrl" class="story-bg" :src="imageUrl" alt="" />
      <!-- Placeholder until the scene has its picture: a flat drawing from
           the hotspot rects (1600 x 1000 = the stage's 16:10). -->
      <svg v-else class="story-bg" viewBox="0 0 1600 1000" aria-hidden="true">
        <defs>
          <linearGradient :id="`sky-${scene.id}`" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" :stop-color="palette.sky1" />
            <stop offset="1" :stop-color="palette.sky2" />
          </linearGradient>
        </defs>
        <rect width="1600" height="1000" :fill="`url(#sky-${scene.id})`" />
        <rect y="640" width="1600" height="360" :fill="palette.floor" />
        <rect y="636" width="1600" height="8" :fill="palette.edge" />
        <g v-for="h in drawn" :key="h.id">
          <template v-if="h.kind === 'lupe'">
            <g :transform="`translate(${cx(h)} ${cy(h)})`" opacity="0.5">
              <circle r="11" fill="none" :stroke="palette.glint" stroke-width="4" />
              <path d="M8 8 L18 18" :stroke="palette.glint" stroke-width="5" stroke-linecap="round" />
            </g>
          </template>
          <template v-else-if="h.kind === 'kiki'">
            <path :transform="`translate(${cx(h) - 14} ${cy(h) - 8})`" d="M0 18 L5 0 L12 9 L16 9 L23 0 L28 18 Z" fill="#0d0d1d" opacity="0.8" />
            <circle :cx="cx(h) - 4" :cy="cy(h) + 4" r="2" :fill="palette.glint" />
            <circle :cx="cx(h) + 4" :cy="cy(h) + 4" r="2" :fill="palette.glint" />
          </template>
          <template v-else>
            <rect :x="x(h)" :y="y(h)" :width="w(h)" :height="hh(h)" rx="18"
                  :fill="fillOf(h)" :stroke="palette.line" stroke-width="3" :stroke-dasharray="h.kind === 'exit' ? '14 10' : null" />
            <image v-if="avatarOf(h)" :href="avatarOf(h)" :x="cx(h) - iconSize(h) / 2" :y="y(h) + 12" :width="iconSize(h)" :height="iconSize(h)" />
            <text :x="cx(h)" :y="avatarOf(h) ? y(h) + 24 + iconSize(h) : cy(h)" text-anchor="middle" dominant-baseline="middle"
                  :fill="palette.text" :font-size="labelSize(h)" font-weight="600">{{ shortLabel(h) }}</text>
            <text v-if="h.kind === 'exit'" :x="cx(h)" :y="cy(h) + labelSize(h) + 10" text-anchor="middle" :fill="palette.text" :font-size="labelSize(h) * 1.4">{{ arrowOf(h) }}</text>
          </template>
        </g>
      </svg>

      <button
        v-for="h in buttons"
        :key="h.id"
        type="button"
        class="story-hotspot"
        :class="[`k-${h.kind}`, { hidden: h.hidden, locked: isLocked(h), done: isDone(h) }]"
        :style="rectStyle(h)"
        :aria-label="ariaOf(h)"
        :disabled="busy"
        @click="$emit('hotspot', h)"
      >
        <span v-if="!h.hidden" class="story-hotspot-label">
          {{ h.label }}<template v-if="isDone(h)"> · {{ t('story.solvedShort') }}</template>
        </span>
      </button>
    </div>
  </div>
</template>

<script setup>
// One scene: its picture (or a placeholder drawn from the hotspots) and the
// hotspots as buttons on top. Hidden hotspots (Lupen, Kiki) have no outline
// or label; "Stellen zeigen" (showAll) outlines the others.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { avatarUrl, storyImage } from './index.js'

const props = defineProps({
  caseId: { type: String, required: true },
  scene: { type: Object, required: true },
  characters: { type: Object, required: true },
  // (hotspot) => boolean
  isVisible: { type: Function, required: true },
  isLocked: { type: Function, required: true },
  isDone: { type: Function, required: true },
  showAll: { type: Boolean, default: false },
  grey: { type: Boolean, default: false },
  colouring: { type: Boolean, default: false },
  busy: { type: Boolean, default: false }
})
defineEmits(['hotspot'])

const { t } = useI18n()

const imageUrl = computed(() => storyImage(props.caseId, props.scene.image))
const buttons = computed(() => props.scene.hotspots.filter(h => props.isVisible(h)))
const drawn = buttons

const PALETTES = {
  night: { sky1: '#1b1b46', sky2: '#2c2c66', floor: '#34345f', edge: '#f2b544', line: '#8d8dc0', text: '#ecebff', glint: '#f2d68a', puzzle: '#3e3e78', talk: '#4a3f7a', inspect: '#36366a', exit: '#26264f' },
  indoor: { sky1: '#4b331e', sky2: '#5e4128', floor: '#3a2716', edge: '#8b5a2b', line: '#c79a6a', text: '#fff6e6', glint: '#f2d68a', puzzle: '#6e4c2e', talk: '#5d4a6e', inspect: '#5a3f26', exit: '#3a2716' },
  morning: { sky1: '#f9c9b6', sky2: '#fde3c8', floor: '#cfe0b4', edge: '#f2b544', line: '#8a6f63', text: '#3b2a3a', glint: '#c97b2b', puzzle: '#f3d9b8', talk: '#f0cfd8', inspect: '#efe2cf', exit: '#e9d6c2' }
}
const palette = computed(() => PALETTES[props.scene.id === 'morgen' ? 'morning' : props.scene.id === 'wartesaal' ? 'indoor' : 'night'])

const x = h => h.rect[0] * 16
const y = h => h.rect[1] * 10
const w = h => h.rect[2] * 16
const hh = h => h.rect[3] * 10
const cx = h => x(h) + w(h) / 2
const cy = h => y(h) + hh(h) / 2

const avatarOf = h => {
  const ch = props.characters[h.id]
  return ch && h.kind !== 'exit' && hh(h) >= 150 ? avatarUrl(ch.avatar) : null
}
const iconSize = h => Math.min(w(h) - 16, hh(h) - 70, 110)
const labelSize = h => Math.max(18, Math.min(30, w(h) / 9))
const fillOf = h => palette.value[h.kind] || palette.value.puzzle
const shortLabel = h => {
  const words = h.label.replace(/^(Mit |Zu |Zum |Zur |In den )/, '').split(' ')
  const max = Math.max(6, Math.floor(w(h) / (labelSize(h) * 0.55)))
  let out = ''
  for (const word of words) {
    if ((out + ' ' + word).trim().length > max) break
    out = (out + ' ' + word).trim()
  }
  return out || words[0]
}
const arrowOf = h => (h.rect[0] + h.rect[2] / 2 < 30 ? '←' : h.rect[0] + h.rect[2] / 2 > 70 ? '→' : h.rect[1] > 60 ? '↓' : '↑')

const rectStyle = h => ({ left: `${h.rect[0]}%`, top: `${h.rect[1]}%`, width: `${h.rect[2]}%`, height: `${h.rect[3]}%` })

function ariaOf (h) {
  if (h.kind === 'lupe') return t('story.hiddenLupe')
  if (h.kind === 'kiki') return t('story.hiddenSomething')
  let label = h.label
  if (props.isDone(h)) label += `, ${t('story.solvedShort')}`
  else if (props.isLocked(h)) label += `, ${t('story.lockedShort')}`
  return label
}
</script>
