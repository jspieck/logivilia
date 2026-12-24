// Riddle data of chapter 1, shared by check-kapitel1.mjs and spielbar/build.mjs
const O = 0, G = 1, V = 2;
const v = (attr, value) => ({ attr, value });
const not = (a, ...bs) => bs.map(b => ({ type: 'notSame', a, b }));
export const beute = {
  description: 'Fünf Bestohlene, fünf Gegenstände, fünf Verstecke.',
  question: 'Wem gehört was, und wo lag es vorher?',
  clues: [
    'Die Taschenuhr lag im Nachttisch.',
    'Unter dem Kopfkissen lag nichts aus Metall.',
    'Im Waschbeutel steckten weder Löffel noch Puder.',
    'Marys Sache lag in der Hutschachtel.',
    'Das P auf der Briefmappe passt nur zu Priscilla.',
    'Die Puderdose gehört einer Dame, aber nicht Adele.',
    'Adele betritt den Schlafwagen nur mit Tee. Ihre Sache lag weder im Nachttisch noch im Waschbeutel.',
    'Ignaz war nie verheiratet.'
  ],
  attributes: [
    { name: 'Bestohlen', values: ['Adele', 'Ignaz', 'Martin', 'Mary', 'Priscilla'] },
    { name: 'Gegenstand', values: ['Briefmappe', 'Ehering', 'Löffel', 'Puderdose', 'Taschenuhr'] },
    { name: 'Lag vorher', values: ['Hutschachtel', 'Kopfkissen', 'Nachttisch', 'Schublade', 'Waschbeutel'] }
  ],
  solution: [
    ['Adele', 'Löffel', 'Schublade'], ['Ignaz', 'Taschenuhr', 'Nachttisch'], ['Martin', 'Ehering', 'Waschbeutel'],
    ['Mary', 'Puderdose', 'Hutschachtel'], ['Priscilla', 'Briefmappe', 'Kopfkissen']
  ],
  image: '',
  rules: [
    { clue: 0, type: 'same', a: v(G, 'Taschenuhr'), b: v(V, 'Nachttisch') },
    { clue: 1, type: 'allOf', rules: not(v(V, 'Kopfkissen'), v(G, 'Ehering'), v(G, 'Löffel'), v(G, 'Puderdose'), v(G, 'Taschenuhr')) },
    { clue: 2, type: 'allOf', rules: not(v(V, 'Waschbeutel'), v(G, 'Löffel'), v(G, 'Puderdose')) },
    { clue: 3, type: 'same', a: v(O, 'Mary'), b: v(V, 'Hutschachtel') },
    { clue: 4, type: 'same', a: v(O, 'Priscilla'), b: v(G, 'Briefmappe') },
    { clue: 5, type: 'allOf', rules: not(v(G, 'Puderdose'), v(O, 'Adele'), v(O, 'Ignaz'), v(O, 'Martin')) },
    { clue: 6, type: 'allOf', rules: not(v(O, 'Adele'), v(V, 'Nachttisch'), v(V, 'Waschbeutel')) },
    { clue: 7, type: 'notSame', a: v(O, 'Ignaz'), b: v(G, 'Ehering') }
  ]
};
export const monogramm = [
  '.#######..',
  '..##...##.',
  '..##....##',
  '..##....##',
  '..##...##.',
  '..######..',
  '..##......',
  '..##......',
  '..##......',
  '.####.....'
].map(z => [...z].map(c => +(c === '#')));
export const gravur = 'MERHELENEFÜRIM'; // read round the ring: FÜR IMMER HELENE
export const dose = [1, 6, 2, 5, 3, 8, 4, 7, 0]; // sliding tiles row by row, 0 = gap, solved = 1..8,0
export const uhr = { stunde: 22, minute: 48, drehung: 137 }; // how far the case is turned
