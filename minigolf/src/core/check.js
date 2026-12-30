// Checks a course before anybody plays it: for the ten here, and later for
// what an editor or a generator makes. checkCourse() looks at the data only and
// returns a list of problems in plain German (empty: fine). Whether the ball
// really gets into the hole from everywhere is what solve.js finds out.
import { FORMAT, CELL, KINDS, USUAL, VOID, WATER, compile, cellAt, height, inside } from './course.js'

export const LIMITS = { cols: [4, 24], rows: [3, 14], parts: 40, land: 20, decor: 40, height: 2 }
export const FELTS = ['moos', 'tanne', 'blau', 'rost', 'pflaume']
export const DECOR = ['baum', 'tanne', 'haus', 'blume', 'busch', 'knopf', 'kreisel', 'fass', 'ente', 'eis', 'pilz', 'zaun', 'kegel']
const NAMES = { wall: 'Balken', post: 'Pfosten', bumper: 'Pilz', boost: 'Schub', belt: 'Förderband', disc: 'Drehscheibe', jump: 'Sprungfeder', teleport: 'Spirale', magnet: 'Magnet', oneway: 'Klappe', switch: 'Knopf', gate: 'Tor', windmill: 'Windmühle', slider: 'Lok', loop: 'Looping', bank: 'Bande', corner: 'Bogen' }
// Allowed range of every number a part may carry
const RANGE = {
  r: [0.2, 6], h: [0.2, 4], width: [1, 14], gap: [1, 4], period: [1.5, 20], pull: [0.2, 1.5], shift: [0.9, 3], angle: [-360, 360], turn: [-360, 360]
}
const own = { belt: { speed: [1, 12] }, disc: { speed: [-1, 1], r: [1, 4] }, loop: { r: [0.9, 2.5] }, windmill: { width: [2.5, 8] }, teleport: { r: [0.3, 1] }, jump: { r: [0.3, 1.5] }, magnet: { r: [1, 6] } }

const num = v => typeof v === 'number' && Number.isFinite(v)
const pair = v => Array.isArray(v) && v.length === 2 && v.every(num)

