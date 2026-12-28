// Pure data (README, "Course format"). Drawn by scripts/draw-courses.js.
export default [
  {
    format: 1,
    id: 'kanonenkugel',
    name: 'Kanonenkugel',
    idea: 'Durch den Ring, über die Feder und weit über den Tisch.',
    felt: 'pflaume',
    map: [
      '................########',
      '................########',
      '................########',
      '####............########',
      '####............########',
      '#############...########',
      '#############...########',
      '####............########',
      '####............########',
      '................########',
      '................########'
    ],
    tee: [1.6, 5.6],
    hole: [21, 2.6],
    land: [],
    parts: [
      { type: 'boost', at: [4.8, 6], size: [2, 1.8], angle: 0 },
      { type: 'loop', at: [8, 5.5], angle: 0, r: 1.5, shift: 1 },
      { type: 'jump', at: [12, 6.4], h: 1.6 },
      { type: 'corner', at: [24, 0], corner: 'ne', size: 1.6 },
      { type: 'corner', at: [24, 11], corner: 'se', size: 3 },
      { type: 'wall', from: [19.2, 0], to: [19.2, 3] },
      { type: 'post', at: [20.4, 5.4] }
    ],
    decor: [
      { kind: 'fass', at: [6.4, 8.6], scale: 1 }, { kind: 'kegel', at: [1.2, 2], scale: 0.82 }, { kind: 'tanne', at: [8, 2.5], scale: 1.07 },
      { kind: 'haus', at: [5.5, 2], angle: 17, scale: 0.8 }, { kind: 'knopf', at: [11.5, 2.1], scale: 0.88 }, { kind: 'kreisel', at: [14.2, 4.8], scale: 0.96 },
      { kind: 'fass', at: [8.5, 8], scale: 0.93 }, { kind: 'kegel', at: [3.4, 0.7], scale: 1.12 }, { kind: 'tanne', at: [15.1, 2.1], scale: 1.11 },
      { kind: 'haus', at: [3.7, 10.2], angle: -14, scale: 1.07 }, { kind: 'knopf', at: [10.5, 9.7], scale: 0.89 }, { kind: 'kreisel', at: [14.7, 7.4], scale: 1.07 },
      { kind: 'fass', at: [15, 10.1], scale: 0.96 }, { kind: 'kegel', at: [12.9, 9.6], scale: 1.13 }
    ],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'mondfahrt',
    name: 'Mondfahrt',
    idea: 'Sechs Krater, und das Loch liegt oben auf dem Hügel.',
    felt: 'blau',
    map: [
      '######################',
      '######################',
      '######################',
      '######################',
      '######################',
      '######################',
      '######################',
      '######################',
      '######################',
      '######################',
      '######################',
      '######################'
    ],
    tee: [2, 6],
    hole: [17.6, 6],
    land: [
      { type: 'hill', at: [6, 3.4], r: 2, h: -0.6 },
      { type: 'hill', at: [6.4, 8.8], r: 2.2, h: -0.7 },
      { type: 'hill', at: [9.6, 6], r: 1.8, h: -0.6 },
      { type: 'hill', at: [12, 2.6], r: 1.8, h: -0.6 },
      { type: 'hill', at: [12.4, 9.4], r: 2, h: -0.6 },
      { type: 'hill', at: [17.6, 6], r: 3.6, h: 0.45 }
    ],
    parts: [
      { type: 'corner', at: [0, 0], corner: 'nw', size: 3 },
      { type: 'corner', at: [22, 0], corner: 'ne', size: 3 },
      { type: 'corner', at: [22, 12], corner: 'se', size: 3 },
      { type: 'corner', at: [0, 12], corner: 'sw', size: 3 }
    ],
    decor: [],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'wildwasser',
    name: 'Wildwasser',
    idea: 'Zwei Strömungen ziehen zum Wasserfall. Halte dagegen.',
    felt: 'tanne',
    map: [
      '######################',
      '######################',
      '######################',
      '######################',
      '######################',
      '######################',
      '######################',
      '######################',
      '#####wwwwwwwwwwww#####',
      '#####wwwwwwwwwwww#####'
    ],
    tee: [1.8, 4],
    hole: [19.8, 4],
    land: [],
    parts: [
      { type: 'belt', at: [7.5, 4], size: [8, 3], angle: 90, speed: 3.4 },
      { type: 'belt', at: [14.5, 4], size: [8, 3], angle: 90, speed: 4.6 },
      { type: 'post', at: [11, 4] },
      { type: 'corner', at: [22, 0], corner: 'ne', size: 2.4 },
      { type: 'corner', at: [22, 10], corner: 'se', size: 2.4 },
      { type: 'corner', at: [0, 0], corner: 'nw', size: 2.4 },
      { type: 'corner', at: [0, 10], corner: 'sw', size: 2.4 }
    ],
    decor: [],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'kreuzung',
    name: 'Kreuzung',
    idea: 'In der Mitte dreht es sich, und an den Enden warten Spiralen.',
    felt: 'pflaume',
    map: [
      '........#####........',
      '........#####........',
      '........#####........',
      '........#####........',
      '#####################',
      '#####################',
      '#####################',
      '#####################',
      '#####################',
      '........#####........',
      '........#####........',
      '........#####........',
      '........#####........'
    ],
    tee: [1.5, 6.5],
    hole: [10.5, 1.6],
    land: [],
    parts: [
      { type: 'disc', at: [10.5, 6.5], r: 2.2, speed: 0.4 },
      { type: 'wall', from: [9.4, 3.2], to: [11.6, 3.2] },
      { type: 'teleport', id: 'a', at: [19.7, 5.2] },
      { type: 'teleport', id: 'a', at: [10.5, 11.4], turn: 180 },
      { type: 'teleport', id: 'b', at: [4, 5] },
      { type: 'teleport', id: 'b', at: [16.6, 7.8] }
    ],
    decor: [
      { kind: 'haus', at: [16.9, 2.8], angle: -18, scale: 1.07 }, { kind: 'knopf', at: [2.9, 10.7], scale: 0.95 }, { kind: 'kreisel', at: [17.3, 9.9], scale: 1.03 },
      { kind: 'fass', at: [14.6, 10.4], scale: 1.04 }, { kind: 'kegel', at: [2.9, 2.2], scale: 1.02 }, { kind: 'tanne', at: [5.6, 1.1], scale: 1.06 },
      { kind: 'haus', at: [19.5, 11.2], angle: -17, scale: 0.81 }, { kind: 'knopf', at: [15.4, 0.6], scale: 0.91 }, { kind: 'kreisel', at: [5.3, 12.1], scale: 0.85 },
      { kind: 'fass', at: [19.4, 2], scale: 0.99 }, { kind: 'kegel', at: [5.6, 10], scale: 1.01 }, { kind: 'tanne', at: [6.5, 3.1], scale: 1.05 },
      { kind: 'haus', at: [0.7, 12], angle: -5, scale: 1.13 }, { kind: 'knopf', at: [17.2, 12.3], scale: 1.1 }
    ],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'uhrwerk',
    name: 'Uhrwerk',
    idea: 'Zwei Mühlen im falschen Takt, und dahinter dreht sich die Scheibe.',
    felt: 'rost',
    map: [
      '...............########',
      '...............########',
      '#######################',
      '#######################',
      '#######################',
      '#######################',
      '...............########',
      '...............########',
      '...............########'
    ],
    tee: [1.4, 4],
    hole: [21.2, 1.8],
    land: [],
    parts: [
      { type: 'windmill', at: [5.4, 4], angle: 0, width: 4, gap: 1.5, period: 4.4 },
      { type: 'windmill', at: [10.8, 4], angle: 0, width: 4, gap: 1.5, period: 5.8 },
      { type: 'disc', at: [18.4, 5], r: 2.2, speed: 0.45 },
      { type: 'corner', at: [23, 9], corner: 'se', size: 3 },
      { type: 'corner', at: [15, 9], corner: 'sw', size: 2 },
      { type: 'wall', from: [19.6, 0], to: [19.6, 1.8] }
    ],
    decor: [
      { kind: 'haus', at: [4.4, 8.1], angle: 3, scale: 1.12 }, { kind: 'knopf', at: [1.9, 0.7], scale: 1.11 }, { kind: 'kreisel', at: [8.6, 7], scale: 1.1 },
      { kind: 'fass', at: [14, 7.5], scale: 1.13 }, { kind: 'kegel', at: [5.4, 0.8], scale: 0.98 }, { kind: 'tanne', at: [10.9, 8.3], scale: 1.09 },
      { kind: 'haus', at: [6.5, 7.5], angle: 8, scale: 0.98 }, { kind: 'knopf', at: [2, 7.4], scale: 0.8 }, { kind: 'kreisel', at: [8.8, 0.6], scale: 1 },
      { kind: 'fass', at: [13.7, 0.7], scale: 1.11 }
    ],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'hochsitz',
    name: 'Hochsitz',
    idea: 'Eine schmale Rampe führt hinauf. Wer zu fest schlägt, fällt drüben herunter.',
    felt: 'moos',
    map: [
      '####################',
      '####################',
      '####################',
      '####################',
      '####################',
      '####################',
      '####################',
      '####################',
      '####################',
      '####################',
      '####################'
    ],
    tee: [1.8, 5.5],
    hole: [14, 5.5],
    land: [
      { type: 'ramp', area: [8, 4, 4, 3], angle: 0, z: 0, to: 0.9 },
      { type: 'level', area: [12, 3, 5, 5], z: 0.9 }
    ],
    parts: [
      { type: 'post', at: [5.6, 5.5] },
      { type: 'wall', from: [16.4, 4.4], to: [16.4, 6.6] },
      { type: 'jump', at: [8, 9.4], h: 1.8 },
      { type: 'corner', at: [0, 0], corner: 'nw', size: 2.5 },
      { type: 'corner', at: [20, 0], corner: 'ne', size: 2.5 },
      { type: 'corner', at: [20, 11], corner: 'se', size: 2.5 },
      { type: 'corner', at: [0, 11], corner: 'sw', size: 2.5 }
    ],
    decor: [],
    par: 4,
    limit: 10
  },
  {
    format: 1,
    id: 'stellwerk',
    name: 'Stellwerk',
    idea: 'Der Knopf liegt ganz hinten. Danach geht es unten zurück, an zwei Loks vorbei.',
    felt: 'blau',
    map: [
      '########################',
      '########################',
      '########################',
      '########################',
      '########################',
      '########################',
      '########################',
      '########################',
      '########################',
      '########################',
      '########################',
      '########################'
    ],
    tee: [1.8, 3],
    hole: [2.6, 9],
    land: [],
    parts: [
      { type: 'wall', from: [0, 6], to: [17.6, 6] },
      { type: 'slider', from: [8.6, 1.7], to: [8.6, 4.3], period: 3.8 },
      { type: 'switch', id: 'a', at: [21.6, 2.4] },
      { type: 'slider', from: [14, 10.3], to: [14, 7.7], period: 4.4 },
      { type: 'gate', id: 'a', at: [7.4, 9], width: 6, angle: 180 },
      { type: 'bank', at: [24, 0], corner: 'ne', size: 1.6 },
      { type: 'bank', at: [24, 12], corner: 'se', size: 3 },
      { type: 'post', at: [4.8, 9] }
    ],
    decor: [],
    par: 4,
    limit: 10
  },
  {
    format: 1,
    id: 'alpenpass',
    name: 'Alpenpass',
    idea: 'Hinauf zum Bergsee, um die Kurve und auf der anderen Seite ins Tal.',
    felt: 'moos',
    map: [
      '############www########',
      '############www########',
      '############www########',
      '#######################',
      '#######################',
      '..................#####',
      '..................#####',
      '..................#####',
      '.....##################',
      '.....##################',
      '.....##################',
      '.....##################'
    ],
    tee: [1.8, 2.5],
    hole: [6.8, 10],
    land: [
      { type: 'ramp', area: [6, 0, 4, 5], angle: 0, z: 0, to: 1 },
      { type: 'level', area: [10, 0, 13, 5], z: 1 },
      { type: 'ramp', area: [18, 5, 5, 3], angle: 270, z: 0, to: 1 }
    ],
    parts: [
      { type: 'bank', at: [23, 0], corner: 'ne', size: 2.6 },
      { type: 'bank', at: [23, 12], corner: 'se', size: 2.8 },
      { type: 'bumper', at: [13.4, 9] },
      { type: 'bumper', at: [11, 11] },
      { type: 'post', at: [8.8, 10] },
      { type: 'corner', at: [0, 0], corner: 'nw', size: 1.5 },
      { type: 'corner', at: [0, 5], corner: 'sw', size: 1.5 }
    ],
    decor: [
      { kind: 'tanne', at: [2.3, 8.8], scale: 0.81 }, { kind: 'pilz', at: [6.9, 6.8], scale: 0.97 }, { kind: 'busch', at: [2.6, 11.3], scale: 0.82 },
      { kind: 'tanne', at: [1.7, 6.4], scale: 1.05 }, { kind: 'baum', at: [4.8, 6.5], scale: 0.84 }, { kind: 'knopf', at: [16.2, 5.8], scale: 1.12 },
      { kind: 'tanne', at: [11.7, 7], scale: 0.92 }, { kind: 'pilz', at: [13.6, 5.9], scale: 0.81 }, { kind: 'busch', at: [9.4, 6.8], scale: 0.97 }
    ],
    par: 4,
    limit: 10
  },
  {
    format: 1,
    id: 'dominobahn',
    name: 'Dominobahn',
    idea: 'Schub, Sprung, Kurve, Klappe, und am Ende noch zwei Pilze.',
    felt: 'rost',
    map: [
      '#######################',
      '#######################',
      '#######################',
      '#######################',
      '...................####',
      '...................####',
      '...................####',
      '...................####',
      '...................####',
      '#########wwww##########',
      '#########wwww##########',
      '#########wwww##########',
      '#######################'
    ],
    tee: [1.6, 10.6],
    hole: [1.8, 2],
    land: [
      { type: 'hill', at: [12.6, 2], r: 1.8, h: 0.35 }
    ],
    parts: [
      { type: 'boost', at: [4.8, 10.6], size: [2, 1.4], angle: 0 },
      { type: 'jump', at: [7.4, 10.6], h: 1.5 },
      { type: 'bank', at: [23, 13], corner: 'se', size: 3 },
      { type: 'bank', at: [23, 0], corner: 'ne', size: 3 },
      { type: 'oneway', at: [15.6, 2], width: 4, angle: 180 },
      { type: 'bumper', at: [5, 1] },
      { type: 'bumper', at: [5, 3] },
      { type: 'wall', from: [9.6, 0], to: [9.6, 2.2] }
    ],
    decor: [
      { kind: 'tanne', at: [14.3, 7], scale: 0.98 }, { kind: 'haus', at: [3.2, 6.9], angle: -9, scale: 0.98 }, { kind: 'knopf', at: [7, 6.6], scale: 0.86 },
      { kind: 'kreisel', at: [5.2, 5], scale: 1.01 }, { kind: 'fass', at: [17.3, 6], scale: 0.85 }, { kind: 'kegel', at: [11.6, 7.5], scale: 1.06 },
      { kind: 'tanne', at: [9.4, 5.8], scale: 1.05 }, { kind: 'haus', at: [1.4, 5.7], angle: 13, scale: 1.02 }, { kind: 'knopf', at: [16.9, 8.1], scale: 0.92 },
      { kind: 'kreisel', at: [12.5, 5.5], scale: 1.02 }, { kind: 'fass', at: [9.1, 8.1], scale: 1.15 }, { kind: 'kegel', at: [5, 8.2], scale: 0.81 }
    ],
    par: 5,
    limit: 12
  },
  {
    format: 1,
    id: 'finale',
    name: 'Das große Finale',
    idea: 'Ring oder Mühle, dann Knopf, Scheibe, Sprung und Tor.',
    felt: 'tanne',
    map: [
      '###########www##########',
      '###########www##########',
      '###########www##########',
      '########################',
      '..................######',
      '..................######',
      '..................######',
      '..................######',
      '########################',
      '########################',
      '########################',
      '#########.........######',
      '########################',
      '########################'
    ],
    tee: [1.6, 11.4],
    hole: [2, 2],
    land: [],
    parts: [
      { type: 'boost', at: [7.4, 13], size: [2, 1.6], angle: 0 },
      { type: 'loop', at: [12.6, 12.5], angle: 0, r: 1.5, shift: 1 },
      { type: 'windmill', at: [13.4, 9.5], angle: 0, width: 3, gap: 1.4, period: 5 },
      { type: 'switch', id: 'a', at: [21.4, 12] },
      { type: 'disc', at: [21, 7.4], r: 2.1, speed: 0.4 },
      { type: 'bank', at: [24, 0], corner: 'ne', size: 3 },
      { type: 'bank', at: [24, 14], corner: 'se', size: 1.4 },
      { type: 'jump', at: [15.6, 1.6], h: 1.4 },
      { type: 'gate', id: 'a', at: [7.4, 2], width: 4, angle: 180 },
      { type: 'post', at: [4.4, 2] },
      { type: 'corner', at: [0, 8], corner: 'nw', size: 2 }
    ],
    decor: [
      { kind: 'kreisel', at: [15, 5.6], scale: 1.05 }, { kind: 'fass', at: [10.1, 5.4], scale: 0.83 }, { kind: 'kegel', at: [4.2, 5.2], scale: 0.83 },
      { kind: 'tanne', at: [12.4, 6.2], scale: 1.12 }, { kind: 'haus', at: [1, 6.5], angle: -8, scale: 0.86 }, { kind: 'knopf', at: [8, 6.8], scale: 1.06 },
      { kind: 'kreisel', at: [17.1, 6.5], scale: 1.13 }, { kind: 'fass', at: [6.7, 5], scale: 1.06 }, { kind: 'kegel', at: [5.7, 6.9], scale: 0.83 }
    ],
    par: 5,
    limit: 12
  }
]
