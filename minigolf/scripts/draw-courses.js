// Where courses 11 to 50 were drawn: writes src/courses/set2.js to set5.js.
//   node scripts/draw-courses.js
// The floor is put together from rectangles, and the toys beside the course are
// strewn over the free table by themselves. Par comes from PARS below, which
// follows the computer players (npm run balance).
import { writeFile } from 'node:fs/promises'
import { random } from '../src/core/random.js'

/** Par of every course; the order here is the order of play, from easy to hard. */
const PARS = {
  maulwurf: 2, treppe: 3, apfelkorb: 3, deich: 3, bachlauf: 3, schneckenhaus: 3, mueller: 3, picknickdecke: 3, zaungaeste: 3, seerosen: 3,
  feuerwerk: 2, kegelbahn: 2, autoscooter: 2, riesenrad: 3, schiessbude: 3, karussell: 3, losbude: 4, achterbahn: 4, geisterbahn: 4, 'hau-den-lukas': 4,
  koboldkeller: 2, hexentanz: 2, magnetfelsen: 3, eispalast: 3, spiegelsaal: 3, grashuepfer: 4, irrgarten: 4, moor: 4, 'zwei-welten': 4, schluesselloch: 5,
  kanonenkugel: 3, mondfahrt: 3, wildwasser: 3, kreuzung: 3, uhrwerk: 3, hochsitz: 4, stellwerk: 4, alpenpass: 4, dominobahn: 5, finale: 5
}

/** floor(20, 9, '0 0 20 9', 'w 9 0 2 9'): rectangles x y width height; a letter in front is the ground. */
const floor = (cols, rows, ...rects) => {
  const m = Array.from({ length: rows }, () => Array(cols).fill('.'))
  for (const r of rects) {
    const t = r.split(' '), k = /\d/.test(t[0]) ? '#' : t.shift(), [x, y, w, h] = t.map(Number)
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) m[j][i] = k
  }
  return m.map(l => l.join(''))
}
const round = (x, y, corner, size) => ({ type: 'corner', at: [x, y], corner, size })
const bank = (x, y, corner, size) => ({ type: 'bank', at: [x, y], corner, size })
/** Round corners of a whole rectangle. */
const rounds = (x, y, w, h, s) => [round(x, y, 'nw', s), round(x + w, y, 'ne', s), round(x + w, y + h, 'se', s), round(x, y + h, 'sw', s)]
const wall = (ax, ay, bx, by) => ({ type: 'wall', from: [ax, ay], to: [bx, by] })
const post = (x, y, r) => ({ type: 'post', at: [x, y], ...(r && { r }) })
const bumper = (x, y, r) => ({ type: 'bumper', at: [x, y], ...(r && { r }) })
const boost = (x, y, w, h, angle) => ({ type: 'boost', at: [x, y], size: [w, h], angle })
const belt = (x, y, w, h, angle, speed) => ({ type: 'belt', at: [x, y], size: [w, h], angle, speed })
const disc = (x, y, r, speed) => ({ type: 'disc', at: [x, y], r, speed })
const jump = (x, y, h) => ({ type: 'jump', at: [x, y], h })
const tele = (id, x, y, turn) => ({ type: 'teleport', id, at: [x, y], ...(turn && { turn }) })
const magnet = (x, y, r, pull = 1) => ({ type: 'magnet', at: [x, y], r, pull })
const flap = (x, y, width, angle) => ({ type: 'oneway', at: [x, y], width, angle })
const button = (id, x, y) => ({ type: 'switch', id, at: [x, y] })
const gate = (id, x, y, width, angle) => ({ type: 'gate', id, at: [x, y], width, angle })
const mill = (x, y, angle, width, gap, period) => ({ type: 'windmill', at: [x, y], angle, width, gap, period })
const train = (ax, ay, bx, by, period) => ({ type: 'slider', from: [ax, ay], to: [bx, by], period })
const loop = (x, y, angle) => ({ type: 'loop', at: [x, y], angle, r: 1.5, shift: 1 })
const level = (x, y, w, h, z) => ({ type: 'level', area: [x, y, w, h], z })
const ramp = (x, y, w, h, angle, to, z = 0) => ({ type: 'ramp', area: [x, y, w, h], angle, z, to })
const hill = (x, y, r, h) => ({ type: 'hill', at: [x, y], r, h })

