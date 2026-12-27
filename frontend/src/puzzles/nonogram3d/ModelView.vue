<template>
  <canvas ref="canvas" class="model-view" role="img" tabindex="0" :aria-label="label" :style="{ cursor }"
          @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="drag = null"
          @pointerleave="hovered = null" @contextmenu.prevent @keydown="onArrow"></canvas>
</template>

<script setup>
// The model in the 3D editor: turns by dragging, and tells which face was
// clicked. Cubes in the layer being drawn have an outline, cubes that need
// attention are red (missing ones see-through).
import { ref, shallowRef, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { axesFor, boxRadius, visibleFaces, faceAt } from '@shared/puzzles/nonogram3dView.js'
import { drawBox } from './drawBox'

const props = defineProps({
  size: { type: Object, required: true }, // { width, height, depth }
  cells: { type: Array, required: true }, // colour per cube, 0 = none
  colors: { type: Array, required: true },
  layer: { type: Object, required: true }, // { axis, index }
  marked: { type: Set, required: true },
  label: { type: String, required: true }
})
// face: { x, y, z, axis (0-2), side (-1 | 1) }, button: 0 left, 2 right
const emit = defineEmits(['face'])

const canvas = ref(null)
const yaw = ref(-0.42)
const pitch = ref(0.5)
const area = ref({ width: 300, height: 300 })
const hovered = shallowRef(null)
const drag = shallowRef(null)

const isThere = index => props.cells[index] > 0 || props.marked.has(index)
const faces = computed(() => visibleFaces(props.size, axesFor(yaw.value, pitch.value), isThere))
const scale = computed(() => (Math.min(area.value.width, area.value.height) / 2 - 6) /
  boxRadius(props.size.width, props.size.height, props.size.depth))
const cursor = computed(() => (drag.value?.moved ? 'grabbing' : hovered.value ? 'pointer' : 'grab'))

function look (face) {
  const value = props.cells[face.index]
  const marked = props.marked.has(face.index)
  const inLayer = [face.x, face.y, face.z][props.layer.axis] === props.layer.index
  const isHovered = hovered.value && hovered.value.index === face.index && hovered.value.axis === face.axis
  return {
    color: value ? props.colors[value - 1] || '#888888' : '#F0686B',
    ghost: !value,
    outline: marked && value ? '#dc2626' : isHovered ? '#2563eb' : inLayer ? 'rgba(121, 87, 213, 0.75)' : undefined
  }
}

let frame = 0
function draw () {
  frame = 0
  const ctx = canvas.value?.getContext('2d')
  if (!ctx) return
  const ratio = window.devicePixelRatio || 1
  const { width, height } = area.value
  if (canvas.value.width !== Math.round(width * ratio) || canvas.value.height !== Math.round(height * ratio)) {
    canvas.value.width = Math.round(width * ratio)
    canvas.value.height = Math.round(height * ratio)
  }
  drawBox(ctx, { width, height, ratio, scale: scale.value, x: width / 2, y: height / 2 }, faces.value, look)
}
const redraw = () => { if (!frame) frame = window.requestAnimationFrame(draw) }
watch([faces, area, hovered, () => props.colors, () => props.layer, () => props.marked], redraw)

const pointOf = event => {
  const box = canvas.value.getBoundingClientRect()
  return { x: event.clientX - box.left, y: event.clientY - box.top }
}
const hit = ({ x, y }) => faceAt(faces.value, (x - area.value.width / 2) / scale.value, (y - area.value.height / 2) / scale.value)

function turnBy (dx, dy) {
  yaw.value += dx
  pitch.value = Math.max(-1.5, Math.min(1.5, pitch.value + dy))
}

// A click acts on the cube, a drag turns the model, wherever it begins.
function onDown (event) {
  const point = pointOf(event)
  canvas.value.setPointerCapture?.(event.pointerId)
  drag.value = { ...point, face: hit(point), button: event.button, moved: false }
}
function onMove (event) {
  const point = pointOf(event)
  const d = drag.value
  if (!d) {
    hovered.value = event.pointerType === 'mouse' ? hit(point) : null
    return
  }
  const [dx, dy] = [point.x - d.x, point.y - d.y]
  if (!d.moved && Math.hypot(dx, dy) < 5) return
  hovered.value = null
  turnBy(-dx * 0.01, dy * 0.01)
  drag.value = { ...d, ...point, moved: true }
}
function onUp () {
  const d = drag.value
  drag.value = null
  if (d && !d.moved && d.face) emit('face', d.face, d.button)
  hovered.value = null
}
function onArrow (event) {
  const turn = { ArrowLeft: [0.26, 0], ArrowRight: [-0.26, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] }[event.key]
  if (!turn) return
  event.preventDefault()
  turnBy(...turn)
}

let observer = null
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect
    // Hidden (test play): keep the last size.
    if (width && height) area.value = { width, height }
  })
  observer.observe(canvas.value)
  redraw()
})
onBeforeUnmount(() => {
  observer?.disconnect()
  window.cancelAnimationFrame(frame)
})
</script>

<style lang="scss" scoped>
.model-view {
  display: block;
  width: 100%;
  height: 380px;
  border-radius: 10px;
  background: var(--lv-surface-3, #f3f5f8);
  touch-action: none;

  &:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }

  @media (max-width: 600px) { height: 300px; }
}
</style>
