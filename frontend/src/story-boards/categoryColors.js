// A logical's category colours in the stories: the site's six (same order, see
// @/puzzles/logical/categoryColors.js) as inks on old paper. `fg` keeps at
// least 4.5:1 on `bg`; `dot` is the strong tone.
const INKS = [
  { fg: '#5a2a55', bg: '#ead8dc', dot: '#8c4a84' }, // plum
  { fg: '#17474c', bg: '#d3e0d6', dot: '#2f7a7f' }, // petrol
  { fg: '#6b4205', bg: '#f5dfa9', dot: '#c0831c' }, // brass
  { fg: '#2a4170', bg: '#d8dde2', dot: '#4a6aa5' }, // night blue
  { fg: '#852a22', bg: '#f1d3c4', dot: '#b8493c' }, // carriage red
  { fg: '#3b5220', bg: '#dfe3bf', dot: '#6c8a35' } // moss
]
const NEUTRAL = { fg: '#3d392e', bg: '#e9dfc8', dot: '#857a62' }

/** @param {number} index attribute index */
export const categoryColor = index => (Number.isInteger(index) && index >= 0 ? INKS[index % INKS.length] : NEUTRAL)
