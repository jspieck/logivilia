// The first ten courses. Pure data (README, "Course format").
export default [
  {
    format: 1,
    id: 'fruehstuecksbrett',
    name: 'Frühstücksbrett',
    idea: 'Einmal um die Ecke, am besten über die Bande.',
    felt: 'moos',
    map: [
      '.............####',
      '.............####',
      '.............####',
      '.............####',
      '.............####',
      '.............####',
      '.............####',
      '#################',
      '#################',
      '#################',
      '#################'
    ],
    tee: [2, 9],
    hole: [15, 2],
    land: [],
    parts: [
      { type: 'bank', at: [17, 11], corner: 'se', size: 3.5 },
      { type: 'wall', from: [7.5, 8.3], to: [7.5, 9.7] }
    ],
    decor: [
      { kind: 'haus', at: [3, 4.6], angle: -14, scale: 1.25 }, { kind: 'baum', at: [5.6, 3.6] }, { kind: 'tanne', at: [1, 3.4], scale: 1.1 }, { kind: 'zaun', at: [5.2, 5.9] },
      { kind: 'busch', at: [8.4, 5.2] }, { kind: 'knopf', at: [10.6, 4.4] }, { kind: 'blume', at: [11.4, 2.2] }, { kind: 'pilz', at: [9.6, 2.6] }
    ],
    par: 2,
    limit: 7
  },
  {
    format: 1,
    id: 'sandkasten',
    name: 'Im Sandkasten',
    idea: 'Außen herum, oder mit Schwung über die Schanze.',
    felt: 'moos',
    map: [
      '####################',
      '####################',
      '########ssss########',
      '########ssss########',
      '########ssss########',
      '########ssss########',
      '########ssss########',
      '####################',
      '####################'
    ],
    tee: [2, 4.5],
    hole: [17.5, 4.5],
    land: [{ type: 'ramp', area: [6, 3, 2, 3], angle: 0, z: 0, to: 0.6 }],
    parts: [
      { type: 'corner', at: [0, 0], corner: 'nw', size: 2 },
      { type: 'corner', at: [20, 0], corner: 'ne', size: 3 },
      { type: 'corner', at: [20, 9], corner: 'se', size: 3 },
      { type: 'corner', at: [0, 9], corner: 'sw', size: 2 },
      { type: 'post', at: [15.2, 4.5] }
    ],
    decor: [],
    par: 2,
    limit: 7
  },
  {
    format: 1,
    id: 'ententeich',
    name: 'Am Ententeich',
    idea: 'Der schmale Steg ist kurz, der Uferweg ist trocken.',
    felt: 'tanne',
    map: [
      '####################',
      '####################',
      '####################',
      '#####wwwwwwwww######',
      '#####wwwwwwwww######',
      '####################',
      '####################',
      '#####wwwwwwwww######',
      '#####wwwwwwwww######',
      '.....wwwwwwwww######',
      '..............######',
      '..............######'
    ],
    tee: [2, 7],
    hole: [17, 9.5],
    land: [{ type: 'hill', at: [9.5, 6], r: 2.2, h: 0.35 }],
    parts: [
      { type: 'bank', at: [20, 0], corner: 'ne', size: 3 },
      { type: 'bank', at: [0, 0], corner: 'nw', size: 3 },
      { type: 'corner', at: [20, 12], corner: 'se', size: 2 },
      { type: 'wall', from: [16.2, 7.6], to: [17.8, 7.6] }
    ],
    decor: [
      { kind: 'ente', at: [3, 10.8], angle: -20 }, { kind: 'busch', at: [7.4, 11.1] }, { kind: 'blume', at: [10, 11] }, { kind: 'ente', at: [12.4, 11.1], angle: 170, scale: 0.7 }
    ],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'muehle',
    name: 'Alte Mühle',
    view: 40,
    idea: 'Zwischen den Flügeln durch, oder über den Berg.',
    felt: 'moos',
    map: [
      '...........##########',
      '...........##########',
      '#####################',
      '#####################',
      '#####################',
      '#####################',
      '...###########.......',
      '...###########.......',
      '...###########.......'
    ],
    tee: [1.8, 4],
    hole: [18.5, 2],
    land: [
      { type: 'ramp', area: [6, 6, 2, 3], angle: 0, z: 0, to: 0.7 },
      { type: 'ramp', area: [8, 6, 2, 3], angle: 180, z: 0, to: 0.7 }
    ],
    parts: [
      { type: 'windmill', at: [8.5, 4], angle: 0, width: 4, gap: 1.4, period: 5.2 },
      { type: 'wall', from: [6.2, 6], to: [10, 6] },
      { type: 'bank', at: [3, 9], corner: 'sw', size: 2 },
      { type: 'bank', at: [14, 9], corner: 'se', size: 2.5 },
      { type: 'corner', at: [21, 6], corner: 'se', size: 2.5 },
      { type: 'corner', at: [21, 0], corner: 'ne', size: 1.5 },
      { type: 'post', at: [15.5, 3.4] }
    ],
    decor: [
      { kind: 'tanne', at: [1.4, 0.8] }, { kind: 'baum', at: [4, 0.6] }, { kind: 'haus', at: [7, 0.4], angle: 8 }, { kind: 'fass', at: [15.6, 7.6] }, { kind: 'zaun', at: [18.4, 7.4] }, { kind: 'busch', at: [1.3, 7.4], scale: 0.8 }
    ],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'flipper',
    name: 'Flipperkasten',
    idea: 'Schwung holen, oben herum und durch die Pilze.',
    felt: 'rost',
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
      '####################',
      '####################'
    ],
    tee: [1.8, 10.6],
    hole: [5, 4.6],
    land: [],
    parts: [
      { type: 'wall', from: [0, 9.2], to: [6.4, 9.2] },
      { type: 'wall', from: [8.6, 9.2], to: [16, 9.2] },
      { type: 'boost', at: [11.5, 10.6], size: [3, 1.8], angle: 0 },
      { type: 'corner', at: [20, 12], corner: 'se', size: 3.4 },
      { type: 'corner', at: [20, 0], corner: 'ne', size: 3.4 },
      { type: 'corner', at: [0, 0], corner: 'nw', size: 3 },
      { type: 'bumper', at: [12.6, 5.2], r: 0.6 },
      { type: 'bumper', at: [9.6, 2.6], r: 0.6 },
      { type: 'bumper', at: [9.4, 6.4], r: 0.6 },
      { type: 'bumper', at: [16, 3.4], r: 0.45 },
      { type: 'bumper', at: [5.6, 7.2], r: 0.45 }
    ],
    decor: [],
    par: 3,
    limit: 8
  },
  {
    format: 1,
    id: 'eisdiele',
    name: 'Eisdiele',
    idea: 'Auf dem Eis rollt alles weiter. Die Klappe geht nur hinein.',
    felt: 'blau',
    map: [
      '.....iiiiiiiiiii......',
      '.....iiiiiiiiiii......',
      '.....iiiiiiiiiii######',
      '.....iiiiiiiiiii######',
      '.....iiiiiiiiiii######',
      '.....iiiiiiiiiii######',
      '#####iiiiiiiiiii..####',
      '#####iiiiiiiiiii..####',
      '#####iiiiiiiiiii######',
      '#####iiiiiiiiiii######',
      '.....iiiiiiiiiii######'
    ],
    tee: [1.8, 8],
    hole: [20.4, 3.3],
    land: [],
    parts: [
      { type: 'wall', from: [16, 2], to: [16, 2.8] },
      { type: 'oneway', at: [16, 4], width: 2.4, angle: 0 },
      { type: 'wall', from: [16, 5.2], to: [16, 6] },
      { type: 'post', at: [8.6, 6.6], r: 0.55 },
      { type: 'post', at: [12.4, 5.2], r: 0.55 },
      { type: 'post', at: [13, 9], r: 0.55 },
      { type: 'post', at: [9.6, 2.6], r: 0.55 },
      { type: 'post', at: [18.6, 3.7] },
      { type: 'corner', at: [5, 0], corner: 'nw', size: 2.5 },
      { type: 'corner', at: [5, 11], corner: 'sw', size: 2.5 },
      { type: 'bank', at: [16, 0], corner: 'ne', size: 2 },
      { type: 'bank', at: [22, 11], corner: 'se', size: 2.6 },
      { type: 'corner', at: [22, 2], corner: 'ne', size: 1.5 }
    ],
    decor: [
      { kind: 'eis', at: [2.6, 3.4], scale: 1.4 }, { kind: 'tanne', at: [0.8, 1.6] }, { kind: 'blume', at: [4, 1.2], scale: 0.9 }, { kind: 'tanne', at: [18, 0.7] }, { kind: 'knopf', at: [20.8, 0.8] }, { kind: 'kegel', at: [17, 7], scale: 0.8 }
    ],
    par: 2,
    limit: 8
  },
  {
    format: 1,
    id: 'froschsprung',
    name: 'Froschsprung',
    idea: 'Mit zwei Hüpfern über den Teich, oder zu Fuß außen herum.',
    felt: 'tanne',
    map: [
      '#####ww#s#####wwss######',
      '#####ww#s#####wwss######',
      '#####ww#s#####wwss######',
      '#####ww#s#####wwss######',
      '###..................###',
      '###..................###',
      '##########sss###########',
      '##########sss###########'
    ],
    tee: [1.2, 2],
    hole: [21.8, 1.2],
    land: [],
    parts: [
      { type: 'jump', at: [4.1, 0.75], r: 0.72, h: 1.1 },
      { type: 'jump', at: [4.1, 2], r: 0.72, h: 1.1 },
      { type: 'jump', at: [4.1, 3.25], r: 0.72, h: 1.1 },
      { type: 'jump', at: [13.1, 0.75], r: 0.72, h: 1.6 },
      { type: 'jump', at: [13.1, 2], r: 0.72, h: 1.6 },
      { type: 'jump', at: [13.1, 3.25], r: 0.72, h: 1.6 },
      { type: 'corner', at: [0, 8], corner: 'sw', size: 2 },
      { type: 'corner', at: [24, 8], corner: 'se', size: 2 },
      { type: 'corner', at: [24, 0], corner: 'ne', size: 1.5 }
    ],
    decor: [
      { kind: 'pilz', at: [4.4, 5], scale: 1.1 }, { kind: 'busch', at: [7.2, 5.1], scale: 0.9 }, { kind: 'blume', at: [10, 4.9], scale: 0.8 }, { kind: 'pilz', at: [12.6, 5.1], scale: 0.8 }, { kind: 'busch', at: [15.8, 4.9], scale: 0.9 }, { kind: 'blume', at: [18.6, 5.1], scale: 0.9 }
    ],
    par: 3,
    limit: 9
  },
  {
    format: 1,
    id: 'hexenkreisel',
    name: 'Hexenkreisel',
    idea: 'Zwei Spiralen führen hinüber. Die Drehscheibe redet mit.',
    felt: 'pflaume',
    map: [
      '##########..############',
      '##########..############',
      '##########..############',
      '##########..############',
      '##########..####ssss####',
      '##########..####ssss####',
      '##########..############',
      '##########..############',
      '##########..############',
      '##########..############',
      '##########..############'
    ],
    tee: [1.4, 5.5],
    hole: [20.6, 1.8],
    land: [
      { type: 'level', area: [12, 6, 6, 5], z: 0.7 },
      { type: 'ramp', area: [18, 6, 2, 5], angle: 180, z: 0, to: 0.7 }
    ],
    parts: [
      { type: 'disc', at: [5, 5.5], r: 2.3, speed: 0.4 },
      { type: 'teleport', id: 'a', at: [8.6, 1.4] },
      { type: 'teleport', id: 'a', at: [13.4, 2] },
      { type: 'teleport', id: 'b', at: [8.6, 9.6] },
      { type: 'teleport', id: 'b', at: [13.4, 8.5] },
      { type: 'corner', at: [0, 0], corner: 'nw', size: 2.5 },
      { type: 'corner', at: [0, 11], corner: 'sw', size: 2.5 },
      { type: 'corner', at: [24, 11], corner: 'se', size: 3.5 },
      { type: 'corner', at: [24, 0], corner: 'ne', size: 1.5 },
      { type: 'wall', from: [18.4, 0], to: [18.4, 3.3] }
    ],
    decor: [
      { kind: 'kreisel', at: [11, 3], scale: 0.8 }, { kind: 'pilz', at: [11, 6.4] }, { kind: 'knopf', at: [11, 9], scale: 0.9 }
    ],
    par: 3,
    limit: 9
  },
  {
    format: 1,
    id: 'spielzeugfabrik',
    name: 'Spielzeugfabrik',
    idea: 'Erst der Knopf, dann das Tor. Achtung, Rangierbetrieb!',
    felt: 'blau',
    map: [
      '########################',
      '########################',
      '########################',
      '########################',
      '########################',
      '.................#######',
      '.................#######',
      '.................#######',
      '########################',
      '########################',
      '########################',
      '########################'
    ],
    tee: [5, 10],
    hole: [5.2, 1.6],
    land: [],
    parts: [
      { type: 'belt', at: [11.5, 10.65], size: [4, 2.7], angle: 180, speed: 3 },
      { type: 'switch', id: 'tor', at: [19.2, 9.6] },
      { type: 'gate', id: 'tor', at: [9, 2.5], width: 5, angle: 0 },
      { type: 'slider', from: [18.7, 6.5], to: [22.3, 6.5], period: 4.6 },
      { type: 'bank', at: [24, 12], corner: 'se', size: 3 },
      { type: 'bank', at: [24, 0], corner: 'ne', size: 3 },
      { type: 'corner', at: [0, 0], corner: 'nw', size: 2 },
      { type: 'post', at: [14, 2.5] },
      { type: 'post', at: [3.4, 3] },
      { type: 'belt', at: [12.5, 1], size: [4, 2], angle: 180, speed: 6 }
    ],
    decor: [
      { kind: 'baum', at: [1.6, 6.5], scale: 0.8 }, { kind: 'fass', at: [4.6, 6.4], scale: 0.9 }, { kind: 'fass', at: [6, 6.7], scale: 0.7 }, { kind: 'kreisel', at: [8.6, 6.5], scale: 0.8 }, { kind: 'kegel', at: [11, 6.5] }, { kind: 'knopf', at: [13.2, 6.6], scale: 0.9 }, { kind: 'haus', at: [15.4, 6.4], scale: 0.8 }
    ],
    par: 3,
    limit: 10
  },
  {
    format: 1,
    id: 'looping',
    name: 'Der große Looping',
    idea: 'Mit Anlauf durch den Ring, oder leise durch die Mühle.',
    felt: 'rost',
    map: [
      '..######################',
      '..#######www############',
      '..#######www############',
      '..#######www############',
      '..#######www############',
      '..####.............#####',
      '..####.............#####',
      '..####.............#####',
      '..####.............#####',
      '..####.............#####',
      '..####.............#####',
      '########################',
      '########################'
    ],
    tee: [1.4, 12],
    hole: [15.5, 2.8],
    land: [{ type: 'hill', at: [21, 7.5], r: 2.4, h: 0.4 }],
    parts: [
      { type: 'boost', at: [8.6, 11.5], size: [2.4, 1], angle: 0 },
      { type: 'loop', at: [12.5, 11.5], angle: 0, r: 1.5, shift: 1 },
      { type: 'windmill', at: [4, 8.4], angle: 270, width: 4, gap: 1.5, period: 5 },
      { type: 'jump', at: [7.6, 2.8], h: 1.4 },
      { type: 'magnet', at: [18.2, 0.9], r: 3.4, pull: 1 },
      { type: 'bank', at: [24, 13], corner: 'se', size: 2.6 },
      { type: 'bank', at: [24, 0], corner: 'ne', size: 2.8 },
      { type: 'bank', at: [2, 0], corner: 'nw', size: 3 },
      { type: 'bumper', at: [13.2, 1.2], r: 0.45 },
      { type: 'bumper', at: [13.2, 4.1], r: 0.45 }
    ],
    decor: [
      { kind: 'haus', at: [8.4, 7.6], angle: -10, scale: 1.2 }, { kind: 'baum', at: [11, 6.8] }, { kind: 'tanne', at: [13, 8], scale: 1.1 }, { kind: 'zaun', at: [15.6, 9], angle: 6 }, { kind: 'blume', at: [17.2, 6.9] }, { kind: 'busch', at: [15.2, 7] }, { kind: 'kegel', at: [1, 9], scale: 0.9 }, { kind: 'pilz', at: [0.9, 5], scale: 0.9 }
    ],
    par: 4,
    limit: 10
  }
]
