<template>
  <svg class="qr" :viewBox="`0 0 ${size} ${size}`" shape-rendering="crispEdges" role="img" :aria-label="value">
    <rect :width="size" :height="size" fill="#ffffff" />
    <path :d="path" fill="#000000" />
  </svg>
</template>

<script setup>
// A QR code for `value` (a URL), drawn as one SVG path so it prints sharply.
import { computed } from 'vue'
import qrcode from 'qrcode-generator'

const props = defineProps({
  value: { type: String, required: true }
})

const MARGIN = 2

const code = computed(() => {
  const qr = qrcode(0, 'M')
  qr.addData(props.value)
  qr.make()
  return qr
})

const size = computed(() => code.value.getModuleCount() + MARGIN * 2)

const path = computed(() => {
  const qr = code.value
  const n = qr.getModuleCount()
  let d = ''
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (qr.isDark(y, x)) d += `M${x + MARGIN} ${y + MARGIN}h1v1h-1z`
    }
  }
  return d
})
</script>

<style scoped>
.qr { display: block; width: 100%; height: auto; }
</style>
