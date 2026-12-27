// One colour per puzzle type, used wherever types are told apart by colour
// (user area tiles, charts, pills). `soft` is a tint for backgrounds, `text`
// the colour for text or icons placed on `main`. In dark mode navy would
// vanish on the dark page, so each type has a dark variant; the getters
// read the active theme (reactive), so templates update when it changes.
import { activeTheme } from '@/settings/theme'

const LIGHT = {
  logical: { main: '#262664', soft: '#e8e8f3', text: '#ffffff' },
  nonogram: { main: '#7957d5', soft: '#efeafc', text: '#ffffff' },
  linelog: { main: '#f2b544', soft: '#fdf3dc', text: '#262664' },
  blocklog: { main: '#2a9d8f', soft: '#e3f4f2', text: '#ffffff' },
  nonogram3d: { main: '#c2407a', soft: '#fbe7ef', text: '#ffffff' }
}

const DARK = {
  logical: { main: '#8f93e8', soft: '#262650', text: '#121226' },
  nonogram: { main: '#9c80ea', soft: '#2f2a5c', text: '#121226' },
  linelog: { main: '#f2b544', soft: '#3b3016', text: '#262664' },
  blocklog: { main: '#4cc3b5', soft: '#173a36', text: '#121226' },
  nonogram3d: { main: '#ec85ae', soft: '#43202f', text: '#121226' }
}

const current = type => (activeTheme.value === 'dark' ? DARK : LIGHT)[type]

export const TYPE_COLORS = Object.fromEntries(Object.keys(LIGHT).map(type => [type, {
  get main () { return current(type).main },
  get soft () { return current(type).soft },
  get text () { return current(type).text }
}]))

export const PUZZLE_TYPES = Object.keys(LIGHT)

/** @param {string} type */
export const typeColor = type => (TYPE_COLORS[type] || TYPE_COLORS.logical).main
