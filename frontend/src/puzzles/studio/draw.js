// Canvas drawing for the Bildstudio. A canvas, not the editors' SVG: it is
// redrawn on every step of a slider.
import { cluesOf } from '@shared/puzzles/nonogramEditor.js'
import { textColorFor } from '../engine/colors'

function prepare (canvas, width, height) {
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  const context = canvas.getContext('2d')
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  return context
}

/**
 * Draws a grid into maxWidth x maxHeight. With the same `ratio` the picture
 * always covers exactly the same area, whatever its number of cells: cells
 * may be a touch off square for it. The clues get a margin of fixed size.
 * @param {HTMLCanvasElement} canvas
 * @param {{ grid: number[][], colors: string[] }} picture colors: fills, then the background
 * @param {{ maxWidth: number, maxHeight: number, ratio?: number, lines?: boolean, clues?: boolean, marks?: { x: number, y: number }[] }} options
 */
export function drawGrid (canvas, { grid, colors }, { maxWidth, maxHeight, ratio = 0, lines = true, clues = false, marks = [] }) {
  const height = grid.length
  const width = grid[0].length
  const margin = clues ? Math.round(Math.min(maxWidth, maxHeight) * CLUE_SHARE) : 0
  // Very flat or tall crops cannot follow the ratio (at least 5 cells a side).
  const own = width / height
  const shape = ratio && Math.abs(own / ratio - 1) < 0.12 ? ratio : own
  const boxWidth = Math.floor(Math.min(maxWidth - margin - 1, (maxHeight - margin - 1) * shape))
  const boxHeight = Math.floor(boxWidth / shape)
  const context = prepare(canvas, margin + boxWidth + 1, margin + boxHeight + 1)
  // Cell borders on whole pixels, so everything stays crisp.
  const left = x => Math.round(x * boxWidth / width)
  const top = y => Math.round(y * boxHeight / height)
  const fillCell = (x, y, inset = 0) => context.fillRect(left(x) + inset, top(y) + inset, left(x + 1) - left(x) - inset, top(y + 1) - top(y) - inset)
  context.translate(margin, margin)

  if (clues) drawClues(context, cluesOf(grid), { colors, margin, left, top, ink: getComputedStyle(canvas).color })

  context.fillStyle = colors[colors.length - 1]
  context.fillRect(0, 0, boxWidth, boxHeight)
  grid.forEach((row, y) => row.forEach((value, x) => {
    if (!value) return
    context.fillStyle = colors[value - 1]
    fillCell(x, y)
  }))

  const rule = (step, style) => {
    context.strokeStyle = style
    context.lineWidth = 1
    context.beginPath()
    for (let x = 0; x <= width; x += step) { context.moveTo(left(x) + 0.5, 0); context.lineTo(left(x) + 0.5, boxHeight) }
    for (let y = 0; y <= height; y += step) { context.moveTo(0, top(y) + 0.5); context.lineTo(boxWidth, top(y) + 0.5) }
    context.stroke()
  }
  const cell = boxWidth / width
  if (lines && cell > 4) {
    rule(1, 'rgba(120, 128, 140, 0.45)')
    rule(5, 'rgba(31, 41, 55, 0.8)')
  }
  context.strokeStyle = '#1f2937'
  context.lineWidth = 1
  context.strokeRect(0.5, 0.5, boxWidth, boxHeight)

  context.strokeStyle = '#dc2626'
  context.fillStyle = 'rgba(220, 38, 38, 0.2)'
  context.lineWidth = Math.min(2, cell / 4)
  for (const { x, y } of marks) {
    fillCell(x, y, 1)
    context.strokeRect(left(x) + 1.5, top(y) + 1.5, left(x + 1) - left(x) - 2, top(y + 1) - top(y) - 2)
  }
}

// Part of the drawing area kept free for the clues on the left and on top.
const CLUE_SHARE = 0.24

/** The clues beside the picture, made to fit the margin (left out if they would be too small to read). */
function drawClues (context, { rowClues, columnClues }, { colors, margin, left, top, ink }) {
  const coloured = colors.length > 2
  const slots = lists => margin / Math.max(1, ...lists.map(list => list.length))
  const number = (x, y, w, h, [colour, length]) => {
    if (coloured) {
      context.fillStyle = colors[colour - 1]
      context.fillRect(x + 1, y + 1, w - 1, h - 1)
    }
    context.font = `600 ${Math.round(Math.min(w, h) * 0.65)}px system-ui, sans-serif`
    context.fillStyle = coloured ? textColorFor(colors[colour - 1]) : ink
    context.fillText(String(length), x + w / 2, y + h / 2 + 1)
  }
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  const slotWidth = Math.min(20, slots(rowClues))
  const slotHeight = Math.min(20, slots(columnClues))
  if (Math.min(slotWidth, top(1)) >= 7) {
    rowClues.forEach((list, y) => list.forEach((clue, i) =>
      number(-(list.length - i) * slotWidth, top(y), slotWidth, top(y + 1) - top(y), clue)))
  }
  if (Math.min(slotHeight, left(1)) >= 7) {
    columnClues.forEach((list, x) => list.forEach((clue, i) =>
      number(left(x), -(list.length - i) * slotHeight, left(x + 1) - left(x), slotHeight, clue)))
  }
}

/**
 * The source picture with the crop frame, tapped points and the brush. `pixels` (RGBA,
 * width x height) can be reused while only the frame moves.
 */
export function drawSource (canvas, pixels, width, height, { crop, picks, brush }) {
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  const context = canvas.getContext('2d')
  context.putImageData(new ImageData(pixels, width, height), 0, 0)
  const x0 = crop.x * width
  const y0 = crop.y * height
  const w = crop.w * width
  const h = crop.h * height
  // Outside the frame: dimmed.
  context.fillStyle = 'rgba(60, 60, 70, 0.6)'
  context.beginPath()
  context.rect(0, 0, width, height)
  context.rect(x0, y0, w, h)
  context.fill('evenodd')
  context.strokeStyle = '#7957d5'
  context.lineWidth = 2
  context.strokeRect(x0 + 1, y0 + 1, Math.max(0, w - 2), Math.max(0, h - 2))
  // Handles on the corners.
  context.fillStyle = '#ffffff'
  for (const [x, y] of [[x0, y0], [x0 + w, y0], [x0, y0 + h], [x0 + w, y0 + h]]) {
    const hx = Math.min(width - 9, Math.max(1, x - 4))
    const hy = Math.min(height - 9, Math.max(1, y - 4))
    context.fillRect(hx, hy, 8, 8)
    context.strokeRect(hx, hy, 8, 8)
  }
  for (const pick of picks) {
    context.beginPath()
    context.arc(pick.x * width, pick.y * height, 5, 0, 2 * Math.PI)
    context.fillStyle = '#f2b544'
    context.strokeStyle = '#262664'
    context.fill()
    context.stroke()
  }
  if (brush) {
    context.beginPath()
    context.arc(brush.x * width, brush.y * height, brush.radius * Math.max(width, height), 0, 2 * Math.PI)
    context.strokeStyle = '#ffffff'
    context.lineWidth = 4
    context.stroke()
    context.strokeStyle = brush.keep ? '#15803d' : '#b91c1c'
    context.lineWidth = 2
    context.stroke()
  }
}
