// Colours of a Logikrätsel's categories, by attribute index: relation chips
// under the clues and the category names in the helper grid share them.
// `fg` on `bg` keeps at least 4.5:1 contrast; `dot` is the strong tone.
// Dark mode has its own set (light text on a deep tint); it follows the
// active theme, so templates that call categoryColor() repaint on a switch.

import { activeTheme } from '@/settings/theme'

const LIGHT = [
  { fg: '#4b33a8', bg: '#efeafd', dot: '#7957d5' }, // violet
  { fg: '#0d5f58', bg: '#dcf2ee', dot: '#14a090' }, // teal
  { fg: '#7a4300', bg: '#fdeed6', dot: '#e08a12' }, // amber
  { fg: '#1c4f96', bg: '#e3edfb', dot: '#3b7dd8' }, // blue
  { fg: '#8a1f4f', bg: '#fbe6ef', dot: '#d4548a' }, // pink
  { fg: '#3d5a12', bg: '#e9f3dc', dot: '#6e9a2c' } // green
]

const DARK = [
  { fg: '#c9b8ff', bg: '#2f2760', dot: '#9b80f0' }, // violet
  { fg: '#7fe0d2', bg: '#143a37', dot: '#2fbfac' }, // teal
  { fg: '#f5c77e', bg: '#3d2c12', dot: '#e9a23b' }, // amber
  { fg: '#a9c9ff', bg: '#1b2f52', dot: '#5c97ea' }, // blue
  { fg: '#ffadd0', bg: '#47203a', dot: '#e06a9e' }, // pink
  { fg: '#bfe38b', bg: '#29381a', dot: '#8bbd43' } // green
]

const NEUTRAL_LIGHT = { fg: '#3d3a52', bg: '#f1eff7', dot: '#8b879e' }
const NEUTRAL_DARK = { fg: '#d6d4ea', bg: '#2a2a4b', dot: '#8b879e' }

/** @param {number} index attribute index */
export function categoryColor (index) {
  const dark = activeTheme.value === 'dark'
  const palette = dark ? DARK : LIGHT
  if (Number.isInteger(index) && index >= 0) return palette[index % palette.length]
  return dark ? NEUTRAL_DARK : NEUTRAL_LIGHT
}
