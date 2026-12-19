<template>
  <div class="nut nut-spot">
    <p class="nut-intro">{{ d.task }} <strong>{{ t('story.nut.found', { n: hits.length, total: d.targetCount }) }}</strong></p>
    <div
      ref="picture"
      class="spot-picture"
      role="button"
      tabindex="0"
      :aria-label="t('story.nut.spotPicture')"
      @click="onClick"
      @keydown.enter.prevent="keyClick"
      @keydown.space.prevent="keyClick"
      @keydown.left.prevent="moveCursor(-4, 0)"
      @keydown.right.prevent="moveCursor(4, 0)"
      @keydown.up.prevent="moveCursor(0, -4)"
      @keydown.down.prevent="moveCursor(0, 4)"
      @focus="focused = true"
      @blur="focused = false"
    >
      <img v-if="imageUrl" :src="imageUrl" alt="" />
      <!-- Placeholder close-up of the suitcase (160 x 90 = 16:9). -->
      <svg v-else viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true">
        <rect width="160" height="90" fill="#2c2c5e" />
        <rect y="62" width="160" height="28" fill="#3d3d70" />
        <path d="M80 0 L40 70 L120 70 Z" fill="#f2b544" opacity=".08" />
        <rect x="40" y="26" width="80" height="44" rx="5" fill="#8b5a2b" />
        <rect x="40" y="26" width="80" height="6" rx="3" fill="#a06a36" />
        <rect x="66" y="18" width="28" height="10" rx="4" fill="none" stroke="#6a4320" stroke-width="3" />
        <rect x="71" y="34" width="18" height="8" rx="2" fill="#c6c6d4" />
        <text x="80" y="40" text-anchor="middle" font-size="5" fill="#1d1d4a">3 7 1</text>
        <g fill="#e4572e"><ellipse cx="55" cy="25" rx="4" ry="2" /><ellipse cx="80" cy="22" rx="3" ry="2" /><ellipse cx="100" cy="24" rx="4" ry="2" /><ellipse cx="62" cy="76" rx="3" ry="2" /><ellipse cx="96" cy="78" rx="3" ry="2" /></g>
        <rect x="124" y="44" width="36" height="5" fill="#8b5a2b" />
        <rect x="128" y="49" width="3" height="16" fill="#6a4320" /><rect x="154" y="49" width="3" height="16" fill="#6a4320" />
        <g fill="#8fbfe9" opacity=".85"><ellipse cx="135" cy="70" rx="8" ry="2" /><ellipse cx="150" cy="74" rx="6" ry="1.6" /><circle cx="130" cy="43" r="1.5" /><circle cx="146" cy="42" r="1.5" /><circle cx="138" cy="47" r="1.2" /></g>
      </svg>
      <span v-for="h in hits" :key="h.id" class="spot-found" :style="rectStyle(h.rect)"></span>
      <span v-if="miss" :key="miss.n" class="spot-miss" :style="{ left: `${miss.x}%`, top: `${miss.y}%` }"></span>
      <span v-if="focused" class="spot-cursor" :style="{ left: `${cursor[0]}%`, top: `${cursor[1]}%` }"></span>
    </div>
    <p class="nut-keyhelp">{{ t('story.nut.spotKeys') }}</p>
    <ul class="spot-list" aria-live="polite">
      <li v-for="h in hits" :key="h.id">{{ h.label }}</li>
    </ul>
  </div>
</template>

<script setup>
// Kopfnuss "Im Bild suchen": click the details in a picture. Each click goes
// to the server with the earlier hits; it answers which targets were hit.
// Misses cost nothing. Keyboard: arrows move a cursor, Enter clicks.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { storyImage } from '../index.js'

const props = defineProps({
  riddle: { type: Object, required: true },
  caseId: { type: String, required: true },
  check: { type: Function, required: true }
})
const emit = defineEmits(['solved'])
const { t } = useI18n()

const d = computed(() => props.riddle.data)
const imageUrl = computed(() => storyImage(props.caseId, d.value.image))
const picture = ref(null)
const hits = ref([])
const points = ref([])
const miss = ref(null)
const busy = ref(false)
const focused = ref(false)
const cursor = ref([50, 50])
let missCount = 0

const rectStyle = r => ({ left: `${r[0]}%`, top: `${r[1]}%`, width: `${r[2]}%`, height: `${r[3]}%` })

async function tryPoint (x, y) {
  if (busy.value || hits.value.length === d.value.targetCount) return
  busy.value = true
  try {
    const reply = await props.check({ points: [...points.value, [x, y]] })
    const hitIds = new Set(hits.value.map(h => h.id))
    const fresh = (reply.hits || []).filter(h => !hitIds.has(h.id))
    if (fresh.length) {
      points.value.push([x, y])
      hits.value = reply.hits
    } else {
      miss.value = { x, y, n: ++missCount }
    }
    if (reply.solved) emit('solved', reply)
  } finally {
    busy.value = false
  }
}

function onClick (event) {
  const r = picture.value.getBoundingClientRect()
  tryPoint(((event.clientX - r.left) / r.width) * 100, ((event.clientY - r.top) / r.height) * 100)
}
function keyClick () {
  tryPoint(cursor.value[0], cursor.value[1])
}
function moveCursor (dx, dy) {
  cursor.value = [Math.max(0, Math.min(100, cursor.value[0] + dx)), Math.max(0, Math.min(100, cursor.value[1] + dy))]
}
</script>
