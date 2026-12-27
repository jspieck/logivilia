// Moving and zooming a grid board on touch screens, without a mode to switch.
//
// One finger on the grid draws (useGridPointer), so moving needs something
// else. Three ways, all handled here:
//   - Two fingers anywhere on the board (grid, clues, toolbar, margins):
//     moving them scrolls, spreading them changes the cell size. The grid
//     point between the fingers stays under them. When one finger lifts, the
//     other goes on scrolling.
//   - The joystick in the floating bar (BoardDock.vue, marked data-pan): hold
//     it and push a little in any direction; the page keeps scrolling that way,
//     faster the further it is pushed, until it is let go. So it needs hardly
//     any room, which it does not have at the bottom of the screen.
//   - Hold the joystick with one finger and drag anywhere with another.
//
// Built on touch events, not pointer events: event.touches always lists every
// finger, wherever it landed, and cancelling the event reliably keeps the
// browser from scrolling or zooming at the same time.

import { nextTick, onMounted, onBeforeUnmount } from 'vue'

// Joystick: px the finger must move before it counts, px for full speed, and
// that speed in px per second.
const STICK_DEAD = 6
const STICK_REACH = 60
const STICK_SPEED = 1500
// How far the knob itself moves, in px.
const KNOB_REACH = 13

/**
 * @param {object} options
 * @param {import('vue').Ref<number>} options.cellSize  the zoom's cell size
 * @param {(size: number) => void} options.setCellSize
 * @param {number} [options.min]  smallest cell size in px
 * @param {number} [options.max]  largest cell size in px
 * @param {() => HTMLElement|null} options.root  the board; fingers outside it are left alone
 * @param {() => Element|null} options.grid  the element whose top-left is cell 0/0
 * @param {() => void} [options.onPinchStart]  drop the stroke the first finger began
 */
