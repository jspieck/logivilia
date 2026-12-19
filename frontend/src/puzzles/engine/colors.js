// Black or white text, whichever reads better on the given background
// (relative luminance per WCAG).
export function textColorFor (background, dark = '#000000', light = '#ffffff') {
  const hex = background.charAt(0) === '#' ? background.substring(1, 7) : background
  const channels = [0, 2, 4].map(i => parseInt(hex.substring(i, i + 2), 16) / 255)
  const [r, g, b] = channels.map(c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)))
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance > 0.179 ? dark : light
}

/** "#fff", "#FFFFFF", "white" and the like. */
export function isWhite (color) {
  const c = String(color || '').trim().toLowerCase()
  return c === 'white' || c === '#fff' || c === '#ffffff' || c === '#ffffffff'
}

/**
 * The colour to paint the empty board in while playing: the puzzle's
 * background colour (stored last in `colors`) unless it is white, where the
 * board keeps its theme colour (soft grey in dark mode). Without this, a
 * puzzle with a coloured background and white as a fill colour shows white
 * cells on a white board.
 * @param {string[]} colors fill colours, then the background
 * @returns {string | null}
 */
export function playBackground (colors) {
  const background = Array.isArray(colors) && colors.length ? colors[colors.length - 1] : null
  return background && !isWhite(background) ? background : null
}