const TOYS = {
  garten: ['baum', 'busch', 'blume', 'haus', 'zaun', 'pilz', 'tanne'],
  teich: ['ente', 'busch', 'blume', 'ente', 'pilz', 'baum'],
  markt: ['fass', 'kegel', 'kreisel', 'eis', 'haus', 'knopf'],
  wald: ['tanne', 'pilz', 'busch', 'tanne', 'baum', 'knopf'],
  werkstatt: ['knopf', 'kreisel', 'fass', 'kegel', 'tanne', 'haus']
}
/** Toys on the free table: never too near to the course or to each other. */
function strew (id, map, toys) {
  const rnd = random([...id].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7)), out = [], rows = map.length, cols = map[0].length
  const free = (x, y, far) => { for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (map[j][i] !== '.' && Math.hypot(Math.max(i - x, 0, x - i - 1), Math.max(j - y, 0, y - j - 1)) < far) return false; return true }
  let n = Math.floor(rnd() * toys.length)
  for (let t = 0; t < 900 && out.length < 14; t++) {
    const x = 0.7 + rnd() * (cols - 1.4), y = 0.6 + rnd() * (rows - 1.2), kind = toys[n % toys.length], big = ['haus', 'zaun'].includes(kind)
    if (!free(x, y, big ? 1.15 : 0.8) || out.some(o => Math.hypot(o.at[0] - x, o.at[1] - y) < 2.1)) continue
    const o = { kind, at: [Math.round(x * 10) / 10, Math.round(y * 10) / 10] }
    if (['haus', 'zaun', 'ente'].includes(kind)) o.angle = Math.round((rnd() - 0.5) * 40)
    o.scale = Math.round((0.8 + rnd() * 0.35) * 100) / 100
    out.push(o)
    n++
  }
  return out
}

const c = (id, name, idea, felt, map, tee, hole, parts, land = [], toys = 'garten') => {
  const par = PARS[id]
  return { format: 1, id, name, idea, felt, map, tee, hole, land, parts, decor: strew(id, map, TOYS[toys]), par, limit: Math.max(7, par * 2 + 2) }
}

