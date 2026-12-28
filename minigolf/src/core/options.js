// The rules people can choose. normalize() accepts anything from outside.
import { COURSES } from '../courses/courses.js'

export const TOURS = { alle: 'Alle zehn', vorn: 'Bahn 1 bis 5', hinten: 'Bahn 6 bis 10' }
export const TURNS = { reihum: 'Reihum', nacheinander: 'Nacheinander' }
export const TIMES = [0, 30, 60, 90]
export const LEVEL_NAMES = { leicht: 'Leicht', normal: 'Mittel', stark: 'Stark' }

/** room: a time limit is needed there, so that nobody has to wait for ever. */
export function normalize (o, { room = false } = {}) {
  const pick = (v, list, usual) => (list.includes(v) ? v : usual)
  return {
    tour: pick(o?.tour, [...Object.keys(TOURS), ...COURSES.map(c => c.id)], 'alle'),
    turns: pick(o?.turns, Object.keys(TURNS), 'reihum'),
    bump: o?.bump !== false,
    time: pick(o?.time, room ? TIMES.slice(1) : TIMES, room ? 60 : 0),
    bots: pick(o?.bots, [0, 1, 2, 3], room ? 0 : 1),
    level: pick(o?.level, Object.keys(LEVEL_NAMES), 'normal')
  }
}

/** Numbers of the courses that are played, in order. */
export function tourOf ({ tour }) {
  const all = COURSES.map((_, i) => i)
  return tour === 'alle' ? all : tour === 'vorn' ? all.slice(0, 5) : tour === 'hinten' ? all.slice(5) : [Math.max(0, COURSES.findIndex(c => c.id === tour))]
}

export const describe = o => [
  TOURS[o.tour] ? TOURS[o.tour] + (o.tour === 'alle' ? ' Bahnen' : '') : `Nur Bahn ${tourOf(o)[0] + 1}, ${COURSES[tourOf(o)[0]].name}`,
  o.turns === 'reihum' ? 'jeder schlägt reihum einmal' : 'einer locht ein, dann kommt der nächste',
  o.bump ? 'Kugeln stoßen sich an' : 'Kugeln stören sich nicht',
  o.time ? `${o.time} Sekunden pro Schlag` : 'ohne Zeitlimit',
  o.bots ? `${o.bots === 1 ? 'ein Computer spielt' : `${o.bots} Computer spielen`} mit (${LEVEL_NAMES[o.level].toLowerCase()})` : 'kein Computer'
].join(', ') + '.'