export function checkCourse (c) {
  const bad = [], say = t => bad.push(t)
  if (!c || typeof c !== 'object') return ['Das ist keine Bahn.']
  if (c.format !== FORMAT) return [`Unbekanntes Format ${c.format}.`]
  if (typeof c.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(c.id)) say('Die Kennung fehlt oder enthält unerlaubte Zeichen.')
  if (typeof c.name !== 'string' || !c.name.trim() || c.name.length > 40) say('Der Name fehlt oder ist zu lang.')
  if (typeof c.idea !== 'string' || c.idea.length > 120) say('Die Beschreibung fehlt oder ist zu lang.')
  if (c.view !== undefined && !(num(c.view) && Math.abs(c.view) <= 180)) say('Der Blickwinkel stimmt nicht.')
  if (!FELTS.includes(c.felt)) say('Diese Filzfarbe gibt es nicht.')
  if (!Array.isArray(c.map) || !c.map.every(l => typeof l === 'string')) return [...bad, 'Der Plan fehlt.']
  const rows = c.map.length, cols = c.map[0]?.length || 0
  if (rows < LIMITS.rows[0] || rows > LIMITS.rows[1] || cols < LIMITS.cols[0] || cols > LIMITS.cols[1]) return [...bad, `Die Bahn ist ${cols} mal ${rows} Felder groß, erlaubt sind ${LIMITS.cols.join(' bis ')} mal ${LIMITS.rows.join(' bis ')}.`]
  if (c.map.some(l => l.length !== cols)) return [...bad, 'Die Zeilen des Plans sind verschieden lang.']
  if (c.map.some(l => [...l].some(k => !Object.hasOwn(KINDS, k)))) return [...bad, 'Im Plan steht ein unbekanntes Zeichen.']
  if (!Number.isInteger(c.par) || c.par < 1 || c.par > 12) say('Par fehlt.')
  if (!Number.isInteger(c.limit) || c.limit <= c.par || c.limit > 20) say('Die Höchstzahl der Schläge fehlt oder ist zu klein.')
  if (!pair(c.tee) || !pair(c.hole)) return [...bad, 'Abschlag oder Loch fehlt.']
  for (const [list, name] of [[c.land, 'land'], [c.parts, 'parts'], [c.decor, 'decor']]) {
    if (!Array.isArray(list) || list.length > LIMITS[name] || list.some(o => !o || typeof o !== 'object')) return [...bad, `Die Liste „${name}“ fehlt oder ist zu lang.`]
  }
  for (const l of c.land) {
    if (l.type === 'hill') { if (!pair(l.at) || !num(l.r) || l.r < 0.8 || l.r > 10 || !num(l.h) || Math.abs(l.h) > LIMITS.height) say('Ein Hügel ist unvollständig.'); continue }
    if (!['level', 'ramp'].includes(l.type) || !Array.isArray(l.area) || l.area.length !== 4 || !l.area.every(Number.isInteger) || l.area[2] < 1 || l.area[3] < 1 || !num(l.z) || l.z < 0 || l.z > LIMITS.height) { say('Eine Höhenangabe ist unvollständig.'); continue }
    if (l.type === 'ramp' && (!num(l.to) || l.to < 0 || l.to > LIMITS.height || ![0, 90, 180, 270].includes(l.angle))) say('Eine Rampe ist unvollständig.')
  }
  for (const p of c.parts) {
    const name = NAMES[p.type]
    if (!name || !Object.hasOwn(USUAL, p.type)) { say(`Unbekanntes Teil „${String(p.type).slice(0, 20)}“.`); continue }
    if (['wall', 'slider'].includes(p.type) ? !(pair(p.from) && pair(p.to)) : !pair(p.at)) say(`${name}: Ort fehlt.`)
    if (['teleport', 'switch', 'gate'].includes(p.type) && typeof p.id !== 'string') say(`${name}: Kennung fehlt.`)
    if (['bank', 'corner'].includes(p.type) && (!['nw', 'ne', 'se', 'sw'].includes(p.corner) || (p.size !== undefined && !(num(p.size) && p.size >= 0.5 && p.size <= 8)))) say(`${name}: Ecke oder Größe fehlt.`)
    if (['boost', 'belt'].includes(p.type) && p.size !== undefined && !(pair(p.size) && p.size.every(v => v >= 0.5 && v <= 14))) say(`${name}: Größe stimmt nicht.`)
    for (const [k, range] of Object.entries({ ...RANGE, ...own[p.type] })) if (p[k] !== undefined && !(num(p[k]) && p[k] >= range[0] && p[k] <= range[1])) say(`${name}: „${k}“ liegt nicht zwischen ${range[0]} und ${range[1]}.`)
  }
  if (bad.length) return bad

  // ---- From here on it can be built
  const C = compile(c), kindAt = ([x, y]) => { const i = cellAt(C, x * CELL, y * CELL); return i < 0 ? VOID : C.kind[i] }
  const solid = ([x, y]) => C.solids.some(s => inside(s.points, x * CELL, y * CELL))
  const firm = p => { const k = kindAt(p); return k !== VOID && k !== WATER && !solid(p) }
  for (const [p, name] of [[c.tee, 'Der Abschlag'], [c.hole, 'Das Loch']]) {
    if (![[0, 0], [0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55]].every(([x, y]) => firm([p[0] + x, p[1] + y]))) say(`${name} braucht rundherum festen Boden.`)
    else {
      const z = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([x, y]) => height(C, p[0] * CELL + x * 2, p[1] * CELL + y * 2))
      if (Math.max(...z) - Math.min(...z) > 0.35) say(`${name} liegt schief.`)
    }
  }
  if (Math.hypot(c.tee[0] - c.hole[0], c.tee[1] - c.hole[1]) < 2) say('Abschlag und Loch liegen zu nah beieinander.')
  for (const p of c.parts) {
    if (p.at && !['bank', 'corner', 'loop', 'gate', 'oneway'].includes(p.type) && !firm(p.at)) say(`${NAMES[p.type]} bei ${p.at.join('/')} steht nicht auf festem Boden.`)
    if (p.at && ['jump', 'teleport', 'switch', 'bumper', 'post', 'magnet'].includes(p.type) && Math.hypot(p.at[0] - c.hole[0], p.at[1] - c.hole[1]) < (p.r && p.type !== 'magnet' ? p.r : 0.5) + 0.8) say(`${NAMES[p.type]} steht zu nah am Loch.`)
  }
  // A slider that drives almost up to a wall would pin the ball there for good.
  for (const s of C.sliders) for (const [x, y, side] of [[s.ax, s.ay, -1], [s.bx, s.by, 1]]) {
    const floorAt = d => { const i = cellAt(C, x + s.dx * side * d, y + s.dy * side * d); return i >= 0 && C.kind[i] !== VOID }
    const tip = s.half + s.rad
    if (floorAt(tip - 0.1) && !floorAt(tip + 2.2)) say('Die Lok fährt zu nah an den Rand, dahinter bliebe der Ball stecken.')
  }
  const count = (list, id) => list.filter(p => p.id === id).length
  for (const t of C.teleports) if (count(C.teleports, t.id) !== 2) { say('Spiralen brauchen immer genau ein Gegenstück.'); break }
  const gates = C.parts.filter(p => p.type === 'gate')
  for (const g of gates) if (!count(C.switches, g.id)) say('Ein Tor hat keinen Knopf.')
  for (const s of C.switches) if (!count(gates, s.id)) say('Ein Knopf hat kein Tor.')
  for (const d of c.decor) {
    if (!DECOR.includes(d.kind) || !pair(d.at)) { say('Ein Schmuckstück ist unvollständig.'); continue }
    if (kindAt(d.at) !== VOID) say(`Schmuck bei ${d.at.join('/')} steht auf der Bahn.`)
  }
  return bad
}