export function usePinchZoom ({ cellSize, setCellSize, min = 12, max = 64, root, grid, onPinchStart }) {
  // null, { kind: 'pinch', ... } or { kind: 'pan', id, x, y } or { kind: 'stick', ... }
  let gesture = null

  const onBoard = touch => Boolean(root()?.contains(touch.target))
  const onHandle = touch => Boolean(touch.target.closest?.('[data-pan]'))
  const distance = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
  const centre = (a, b) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 })
  const pan = touch => ({ kind: 'pan', id: touch.identifier, x: touch.clientX, y: touch.clientY })

  // --- Joystick: scrolls once per frame while it is pushed ---
  let frame = 0
  let knob = null

  function stick (touch) {
    knob = touch.target.closest('[data-pan]')
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(at => scrollOn(at, at))
    // x, y: where the finger came down; dx, dy: scroll speed in px per second;
    // restX, restY: fractions of a pixel not scrolled yet.
    return { kind: 'stick', id: touch.identifier, x: touch.clientX, y: touch.clientY, dx: 0, dy: 0, restX: 0, restY: 0 }
  }

  function push (touch) {
    const x = touch.clientX - gesture.x
    const y = touch.clientY - gesture.y
    const far = Math.hypot(x, y)
    const strength = Math.min(Math.max((far - STICK_DEAD) / (STICK_REACH - STICK_DEAD), 0), 1)
    // Slow at first, for small corrections. A push that is nearly straight is
    // meant straight.
    const speed = far ? STICK_SPEED * strength ** 1.6 / far : 0
    gesture.dx = Math.abs(x) < Math.abs(y) * 0.35 ? 0 : x * speed
    gesture.dy = Math.abs(y) < Math.abs(x) * 0.35 ? 0 : y * speed
    const shift = far ? Math.min(far, KNOB_REACH) / far : 0
    knob?.style.setProperty('--knob', `${x * shift}px, ${y * shift}px`)
  }

  function scrollOn (at, before) {
    if (gesture?.kind !== 'stick') return
    // At most 50 ms at once, so a stutter does not make the page jump.
    const seconds = Math.min(at - before, 50) / 1000
    gesture.restX += gesture.dx * seconds
    gesture.restY += gesture.dy * seconds
    const x = Math.trunc(gesture.restX)
    const y = Math.trunc(gesture.restY)
    gesture.restX -= x
    gesture.restY -= y
    if (x || y) scrollBy(grid(), x, y)
    frame = requestAnimationFrame(next => scrollOn(next, at))
  }

  function releaseStick () {
    cancelAnimationFrame(frame)
    knob?.style.removeProperty('--knob')
    knob = null
  }

  function begin (touches) {
    const handle = touches.find(onHandle)
    const free = touches.filter(touch => touch !== handle)
    if (handle) return free.length ? pan(free[0]) : stick(handle)
    const rect = grid()?.getBoundingClientRect()
    if (!rect) return null
    const [a, b] = free
    const c = centre(a, b)
    return {
      kind: 'pinch',
      startDistance: Math.max(distance(a, b), 1),
      startSize: cellSize.value,
      // The grid point under the fingers, in cells.
      anchor: { x: (c.x - rect.left) / cellSize.value, y: (c.y - rect.top) / cellSize.value }
    }
  }

  function onStart (event) {
    const touches = [...event.touches]
    if (!touches.some(onBoard)) return
    if (touches.length < 2 && !onHandle(touches[0])) return
    // Not cancelable: the browser is scrolling already, let it finish.
    if (!event.cancelable) return
    event.preventDefault()
    // Also when a finger joins a running gesture: the grid may have begun a
    // stroke with it. The gesture goes on from where the fingers are now.
    onPinchStart && onPinchStart()
    releaseStick()
    gesture = begin(touches)
  }

  function onMove (event) {
    if (!gesture) return
    if (event.cancelable) event.preventDefault()
    const touches = [...event.touches]
    if (gesture.kind !== 'pinch') {
      const touch = touches.find(({ identifier }) => identifier === gesture.id)
      if (!touch) return
      if (gesture.kind === 'stick') { push(touch); return }
      const dx = gesture.x - touch.clientX
      const dy = gesture.y - touch.clientY
      gesture.x = touch.clientX
      gesture.y = touch.clientY
      scrollBy(grid(), dx, dy)
      return
    }
    const [a, b] = touches
    if (!b) return
    const size = Math.round(Math.min(Math.max(gesture.startSize * distance(a, b) / gesture.startDistance, min), max))
    if (size !== cellSize.value) setCellSize(size)
    const { anchor } = gesture
    const c = centre(a, b)
    // After the re-render, scroll so the anchor point is back under the fingers.
    // Vue re-renders once per tick, so a burst of moves costs one render.
    nextTick(() => {
      const el = grid()
      const rect = el?.getBoundingClientRect()
      if (rect) scrollBy(el, rect.left + anchor.x * cellSize.value - c.x, rect.top + anchor.y * cellSize.value - c.y)
    })
  }

  function onEnd (event) {
    if (!gesture) return
    const touches = [...event.touches]
    releaseStick()
    if (touches.length === 0) gesture = null
    else if (touches.length === 1) gesture = onHandle(touches[0]) ? stick(touches[0]) : pan(touches[0])
    else gesture = begin(touches)
  }

  // On the window: a second finger may land outside the board.
  onMounted(() => {
    window.addEventListener('touchstart', onStart, { passive: false })
    window.addEventListener('touchmove', onMove, { passive: false })
    window.addEventListener('touchend', onEnd)
    window.addEventListener('touchcancel', onEnd)
  })
  onBeforeUnmount(() => {
    gesture = null
    releaseStick()
    window.removeEventListener('touchstart', onStart)
    window.removeEventListener('touchmove', onMove)
    window.removeEventListener('touchend', onEnd)
    window.removeEventListener('touchcancel', onEnd)
  })
}

// Scrolls the nearest scrollable ancestors of `el` (then the window) by
// dx/dy px, each taking as much as it can.
function scrollBy (el, dx, dy) {
  for (let node = el?.parentElement; node && (Math.abs(dx) >= 1 || Math.abs(dy) >= 1); node = node.parentElement) {
    if (node === document.body || node === document.documentElement) break
    const style = getComputedStyle(node)
    if (/(auto|scroll)/.test(style.overflowX)) dx -= take(node, 'scrollLeft', dx, node.scrollWidth - node.clientWidth)
    if (/(auto|scroll)/.test(style.overflowY)) dy -= take(node, 'scrollTop', dy, node.scrollHeight - node.clientHeight)
  }
  if (Math.abs(dx) >= 1 || Math.abs(dy) >= 1) window.scrollBy(dx, dy)
}

function take (node, prop, delta, limit) {
  const before = node[prop]
  node[prop] = Math.min(Math.max(before + delta, 0), Math.max(limit, 0))
  return node[prop] - before
}
