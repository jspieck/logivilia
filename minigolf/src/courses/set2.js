// Pure data (README, "Course format"). Drawn by scripts/draw-courses.js.
export default [
  {
    format: 1,
    id: 'maulwurf',
    name: 'Maulwurfshügel',
    idea: 'Fünf Hügel, und keiner lässt dich geradeaus rollen.',
    felt: 'moos',
    map: [
      '###################',
      '###################',
      '###################',
      '###################',
      '###################',
      '###################',
      '###################',
      '###################',
      '###################',
      '###################'
    ],
    tee: [1.8, 5],
    hole: [16.4, 6.6],
    land: [
      { type: 'hill', at: [6, 3], r: 2.3, h: 0.5 },
      { type: 'hill', at: [6.2, 7.4], r: 2.3, h: 0.5 },
      { type: 'hill', at: [9.8, 5], r: 2.4, h: 0.6 },
      { type: 'hill', at: [13, 2.4], r: 2, h: 0.45 },
      { type: 'hill', at: [13, 7.6], r: 2, h: 0.45 }
    ],
    parts: [
      { type: 'corner', at: [0, 0], corner: 'nw', size: 2.5 },
      { type: 'corner', at: [19, 0], corner: 'ne', size: 2.5 },
      { type: 'corner', at: [19, 10], corner: 'se', size: 2.5 },
      { type: 'corner', at: [0, 10], corner: 'sw', size: 2.5 },
      { type: 'post', at: [14.8, 5.4] }
    ],
    decor: [],
    par: 2,
    limit: 7
  },
  {
    format: 1,
    id: 'treppe',
    name: 'Kellertreppe',
    idea: 'Drei Stufen hinunter. Zurück geht es nicht.',
    felt: 'rost',
    map: [
      '######################',
      '######################',
      '######################',
      '######################',
      '######################',
      '######################',
      '######################',
      '######################'
    ],
    tee: [1.8, 6],
    hole: [19.8, 1.8],
    land: [
      { type: 'level', area: [0, 0, 5, 8], z: 1.5 },
      { type: 'level', area: [5, 0, 5, 8], z: 1 },
      { type: 'level', area: [10, 0, 5, 8], z: 0.5 }
    ],
    parts: [
      { type: 'wall', from: [7.5, 3], to: [7.5, 8] },
      { type: 'wall', from: [12.5, 0], to: [12.5, 5] },
      { type: 'wall', from: [17.4, 0], to: [17.4, 3.4] },
      { type: 'corner', at: [22, 8], corner: 'se', size: 3 },
      { type: 'corner', at: [0, 0], corner: 'nw', size: 2 }
    ],
    decor: [],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'apfelkorb',
    name: 'Apfelkorb',
    idea: 'Das Loch liegt mitten im Korb, die Kegel stehen im Weg.',
    felt: 'rost',
    map: [
      '################',
      '################',
      '################',
      '################',
      '################',
      '################',
      '################',
      '################',
      '################',
      '################',
      '################',
      '################'
    ],
    tee: [1.5, 6],
    hole: [9, 6],
    land: [],
    parts: [
      { type: 'corner', at: [0, 0], corner: 'nw', size: 4 },
      { type: 'corner', at: [16, 0], corner: 'ne', size: 4 },
      { type: 'corner', at: [16, 12], corner: 'se', size: 4 },
      { type: 'corner', at: [0, 12], corner: 'sw', size: 4 },
      { type: 'post', at: [11.3, 6], r: 0.42 },
      { type: 'post', at: [10.15, 7.99], r: 0.42 },
      { type: 'post', at: [7.85, 7.99], r: 0.42 },
      { type: 'post', at: [6.7, 6], r: 0.42 },
      { type: 'post', at: [7.85, 4.01], r: 0.42 },
      { type: 'post', at: [10.15, 4.01], r: 0.42 }
    ],
    decor: [],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'deich',
    name: 'Über den Deich',
    idea: 'Hinauf auf den Deich, und drüben nicht zu schnell hinunter.',
    felt: 'tanne',
    map: [
      '################www##',
      '################www##',
      '#####################',
      '#####################',
      '#####################',
      '#####################',
      '################www##',
      '################www##'
    ],
    tee: [2, 4],
    hole: [18.4, 4],
    land: [
      { type: 'ramp', area: [6, 0, 3, 8], angle: 0, z: 0, to: 0.8 },
      { type: 'level', area: [9, 0, 3, 8], z: 0.8 },
      { type: 'ramp', area: [12, 0, 3, 8], angle: 180, z: 0, to: 0.8 }
    ],
    parts: [
      { type: 'bank', at: [0, 0], corner: 'nw', size: 1.5 },
      { type: 'bank', at: [0, 8], corner: 'sw', size: 1.5 },
      { type: 'post', at: [10.5, 4] },
      { type: 'post', at: [10.5, 1.4] },
      { type: 'post', at: [10.5, 6.6] }
    ],
    decor: [],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'bachlauf',
    name: 'Bachlauf',
    idea: 'Oben ein schmaler Balken, unten eine breite Brücke.',
    felt: 'tanne',
    map: [
      '#########www########',
      '####################',
      '#########www########',
      '#########www########',
      '#########www########',
      '#########www########',
      '####################',
      '####################',
      '#########www########'
    ],
    tee: [2, 4.5],
    hole: [17.6, 1.7],
    land: [],
    parts: [
      { type: 'corner', at: [0, 0], corner: 'nw', size: 2 },
      { type: 'corner', at: [20, 0], corner: 'ne', size: 2 },
      { type: 'corner', at: [20, 9], corner: 'se', size: 2 },
      { type: 'corner', at: [0, 9], corner: 'sw', size: 2 },
      { type: 'wall', from: [14.6, 0], to: [14.6, 3] },
      { type: 'post', at: [15.6, 6.6] }
    ],
    decor: [],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'schneckenhaus',
    name: 'Schneckenhaus',
    idea: 'Außen herum ins Haus, oder durch die Hintertür.',
    felt: 'pflaume',
    map: [
      '################',
      '################',
      '################',
      '.....ss......###',
      '.....ss......###',
      '###########..###',
      '###########..###',
      '###########..###',
      '###..........###',
      '###..........###',
      '################',
      '################',
      '################'
    ],
    tee: [1.5, 1.5],
    hole: [9.4, 6.5],
    land: [],
    parts: [
      { type: 'bank', at: [16, 0], corner: 'ne', size: 2 },
      { type: 'bank', at: [16, 13], corner: 'se', size: 2 },
      { type: 'bank', at: [0, 13], corner: 'sw', size: 2 },
      { type: 'bank', at: [0, 5], corner: 'nw', size: 2 },
      { type: 'oneway', at: [6, 4], width: 2, angle: 90 }
    ],
    decor: [
      { kind: 'tanne', at: [7.9, 4.1], scale: 1.01 }, { kind: 'baum', at: [12.2, 5.2], scale: 1.02 }, { kind: 'busch', at: [1.2, 4.1], scale: 0.93 },
      { kind: 'blume', at: [5.3, 9], scale: 1.04 }
    ],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'mueller',
    name: 'Zwei Mühlen',
    idea: 'Oben dreht es sich schnell, unten gemächlich. Such dir eine aus.',
    felt: 'blau',
    map: [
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
    tee: [2, 4.5],
    hole: [17.6, 4.5],
    land: [],
    parts: [
      { type: 'wall', from: [6, 4.5], to: [14, 4.5] },
      { type: 'windmill', at: [10, 2.25], angle: 0, width: 4.5, gap: 1.5, period: 3.4 },
      { type: 'windmill', at: [10, 6.75], angle: 0, width: 4.5, gap: 1.2, period: 6.4 },
      { type: 'post', at: [15.4, 4.5] },
      { type: 'corner', at: [0, 0], corner: 'nw', size: 2 },
      { type: 'corner', at: [20, 0], corner: 'ne', size: 2 },
      { type: 'corner', at: [20, 9], corner: 'se', size: 2 },
      { type: 'corner', at: [0, 9], corner: 'sw', size: 2 }
    ],
    decor: [],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'picknickdecke',
    name: 'Picknickdecke',
    idea: 'Dreimal um die Kurve, oder quer durch den Sand.',
    felt: 'moos',
    map: [
      '##################',
      '##################',
      '##################',
      '...............###',
      '##################',
      '##################',
      '##################',
      '###.....ss........',
      '##################',
      '##################',
      '##################'
    ],
    tee: [1.6, 1.5],
    hole: [16.2, 9.5],
    land: [],
    parts: [
      { type: 'bank', at: [18, 0], corner: 'ne', size: 2 },
      { type: 'bank', at: [18, 7], corner: 'se', size: 2 },
      { type: 'bank', at: [0, 4], corner: 'nw', size: 2 },
      { type: 'bank', at: [0, 11], corner: 'sw', size: 2 }
    ],
    decor: [],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'zaungaeste',
    name: 'Zaungäste',
    idea: 'Slalom zwischen vier Balken.',
    felt: 'moos',
    map: [
      '######################',
      '######################',
      '######################',
      '######################',
      '######################',
      '######################'
    ],
    tee: [1.6, 1.6],
    hole: [20.2, 4.4],
    land: [],
    parts: [
      { type: 'wall', from: [5, 0], to: [5, 3.6] },
      { type: 'wall', from: [9.4, 6], to: [9.4, 2.4] },
      { type: 'wall', from: [13.8, 0], to: [13.8, 3.6] },
      { type: 'wall', from: [18, 6], to: [18, 2.4] },
      { type: 'corner', at: [0, 6], corner: 'sw', size: 1.5 },
      { type: 'corner', at: [22, 0], corner: 'ne', size: 2 }
    ],
    decor: [],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'seerosen',
    name: 'Seerosenteich',
    idea: 'Im Zickzack über den Steg, oder mit der Feder ans andere Ufer.',
    felt: 'tanne',
    map: [
      '#####wwwwwwww######',
      '#####wwwwwwww######',
      '#####ww############',
      '#####ww############',
      '#####ww############',
      '#####ww###www######',
      '##########www######',
      '##########www######',
      '##########www######',
      '#####wwwwwwww######'
    ],
    tee: [2, 7.5],
    hole: [16.8, 7.4],
    land: [],
    parts: [
      { type: 'jump', at: [3.8, 3.4], h: 1.8 },
      { type: 'corner', at: [19, 10], corner: 'se', size: 2 },
      { type: 'corner', at: [19, 0], corner: 'ne', size: 2.5 },
      { type: 'corner', at: [0, 0], corner: 'nw', size: 1.5 },
      { type: 'corner', at: [0, 10], corner: 'sw', size: 2 }
    ],
    decor: [],
    par: 3,
    limit: 8
  }
]
