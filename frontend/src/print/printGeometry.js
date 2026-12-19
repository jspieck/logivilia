// Shared helpers of the print renderers (PrintNonogram, PrintLinelog,
// PrintLogical). Sizes are in mm: the printable area of an A4 page with
// 12 mm margins is 186 x 273 mm; the sheet header and rules take the rest.

export const AREA_WIDTH = 186
export const AREA_HEIGHT = 200

/** Cell size in mm so `cols` x `rows` units fit the area, at most `max`. */
export function cellMm (cols, rows, { width = AREA_WIDTH, height = AREA_HEIGHT, max = 9 } = {}) {
  return Math.min(max, width / Math.max(cols, 1), height / Math.max(rows, 1))
}

// Stored encoding: colour k is colors[k - 1], the last colour is the background.
export const fillColour = (colors, k) => (Array.isArray(colors) && colors[k - 1]) || '#000000'

/** Number of fill colours (without the background). */
export const fillCount = colors => (Array.isArray(colors) ? Math.max(colors.length - 1, 1) : 1)

/** Black or white, whichever reads better on `background` (WCAG luminance). */
export function textOn (background) {
  const hex = String(background).replace('#', '').slice(0, 6)
  if (hex.length < 6) return '#000000'
  const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000000' : '#ffffff'
}

/** Grid line width (in cell units) for line i: every fifth line is thicker. */
export const lineWidth = (i, total) => (i === 0 || i === total ? 0.09 : i % 5 === 0 ? 0.06 : 0.025)
