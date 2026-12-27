// Draws the box of a 3D nonogram on a 2D canvas. Geometry comes from
// shared/puzzles/nonogram3dView.js; this file only knows colours and strokes.

// Light falls from above; x sides are darkest. By axis (x, y, z).
const LIGHT = [0.8, 1, 0.91]

const shaded = new Map()
function shade (hex, axis) {
  const key = hex + axis
  if (!shaded.has(key)) {
    const full = hex.length === 4 ? `#${[...hex.slice(1)].map(c => c + c).join('')}` : hex
    const parts = [1, 3, 5].map(i => Math.round(parseInt(full.slice(i, i + 2), 16) * LIGHT[axis]))
    shaded.set(key, `rgb(${parts.join(', ')})`)
  }
  return shaded.get(key)
}

const INK = '#1f2937'
const RED = '#c81e1e'

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ width: number, height: number, ratio: number, scale: number, x: number, y: number }} view
 *   canvas size in CSS pixels, device pixel ratio, pixels per cube, centre
 * @param {object[]} faces visibleFaces()
 * @param {(face: object) => { color: string, ghost?: boolean, outline?: string,
 *   clue?: [number, number] | null, clueState?: 'open' | 'done' | 'short' }} look
 */
export function drawBox (ctx, view, faces, look) {
  const { width, height, ratio, scale, x, y } = view
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  // A face is drawn as a 100 x 100 square: browsers round tiny font sizes.
  const unit = (scale * ratio) / 100
  for (const face of faces) {
    const { color, ghost, outline, clue, clueState } = look(face)
    const { right, down, cx, cy } = face
    ctx.setTransform(right.x * unit, right.y * unit, down.x * unit, down.y * unit,
      (x + cx * scale) * ratio, (y + cy * scale) * ratio)
    ctx.globalAlpha = ghost ? 0.4 : 1
    ctx.fillStyle = shade(color, face.axis)
    ctx.fillRect(-50.5, -50.5, 101, 101)
    ctx.strokeStyle = 'rgba(15, 20, 40, 0.38)'
    ctx.lineWidth = 3
    ctx.strokeRect(-50, -50, 100, 100)
    if (outline) {
      ctx.strokeStyle = outline
      ctx.lineWidth = 9
      ctx.strokeRect(-44, -44, 88, 88)
    }
    if (clue) {
      ctx.globalAlpha = clueState === 'done' ? 0.25 : 1
      ctx.fillStyle = ctx.strokeStyle = clueState === 'short' ? RED : INK
      ctx.lineWidth = 6
      if (clue[1] === 2) {
        ctx.beginPath()
        ctx.arc(0, 0, 37, 0, Math.PI * 2)
        ctx.stroke()
      } else if (clue[1] === 3) {
        ctx.strokeRect(-34, -34, 68, 68)
      }
      ctx.font = `700 ${clue[1] > 1 ? 50 : 62}px system-ui, -apple-system, 'Segoe UI', sans-serif`
      ctx.fillText(String(clue[0]), 0, 4)
    }
  }
  ctx.globalAlpha = 1
}
