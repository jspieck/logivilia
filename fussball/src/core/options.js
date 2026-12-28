// The rules people can choose. normalize() accepts anything from outside.
export const GOALS = [1, 3, 5]
export const TIMES = [0, 20, 30, 45, 60]
export const LEVEL_NAMES = { leicht: 'Leicht', normal: 'Mittel', stark: 'Stark' }

/** both: a person whose partner is a computer leads that figure as well. */
export function normalize (o) {
  const pick = (v, list, usual) => (list.includes(v) ? v : usual)
  return {
    goals: pick(o?.goals, GOALS, 3),
    time: pick(o?.time, TIMES, 30),
    level: pick(o?.level, Object.keys(LEVEL_NAMES), 'normal'),
    both: o?.both === true
  }
}

export const describe = o => [
  o.goals === 1 ? 'Das erste Tor gewinnt' : `Wer zuerst ${o.goals} Tore hat, gewinnt`,
  o.time ? `${o.time} Sekunden Zeit pro Zug` : 'ohne Zeitlimit',
  `Computer: ${LEVEL_NAMES[o.level].toLowerCase()}`,
  o.both ? 'wer keinen Mitspieler hat, führt beide Tiere' : 'freie Tiere führt der Computer'
].join(', ') + '.'
