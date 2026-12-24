// Riddle data of chapter 3, shared by check-kapitel3.mjs and spielbar/build.mjs
const P = 0, Z = 1, G = 2;
const v = (attr, value) => ({ attr, value });
const bild = zeilen => zeilen.map(z => [...z].map(c => ({ '.': 0, '#': 1, o: 2 })[c]));

export const schritte = {
  description: 'Fünfmal ging jemand durch den Gang.',
  question: 'Wer ging wann durch den Gang, und was hat Oskar gehört?',
  clues: [
    'Adele kam mit dem Teegeschirr.',
    'Das Entschuldigen war Priscilla.',
    'Fünf Minuten nach den Tanzschuhen hat sich jemand entschuldigt.',
    'Martin trug Pantoffeln.',
    'Als die Seide raschelte, war Martin schon seit zehn Minuten vorbei.',
    'Serena trug keine Seide.'
  ],
  attributes: [
    { name: 'Wer', values: ['Adele', 'Martin', 'Priscilla', 'Serena', 'Unbekannt'] },
    { name: 'Uhrzeit', values: ['23:15', '23:50', '00:00', '00:05', '00:10'], ordered: 'list' },
    { name: 'Geräusch', values: ['Entschuldigung', 'Pantoffeln', 'Seide', 'Tanzschuhe', 'Teegeschirr'] }
  ],
  solution: [
    ['Adele', '23:15', 'Teegeschirr'], ['Martin', '23:50', 'Pantoffeln'], ['Priscilla', '00:10', 'Entschuldigung'],
    ['Serena', '00:05', 'Tanzschuhe'], ['Unbekannt', '00:00', 'Seide']
  ],
  image: '',
  rules: [
    { clue: 0, type: 'same', a: v(P, 'Adele'), b: v(G, 'Teegeschirr') },
    { clue: 1, type: 'same', a: v(P, 'Priscilla'), b: v(G, 'Entschuldigung') },
    // five minutes apart: 00:00/00:05 or 00:05/00:10
    { clue: 2, type: 'anyOf', rules: [['00:00', '00:05'], ['00:05', '00:10']].map(([a, b]) => ({ type: 'allOf', rules: [{ type: 'same', a: v(G, 'Tanzschuhe'), b: v(Z, a) }, { type: 'same', a: v(G, 'Entschuldigung'), b: v(Z, b) }] })) },
    { clue: 3, type: 'same', a: v(P, 'Martin'), b: v(G, 'Pantoffeln') },
    // ten minutes apart: 23:50/00:00 or 00:00/00:10
    { clue: 4, type: 'anyOf', rules: [['23:50', '00:00'], ['00:00', '00:10']].map(([a, b]) => ({ type: 'allOf', rules: [{ type: 'same', a: v(P, 'Martin'), b: v(Z, a) }, { type: 'same', a: v(G, 'Seide'), b: v(Z, b) }] })) },
    { clue: 5, type: 'notSame', a: v(P, 'Serena'), b: v(G, 'Seide') }
  ]
};
// the pendant: 1 = gold crown, 2 = green twig
export const anhaenger = bild([
  '#...##...#',
  '##..##..##',
  '##########',
  '.########.',
  '.########.',
  '..........',
  '.oo.o..oo.',
  'oooooooooo',
  '.oo..o.oo.',
  '....oo....'
]);
// the burnt letter in nine scraps, as planstuecke in kapitel2.daten.mjs
export const briefstuecke = { lage: [5, 3, 8, 6, 1, 0, 2, 4, 7], drehung: [2, 1, 0, 3, 2, 1, 3, 0, 1] };