const SETS = {
  2: [
    c('picknickdecke', 'Picknickdecke', 'Dreimal um die Kurve, oder quer durch den Sand.', 'moos',
      floor(18, 11, '0 0 18 3', '15 0 3 7', '0 4 18 3', '0 4 3 7', '0 8 18 3', 's 8 7 2 1'), [1.6, 1.5], [16.2, 9.5],
      [bank(18, 0, 'ne', 2), bank(18, 7, 'se', 2), bank(0, 4, 'nw', 2), bank(0, 11, 'sw', 2)]),
    c('apfelkorb', 'Apfelkorb', 'Das Loch liegt mitten im Korb, die Kegel stehen im Weg.', 'rost',
      floor(16, 12, '0 0 16 12'), [1.5, 6], [9, 6],
      [...rounds(0, 0, 16, 12, 4), ...[0, 60, 120, 180, 240, 300].map(a => post(Math.round((9 + 2.3 * Math.cos(a * Math.PI / 180)) * 100) / 100, Math.round((6 + 2.3 * Math.sin(a * Math.PI / 180)) * 100) / 100, 0.42))]),
    c('bachlauf', 'Bachlauf', 'Oben ein schmaler Balken, unten eine breite Brücke.', 'tanne',
      floor(20, 9, '0 0 20 9', 'w 9 0 3 9', '9 1 3 1', '9 6 3 2'), [2, 4.5], [17.6, 1.7],
      [...rounds(0, 0, 20, 9, 2), wall(14.6, 0, 14.6, 3), post(15.6, 6.6)]),
    c('zaungaeste', 'Zaungäste', 'Slalom zwischen vier Balken.', 'moos',
      floor(22, 6, '0 0 22 6'), [1.6, 1.6], [20.2, 4.4],
      [wall(5, 0, 5, 3.6), wall(9.4, 6, 9.4, 2.4), wall(13.8, 0, 13.8, 3.6), wall(18, 6, 18, 2.4), round(0, 6, 'sw', 1.5), round(22, 0, 'ne', 2)]),
    c('maulwurf', 'Maulwurfshügel', 'Fünf Hügel, und keiner lässt dich geradeaus rollen.', 'moos',
      floor(19, 10, '0 0 19 10'), [1.8, 5], [16.4, 6.6], [...rounds(0, 0, 19, 10, 2.5), post(14.8, 5.4)],
      [hill(6, 3, 2.3, 0.5), hill(6.2, 7.4, 2.3, 0.5), hill(9.8, 5, 2.4, 0.6), hill(13, 2.4, 2, 0.45), hill(13, 7.6, 2, 0.45)]),
    c('deich', 'Über den Deich', 'Hinauf auf den Deich, und drüben nicht zu schnell hinunter.', 'tanne',
      floor(21, 8, '0 0 21 8', 'w 16 0 3 2', 'w 16 6 3 2'), [2, 4], [18.4, 4],
      [bank(0, 0, 'nw', 1.5), bank(0, 8, 'sw', 1.5), post(10.5, 4), post(10.5, 1.4), post(10.5, 6.6)],
      [ramp(6, 0, 3, 8, 0, 0.8), level(9, 0, 3, 8, 0.8), ramp(12, 0, 3, 8, 180, 0.8)]),
    c('seerosen', 'Seerosenteich', 'Im Zickzack über den Steg, oder mit der Feder ans andere Ufer.', 'tanne',
      floor(19, 10, '0 0 19 10', 'w 5 0 8 10', '5 6 5 3', '7 2 3 7', '7 2 6 3'), [2, 7.5], [16.8, 7.4],
      [jump(3.8, 3.4, 1.8), round(19, 10, 'se', 2), round(19, 0, 'ne', 2.5), round(0, 0, 'nw', 1.5), round(0, 10, 'sw', 2)]),
    c('mueller', 'Zwei Mühlen', 'Oben dreht es sich schnell, unten gemächlich. Such dir eine aus.', 'blau',
      floor(20, 9, '0 0 20 9'), [2, 4.5], [17.6, 4.5],
      [wall(6, 4.5, 14, 4.5), mill(10, 2.25, 0, 4.5, 1.5, 3.4), mill(10, 6.75, 0, 4.5, 1.2, 6.4), post(15.4, 4.5), ...rounds(0, 0, 20, 9, 2)]),
    c('schneckenhaus', 'Schneckenhaus', 'Außen herum ins Haus, oder durch die Hintertür.', 'pflaume',
      floor(16, 13, '0 0 16 3', '13 0 3 13', '0 10 16 3', '0 5 3 8', '0 5 11 3', 's 5 3 2 2'), [1.5, 1.5], [9.4, 6.5],
      [bank(16, 0, 'ne', 2), bank(16, 13, 'se', 2), bank(0, 13, 'sw', 2), bank(0, 5, 'nw', 2), flap(6, 4, 2, 90)]),
    c('treppe', 'Kellertreppe', 'Drei Stufen hinunter. Zurück geht es nicht.', 'rost',
      floor(22, 8, '0 0 22 8'), [1.8, 6], [19.8, 1.8],
      [wall(7.5, 3, 7.5, 8), wall(12.5, 0, 12.5, 5), wall(17.4, 0, 17.4, 3.4), round(22, 8, 'se', 3), round(0, 0, 'nw', 2)],
      [level(0, 0, 5, 8, 1.5), level(5, 0, 5, 8, 1), level(10, 0, 5, 8, 0.5)])
  ],
  3: [
    c('kegelbahn', 'Kegelbahn', 'Zehn Kegel stehen vor dem Loch, und umfallen tut keiner.', 'rost',
      floor(18, 9, '0 0 18 9'), [1.8, 4.5], [15.6, 4.5],
      [post(9, 4.5), post(10.2, 3.7), post(10.2, 5.3), post(11.4, 2.9), post(11.4, 4.5), post(11.4, 6.1), post(12.6, 2.1), post(12.6, 3.7), post(12.6, 5.3), post(12.6, 6.9), ...rounds(0, 0, 18, 9, 2.2)], [], 'markt'),
    c('autoscooter', 'Autoscooter', 'Zwei Loks kreuzen den Weg, und die Pilze schubsen mit.', 'blau',
      floor(19, 11, '0 0 19 11'), [2, 5.5], [16.8, 5.5],
      [train(6, 2.6, 6, 8.4, 4), train(11.4, 8.4, 11.4, 2.6, 3.2), wall(14.4, 4.6, 14.4, 6.4), bumper(8.8, 5.5), bumper(14.2, 3), bumper(14.2, 8), ...rounds(0, 0, 19, 11, 2.6)], [], 'markt'),
    c('karussell', 'Karussell', 'Quer über die große Scheibe. Sie nimmt dich ein Stück mit.', 'pflaume',
      floor(22, 12, '0 4 6 4', '5 0 12 12', '17 4 5 4'), [1.5, 6], [20.2, 6],
      [disc(11, 6, 3.8, 0.3), ...rounds(5, 0, 12, 12, 3), post(18.4, 6)], [], 'markt'),
    c('riesenrad', 'Riesenrad', 'Links herum oder rechts herum, die Scheiben drehen gegeneinander.', 'blau',
      floor(17, 13, '0 0 17 13', '. 6 4 5 5'), [8.5, 11], [8.5, 2],
      [disc(3, 6.5, 2.2, 0.45), disc(14, 6.5, 2.2, 0.45), ...rounds(0, 0, 17, 13, 3), wall(6.8, 3.2, 10.2, 3.2)], [], 'markt'),
    c('hau-den-lukas', 'Hau den Lukas', 'Fein dosieren: Oben liegt das Loch, dahinter das Wasser.', 'rost',
      floor(22, 6, '0 0 22 6', 'w 20 0 2 6'), [1.8, 3], [17.6, 3], [post(11, 1.6), post(11, 4.4), post(5.6, 3)],
      [ramp(8, 0, 6, 6, 0, 1.5), level(14, 0, 8, 6, 1.5)], 'markt'),
    c('schiessbude', 'Schießbude', 'Drei Schlitze, und davor fährt die Lok hin und her.', 'tanne',
      floor(18, 9, '0 0 18 9'), [1.8, 4.5], [15.4, 4.5],
      [train(7, 2.3, 7, 6.7, 3.4), wall(11, 0, 11, 1.2), wall(11, 2.6, 11, 3.8), wall(11, 5.2, 11, 6.4), wall(11, 7.8, 11, 9), post(13, 4.5), round(18, 0, 'ne', 2.6), round(18, 9, 'se', 2.6)], [], 'markt'),
    c('geisterbahn', 'Geisterbahn', 'Das Band zieht dich hinein, die Klappe fällt zu, die Mühle wartet.', 'pflaume',
      floor(20, 11, '0 0 20 3', '17 0 3 11', '0 8 20 3'), [1.5, 1.5], [1.8, 9.5],
      [belt(8, 1.5, 4, 3, 0, 5), flap(13, 1.5, 3, 0), bank(20, 0, 'ne', 2), bank(20, 11, 'se', 2), mill(11, 9.5, 180, 3, 1.4, 4.6), belt(5.5, 9.5, 2.4, 3, 0, 2.4)], [], 'markt'),
    c('losbude', 'Losbude', 'Drei Spiralen, drei Lose. Nur eine ist der Hauptgewinn.', 'blau',
      floor(22, 12, '0 0 7 12', '10 0 12 12', 'w 14 4 4 4'), [1.6, 6], [19.8, 2],
      [tele('a', 5.4, 2), tele('a', 12, 10.2), tele('b', 5.4, 6), tele('b', 12, 6), tele('c', 5.4, 10), tele('c', 12, 1.8), wall(17, 0, 17, 2.8), post(3.8, 8.2), post(3.6, 3.8), round(22, 12, 'se', 3), round(0, 0, 'nw', 2), round(0, 12, 'sw', 2)], [], 'markt'),
    c('feuerwerk', 'Feuerwerk', 'Schub geben und hoffen: Hier stehen überall Pilze.', 'pflaume',
      floor(20, 12, '0 0 20 12'), [1.8, 6], [15, 6],
      [boost(5, 6, 2.4, 1.6, 0), bumper(9.2, 4.5), bumper(9.2, 7.7), bumper(11, 2.6), bumper(11, 9.6), bumper(12.8, 6.6), bumper(15, 3.2), bumper(15.4, 8.8), bumper(7.4, 2.2), bumper(7.4, 9.8), ...rounds(0, 0, 20, 12, 3)], [], 'markt'),
    c('achterbahn', 'Achterbahn', 'Zwei Ringe, zweimal Anlauf, einmal Augen zu.', 'rost',
      floor(24, 12, '0 8 5 4', '0 10 20 2', '20 0 4 12', '4 2 16 2', '0 0 5 6'), [1.6, 11], [1.8, 3],
      [boost(6.4, 11, 2.4, 1.8, 0), loop(11, 10.5, 0), bank(24, 12, 'se', 2.6), bank(24, 0, 'ne', 2.6), boost(17, 3, 2.4, 1.8, 180), loop(11.5, 3.5, 180), round(0, 0, 'nw', 2), round(0, 6, 'sw', 2)], [], 'markt')
  ],
  4: [
    c('grashuepfer', 'Grashüpfer', 'Von Insel zu Insel. Dazwischen liegt nur der Tisch.', 'moos',
      floor(24, 10, '0 2 7 6', '9 0 7 10', '18 2 6 6'), [1.6, 5], [21.6, 5],
      [jump(5, 5, 1.6), jump(14, 5, 1.6), round(24, 2, 'ne', 1.6), round(24, 8, 'se', 1.6), post(11.4, 2.6), post(11.4, 7.4), round(9, 0, 'nw', 2), round(9, 10, 'sw', 2)], [], 'wald'),
    c('irrgarten', 'Irrgarten', 'Das Loch ist nah, der Weg ist es nicht.', 'tanne',
      floor(20, 12, '0 0 20 12'), [1.8, 10], [10.6, 6],
      [wall(3.6, 3, 3.6, 12), wall(7, 3, 7, 9), wall(7, 3, 13.4, 3), wall(13.4, 3, 13.4, 9), wall(9.8, 9, 13.4, 9), wall(16.6, 0, 16.6, 9), bank(0, 0, 'nw', 2), bank(20, 12, 'se', 2)], [], 'wald'),
    c('magnetfelsen', 'Magnetfelsen', 'Geradeaus steht ein Balken. Die Magnete ziehen dich herum.', 'blau',
      floor(20, 10, '0 0 20 10'), [1.8, 5], [17.4, 5],
      [wall(13.4, 3, 13.4, 7), magnet(15.4, 1, 3.4), magnet(15.4, 9, 3.4), magnet(8, 5, 2.6, 0.7), ...rounds(0, 0, 20, 10, 2)], [], 'wald'),
    c('zwei-welten', 'Zwei Welten', 'Unten weiter, was oben endet. Zwei Spiralen verbinden die Welten.', 'pflaume',
      floor(21, 12, '0 0 21 5', '0 7 21 5', 's 9 7 2 5'), [1.6, 2.5], [19, 2.5],
      [wall(10.5, 0, 10.5, 5), tele('a', 8.8, 1.4), tele('a', 2, 9.5), tele('b', 18.8, 9.5), tele('b', 12.2, 2.5), post(5.4, 2.5), post(16, 2.5, 0.45), train(14.6, 8.6, 14.6, 10.4, 3.6), bank(0, 5, 'sw', 1.5), bank(21, 5, 'se', 1.5)], [], 'wald'),
    c('moor', 'Im Moor', 'Sand oder Wasser, dazwischen ein paar feste Schritte.', 'tanne',
      floor(20, 10, '0 0 20 10', 'w 5 0 3 3', 's 5 3 3 3', 'w 5 7 3 3', 's 9 0 3 3', 'w 9 4 3 3', 's 9 7 3 3', 'w 13 0 3 2', 's 13 3 3 3', 'w 13 7 3 3'), [2, 5], [18, 5],
      [post(16.6, 5), round(20, 0, 'ne', 2.4), round(20, 10, 'se', 2.4), round(0, 0, 'nw', 2.4), round(0, 10, 'sw', 2.4)], [], 'teich'),
    c('eispalast', 'Eispalast', 'Spiegelglatt bis vor das Loch. Der Teppich in der Mitte bremst.', 'blau',
      floor(20, 12, 'i 0 0 20 12', '0 4 4 4', '12 4 4 4'), [1.8, 6], [14.4, 6],
      [post(8, 6, 0.6), post(11, 2.6, 0.5), post(11, 9.4, 0.5), bumper(17.8, 6), wall(13, 3.4, 15.2, 3.4), wall(13, 8.6, 15.2, 8.6), ...rounds(0, 0, 20, 12, 3)], [], 'wald'),
    c('koboldkeller', 'Koboldkeller', 'Das Loch liegt gleich unter der Kante. Komm von hinten.', 'rost',
      floor(18, 10, '0 0 18 10', 's 12 0 2 6'), [1.8, 2.6], [7.4, 8],
      [bank(18, 0, 'ne', 3), bank(18, 10, 'se', 3), wall(9.4, 6.4, 9.4, 8.6), round(0, 0, 'nw', 2), wall(6, 4.6, 6, 10)],
      [level(0, 0, 6, 10, 1.1)], 'wald'),
    c('hexentanz', 'Hexentanz', 'Drei Scheiben, jede dreht anders. Lass dich herumreichen.', 'pflaume',
      floor(19, 12, '0 0 19 12'), [1.6, 6], [16.8, 6],
      [disc(6.4, 3.4, 2.4, 0.4), disc(6.4, 8.6, 2.4, -0.4), disc(11.6, 6, 2.6, -0.45), post(14.9, 6), ...rounds(0, 0, 19, 12, 3)], [], 'wald'),
    c('spiegelsaal', 'Spiegelsaal', 'Drei schräge Balken. Einer davon zeigt zum Loch.', 'blau',
      floor(19, 11, '0 0 19 11'), [1.8, 1.8], [12, 2],
      [wall(9.4, 0, 9.4, 7), wall(5, 8.2, 7, 10.2), wall(12.4, 10, 14.4, 8), wall(12, 4.6, 14.4, 4.6), wall(15.8, 3.2, 17.4, 1.6), bank(0, 11, 'sw', 2.5), bank(19, 11, 'se', 2.5), bank(19, 0, 'ne', 1.5)], [], 'wald'),
    c('schluesselloch', 'Schlüsselloch', 'Zwei Knöpfe, zwei Tore, immer schön der Reihe nach.', 'pflaume',
      floor(20, 12, '0 0 20 12', 'w 5 0 2 4'), [2, 9.8], [17.8, 6],
      [wall(9.6, 0, 9.6, 4.5), gate('a', 9.6, 6, 3, 0), wall(9.6, 7.5, 9.6, 12), button('a', 2.4, 1.8), wall(14.6, 0, 14.6, 4.5), gate('b', 14.6, 6, 3, 0), wall(14.6, 7.5, 14.6, 12), button('b', 12.2, 10.2), round(0, 0, 'nw', 1.2), round(20, 0, 'ne', 3), round(20, 12, 'se', 3)], [], 'wald')
  ],
  5: [
    c('wildwasser', 'Wildwasser', 'Zwei Strömungen ziehen zum Wasserfall. Halte dagegen.', 'tanne',
      floor(22, 10, '0 0 22 10', 'w 5 8 12 2'), [1.8, 4], [19.8, 4],
      [belt(7.5, 4, 8, 3, 90, 3.4), belt(14.5, 4, 8, 3, 90, 4.6), post(11, 4), round(22, 0, 'ne', 2.4), round(22, 10, 'se', 2.4), round(0, 0, 'nw', 2.4), round(0, 10, 'sw', 2.4)], [], 'teich'),
    c('mondfahrt', 'Mondfahrt', 'Sechs Krater, und das Loch liegt oben auf dem Hügel.', 'blau',
      floor(22, 12, '0 0 22 12'), [2, 6], [17.6, 6], rounds(0, 0, 22, 12, 3),
      [hill(6, 3.4, 2, -0.6), hill(6.4, 8.8, 2.2, -0.7), hill(9.6, 6, 1.8, -0.6), hill(12, 2.6, 1.8, -0.6), hill(12.4, 9.4, 2, -0.6), hill(17.6, 6, 3.6, 0.45)], 'werkstatt'),
    c('hochsitz', 'Hochsitz', 'Eine schmale Rampe führt hinauf. Wer zu fest schlägt, fällt drüben herunter.', 'moos',
      floor(20, 11, '0 0 20 11'), [1.8, 5.5], [14, 5.5],
      [post(5.6, 5.5), wall(16.4, 4.4, 16.4, 6.6), jump(8, 9.4, 1.8), ...rounds(0, 0, 20, 11, 2.5)],
      [ramp(8, 4, 4, 3, 0, 0.9), level(12, 3, 5, 5, 0.9)], 'wald'),
    c('uhrwerk', 'Uhrwerk', 'Zwei Mühlen im falschen Takt, und dahinter dreht sich die Scheibe.', 'rost',
      floor(23, 9, '0 2 15 4', '15 0 8 9'), [1.4, 4], [21.2, 1.8],
      [mill(5.4, 4, 0, 4, 1.5, 4.4), mill(10.8, 4, 0, 4, 1.5, 5.8), disc(18.4, 5, 2.2, 0.45), round(23, 9, 'se', 3), round(15, 9, 'sw', 2), wall(19.6, 0, 19.6, 1.8)], [], 'werkstatt'),
    c('alpenpass', 'Alpenpass', 'Hinauf zum Bergsee, um die Kurve und auf der anderen Seite ins Tal.', 'moos',
      floor(23, 12, '0 0 23 5', '18 5 5 3', '5 8 18 4', 'w 12 0 3 3'), [1.8, 2.5], [6.8, 10],
      [bank(23, 0, 'ne', 2.6), bank(23, 12, 'se', 2.8), bumper(13.4, 9), bumper(11, 11), post(8.8, 10), round(0, 0, 'nw', 1.5), round(0, 5, 'sw', 1.5)],
      [ramp(6, 0, 4, 5, 0, 1), level(10, 0, 13, 5, 1), ramp(18, 5, 5, 3, 270, 1)], 'wald'),
    c('kreuzung', 'Kreuzung', 'In der Mitte dreht es sich, und an den Enden warten Spiralen.', 'pflaume',
      floor(21, 13, '8 0 5 13', '0 4 21 5'), [1.5, 6.5], [10.5, 1.6],
      [disc(10.5, 6.5, 2.2, 0.4), wall(9.4, 3.2, 11.6, 3.2), tele('a', 19.7, 5.2), tele('a', 10.5, 11.4, 180), tele('b', 4, 5), tele('b', 16.6, 7.8)], [], 'werkstatt'),
    c('stellwerk', 'Stellwerk', 'Der Knopf liegt ganz hinten. Danach geht es unten zurück, an zwei Loks vorbei.', 'blau',
      floor(24, 12, '0 0 24 12'), [1.8, 3], [2.6, 9],
      [wall(0, 6, 17.6, 6), train(8.6, 1.7, 8.6, 4.3, 3.8), button('a', 21.6, 2.4), train(14, 10.3, 14, 7.7, 4.4), gate('a', 7.4, 9, 6, 180), bank(24, 0, 'ne', 1.6), bank(24, 12, 'se', 3), post(4.8, 9)], [], 'werkstatt'),
    c('dominobahn', 'Dominobahn', 'Schub, Sprung, Kurve, Klappe, und am Ende noch zwei Pilze.', 'rost',
      floor(23, 13, '0 9 23 4', '19 0 4 13', '0 0 23 4', 'w 9 9 4 4', '9 12 4 1'), [1.6, 10.6], [1.8, 2],
      [boost(4.8, 10.6, 2, 1.4, 0), jump(7.4, 10.6, 1.5), bank(23, 13, 'se', 3), bank(23, 0, 'ne', 3), flap(15.6, 2, 4, 180), bumper(5, 1), bumper(5, 3), wall(9.6, 0, 9.6, 2.2)], [hill(12.6, 2, 1.8, 0.35)], 'werkstatt'),
    c('kanonenkugel', 'Kanonenkugel', 'Durch den Ring, über die Feder und weit über den Tisch.', 'pflaume',
      floor(24, 11, '0 3 4 6', '0 5 13 2', '16 0 8 11'), [1.6, 5.6], [21, 2.6],
      [boost(4.8, 6, 2, 1.8, 0), loop(8, 5.5, 0), jump(12, 6.4, 1.6), round(24, 0, 'ne', 1.6), round(24, 11, 'se', 3), wall(19.2, 0, 19.2, 3), post(20.4, 5.4)], [], 'werkstatt'),
    c('finale', 'Das große Finale', 'Ring oder Mühle, dann Knopf, Scheibe, Sprung und Tor.', 'tanne',
      floor(24, 14, '0 8 9 6', '9 8 9 3', '9 12 9 2', '18 0 6 14', '0 0 24 4', 'w 11 0 3 4', '11 3 3 1'), [1.6, 11.4], [2, 2],
      [boost(7.4, 13, 2, 1.6, 0), loop(12.6, 12.5, 0), mill(13.4, 9.5, 0, 3, 1.4, 5), button('a', 21.4, 12), disc(21, 7.4, 2.1, 0.4), bank(24, 0, 'ne', 3), bank(24, 14, 'se', 1.4), jump(15.6, 1.6, 1.4), gate('a', 7.4, 2, 4, 180), post(4.4, 2), round(0, 8, 'nw', 2)], [], 'werkstatt')
  ]
}

