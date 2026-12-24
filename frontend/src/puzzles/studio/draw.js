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
 * Draws a grid as large as fits into maxWidth x maxHeight.
 * @param {HTMLCanvasElement} canvas
 * @param {{ grid: number[][], colors: string[] }} picture colors: fills, then the background
 * @param {{ maxWidth: number, maxHeight: number, lines?: boolean, clues?: boolean, marks?: { x: number, y: number }[] }} options
 */
export function drawGrid (canvas, { grid, colors }, { maxWidth, maxHeight, lines = true, clues = false, marks = [] }) {
  const height = grid.length
  const width = grid[0].length
  const { rowClues, columnClues } = clues ? cluesOf(grid) : { rowClues: [], columnClues: [] }
  const rowSlots = Math.max(0, ...rowClues.map(c => c.length))
  const columnSlots = Math.max(0, ...columnClues.map(c => c.length))
  const cell = Math.min(34, Math.max(1, Math.floor(Math.min((maxWidth - 2) / (width + rowSlots), (maxHeight - 2) / (height + columnSlots)))))
  const left = rowSlots * cell
  const top = columnSlots * cell
  const context = prepare(canvas, left + width * cell + 1, top + height * cell + 1)

  if (clues && cell >= 8) {
    const coloured = colors.length > 2
    context.font = `600 ${Math.round(cell * 0.6)}px system-ui, sans-serif`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    const ink = getComputedStyle(canvas).color
    const number = (x, y, [colour, length]) => {
      if (coloured) {
        context.fillStyle = colors[colour - 1]
        context.fillRect(x + 1, y + 1, cell - 1, cell - 1)
      }
      context.fillStyle = coloured ? textColorFor(colors[colour - 1]) : ink
      context.fillText(String(length), x + cell / 2, y + cell / 2 + 1)
    }
    rowClues.forEach((list, y) => list.forEach((c, i) => number(left - (list.length - i) * cell, top + y * cell, c)))
    columnClues.forEach((list, x) => list.forEach((c, i) => number(left + x * cell, top - (list.length - i) * cell, c)))
  }

  context.translate(left, top)
  context.fillStyle = colors[colors.length - 1]
  context.fillRect(0, 0, width * cell, height * cell)
  grid.forEach((row, y) => row.forEach((value, x) => {
    if (!value) return
    context.fillStyle = colors[value - 1]
    context.fillRect(x * cell, y * cell, cell, cell)
  }))

  const rule = (step, style) => {
    context.strokeStyle = style
    context.lineWidth = 1
    context.beginPath()
    for (let x = 0; x <= width; x += step) { context.moveTo(x * cell + 0.5, 0); context.lineTo(x * cell + 0.5, height * cell) }
    for (let y = 0; y <= height; y += step) { context.moveTo(0, y * cell + 0.5); context.lineTo(width * cell, y * cell + 0.5) }
    context.stroke()
  }
  if (lines && cell > 4) {
    rule(1, 'rgba(120, 128, 140, 0.45)')
    rule(5, 'rgba(31, 41, 55, 0.8)')
  }
  context.strokeStyle = '#1f2937'
  context.strokeRect(0.5, 0.5, width * cell, height * cell)

  context.strokeStyle = '#dc2626'
  context.fillStyle = 'rgba(220, 38, 38, 0.2)'
  context.lineWidth = Math.min(2, cell / 4)
  for (const { x, y } of marks) {
    context.fillRect(x * cell + 1, y * cell + 1, cell - 1, cell - 1)
    context.strokeRect(x * cell + 1.5, y * cell + 1.5, cell - 2, cell - 2)
  }
}

/** The source picture: `pixels` (RGBA, width x height), the crop frame and tapped points. */
export function drawSource (canvas, pixels, width, height, { crop, picks }) {
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  context.putImageData(new ImageData(pixels, width, height), 0, 0)
  context.strokeStyle = '#7957d5'
  context.lineWidth = 2
  context.strokeRect(crop.x * width + 1, crop.y * height + 1, crop.w * width - 2, crop.h * height - 2)
  for (const { x, y } of picks) {
    context.beginPath()
    context.arc(x * width, y * height, 5, 0, 2 * Math.PI)
    context.fillStyle = '#f2b544'
    context.strokeStyle = '#262664'
    context.fill()
    context.stroke()
  }
}
