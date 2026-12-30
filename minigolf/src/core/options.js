// The rules people can choose. normalize() accepts anything from outside.
import { COURSES, SETS } from '../courses/courses.js'

const MIX = 'bunt'
/** Rounds of up to ten courses; besides these, tour may be the id of a single course. */
export const TOURS = { ...Object.fromEntries(SETS.map((t, i) => [t.id, `${t.name}, Bahn ${i * 10 + 1} bis ${i * 10 + 10}`])), [MIX]: 'Bunt gemischt aus allen' }
export const LENGTHS = { ganz: 'Zehn', vorn: 'Erste fünf', hinten: 'Letzte fünf' }
export const TURNS = { reihum: 'Reihum', nacheinander: 'Nacheinander', zugleich: 'Alle zugleich' }
/** Everyone at once: seconds left after the first is done, and what the late ones get on top of the worst who made it. */
export const FINISHES = [15, 25, 40, 60]
export const LATE = [1, 2, 3, 5]
export const TIMES = [0, 30, 60, 90]
export const LEVEL_NAMES = { leicht: 'Leicht', normal: 'Mittel', stark: 'Stark' }

/** room: a time limit is needed there, so that nobody has to wait for ever. */
export function normalize (o, { room = false } = {}) {
  const pick = (v, list, usual) => (list.includes(v) ? v : usual)
  return {
    tour: pick(o?.tour, [...Object.keys(TOURS), ...COURSES.map(c => c.id)], SETS[0].id),
    length: pick(o?.length, Object.keys(LENGTHS), 'ganz'),
    turns: pick(o?.turns, Object.keys(TURNS), 'reihum'),
    bump: o?.bump !== false,
    finish: pick(o?.finish, FINISHES, 25),
    late: pick(o?.late, LATE, 2),
    time: pick(o?.time, room ? TIMES.slice(1) : TIMES, room ? 60 : 0),
    bots: pick(o?.bots, [0, 1, 2, 3], room ? 0 : 1),
    level: pick(o?.level, Object.keys(LEVEL_NAMES), 'normal')
  }
}

/** Numbers of the courses that are played, in order. The mix goes from easy to hard, too. */
export function tourOf ({ tour, length }, random = Math.random) {
  const single = COURSES.findIndex(c => c.id === tour)
  if (single >= 0) return [single]
  let list = COURSES.map((_, i) => i)
  if (tour === MIX) {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]] }
    return list.slice(0, length === 'ganz' ? 10 : 5).sort((a, b) => a - b)
  }
  const from = Math.max(0, SETS.findIndex(t => t.id === tour)) * 10
  list = list.slice(from, from + 10)
  return length === 'vorn' ? list.slice(0, 5) : length === 'hinten' ? list.slice(5) : list
}

const nameOf = ({ tour, length }) => {
  const single = COURSES.findIndex(c => c.id === tour), set = SETS.find(t => t.id === tour)
  if (single >= 0) return `Nur Bahn ${single + 1}, ${COURSES[single].name}`
  if (!set) return `${length === 'ganz' ? 'Zehn' : 'Fünf'} Bahnen, bunt gemischt`
  const list = tourOf({ tour, length })
  return `${set.name}, Bahn ${list[0] + 1} bis ${list.at(-1) + 1}`
}
export const describe = o => [
  nameOf(o),
  { reihum: 'jeder schlägt reihum einmal', nacheinander: 'einer locht ein, dann kommt der nächste', zugleich: 'alle spielen zugleich' }[o.turns],
  o.bump ? 'Kugeln stoßen sich an' : 'Kugeln stören sich nicht',
  o.turns === 'zugleich' ? `nach dem Ersten bleiben ${o.finish} Sekunden` : o.time ? `${o.time} Sekunden pro Schlag` : 'ohne Zeitlimit',
  o.bots ? `${o.bots === 1 ? 'ein Computer spielt' : `${o.bots} Computer spielen`} mit (${LEVEL_NAMES[o.level].toLowerCase()})` : 'kein Computer'
].join(', ') + '.'
