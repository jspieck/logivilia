import { KINDS } from '../core/sim.js'
/** What makes each animal special, in a few words, and "vom …". */
export const ANIMALS = [
  { ...KINDS[0], trait: 'läuft am weitesten', from: 'vom Fuchs' },
  { ...KINDS[1], trait: 'schießt am härtesten', from: 'vom Hasen' },
  { ...KINDS[2], trait: 'schwer, schiebt andere weg', from: 'vom Dachs' },
  { ...KINDS[3], trait: 'hüpft über andere drüber', from: 'vom Frosch' }
]
export const PAIR = ['Fuchs und Hase', 'Dachs und Frosch']
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
