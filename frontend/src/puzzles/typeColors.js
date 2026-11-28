// One colour per puzzle type, used wherever types are told apart by colour
// (user area tiles, charts, pills). `soft` is a light tint for backgrounds,
// `text` the colour for text or icons placed on `main`.
export const TYPE_COLORS = {
  logical: { main: '#262664', soft: '#e8e8f3', text: '#ffffff' },
  nonogram: { main: '#7957d5', soft: '#efeafc', text: '#ffffff' },
  linelog: { main: '#f2b544', soft: '#fdf3dc', text: '#262664' }
}

export const PUZZLE_TYPES = Object.keys(TYPE_COLORS)

/** @param {string} type */
export const typeColor = type => (TYPE_COLORS[type] || TYPE_COLORS.logical).main