const order = Object.keys(PARS)
for (const [n, list] of Object.entries(SETS)) {
  list.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
  const line = o => { const t = JSON.stringify(o, null, 0).replace(/"([a-z]+)":/gi, '$1: ').replaceAll('"', "'").replace(/,(?=\S)/g, ', ').replace(/^\{/, '{ ').replace(/\}$/, ' }'); return t }
  const rows = (name, l, per) => (l.length ? `    ${name}: [\n${l.map((o, i) => (i % per ? ' ' : '      ') + (typeof o === 'string' ? `'${o}'` : line(o)) + (i < l.length - 1 ? ',' : '') + (i % per === per - 1 || i === l.length - 1 ? '\n' : '')).join('')}    ]` : `    ${name}: []`)
  const text = list.map(c => `  {\n    format: 1,\n    id: '${c.id}',\n    name: '${c.name}',\n    idea: '${c.idea}',\n    felt: '${c.felt}',\n${rows('map', c.map, 1)},\n    tee: [${c.tee.join(', ')}],\n    hole: [${c.hole.join(', ')}],\n${rows('land', c.land, 1)},\n${rows('parts', c.parts, 1)},\n${rows('decor', c.decor, 3)},\n    par: ${c.par},\n    limit: ${c.limit}\n  }`).join(',\n')
  await writeFile(new URL(`../src/courses/set${n}.js`, import.meta.url), `// Pure data (README, "Course format"). Drawn by scripts/draw-courses.js.\nexport default [\n${text}\n]\n`)
}
