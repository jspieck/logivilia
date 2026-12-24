// Riddle data of chapter 2, shared by check-kapitel2.mjs and spielbar/build.mjs
const P = 0, A = 1, W = 2;
const v = (attr, value) => ({ attr, value });
const bild = zeilen => zeilen.map(z => [...z].map(c => ' .#ox'.indexOf(c) < 2 ? 0 : ' .#ox'.indexOf(c) - 1));

export const schlafplan = {
  description: 'Fünf Fahrgäste, fünf Abteile, fünf Wünsche.',
  question: 'Wer schlief in welchem Abteil, und was hatte er bestellt?',
  clues: [
    'Der Kamillentee ging in die Fünf.',
    'Den Tee hatte Priscilla bestellt.',
    'Zwischen Edgar und Martin lagen genau zwei andere Abteile.',
    'Marys Nummer ist kleiner als die von Serena.',
    'Edgar wollte um sechs geweckt werden.',
    'Das zweite Kopfkissen kam in das Abteil direkt vor dem mit dem Schild „Bitte nicht stören“.',
    'Mary hat sich über alles beschwert, aber nie über ihr Kopfkissen. Sie hatte auch kein zweites.'
  ],
  attributes: [
    { name: 'Fahrgast', values: ['Edgar', 'Martin', 'Mary', 'Priscilla', 'Serena'] },
    { name: 'Abteil', values: ['Abteil 2', 'Abteil 3', 'Abteil 4', 'Abteil 5', 'Abteil 6'], ordered: 'numeric' },
    { name: 'Wunsch', values: ['Kamillentee', 'Kopfkissen', 'Nicht stören', 'Wärmflasche', 'Weckruf'] }
  ],
  solution: [
    ['Edgar', 'Abteil 6', 'Weckruf'], ['Martin', 'Abteil 3', 'Kopfkissen'], ['Mary', 'Abteil 2', 'Wärmflasche'],
    ['Priscilla', 'Abteil 5', 'Kamillentee'], ['Serena', 'Abteil 4', 'Nicht stören']
  ],
  image: '',
  rules: [
    { clue: 0, type: 'same', a: v(W, 'Kamillentee'), b: v(A, 'Abteil 5') },
    { clue: 1, type: 'same', a: v(W, 'Kamillentee'), b: v(P, 'Priscilla') },
    { clue: 2, type: 'differsBy', a: v(P, 'Edgar'), b: v(P, 'Martin'), by: A, offset: 3, abs: true },
    { clue: 3, type: 'before', a: v(P, 'Mary'), b: v(P, 'Serena'), by: A },
    { clue: 4, type: 'same', a: v(P, 'Edgar'), b: v(W, 'Weckruf') },
    { clue: 5, type: 'directlyBefore', a: v(W, 'Kopfkissen'), b: v(W, 'Nicht stören'), by: A },
    { clue: 6, type: 'notSame', a: v(P, 'Mary'), b: v(W, 'Kopfkissen') }
  ]
};
export const tasse = bild([
  '...#..#...',
  '..#..#....',
  '...#..#...',
  '..........',
  '#######...',
  '#########.',
  '#######.##',
  '#########.',
  '.#####....',
  '##########'
]);
// the print of a dancing shoe: narrow sole, tiny heel
export const abdruck = bild([
  '.....###....',
  '....#####...',
  '...######...',
  '...######...',
  '...######...',
  '...#####....',
  '....####....',
  '.....##.....',
  '............',
  '.....###....',
  '.....###....',
  '.....###....'
]);
// linelog numbers for the print, made with generate() from linelogEditor.js (seed 3)
export const abdruckZahlen = [
  '.....7.1....',
  '....22.4....',
  '...8...4....',
  '........7...',
  '...44...8...',
  '...22.......',
  '....7.7.....',
  '.....22.....',
  '............',
  '.....422....',
  '.......4....',
  '.....3.3....'
].map(z => [...z].map(c => +c || 0));
// sliding bars in the trunk, 6 x 6: [lies flat?, row or column, first cell, length]. The first one is the
// brass bar and has to leave on the right.
export const riegel = [[1, 2, 1, 2], [1, 0, 4, 2], [0, 3, 2, 3], [0, 0, 3, 3], [1, 5, 2, 3], [0, 3, 0, 2], [0, 4, 2, 2], [1, 4, 4, 2]];
// Oskar's plan in nine scraps: where each scrap lies at the start and how often it is turned by 90 degrees
export const planstuecke = { lage: [4, 0, 7, 2, 8, 1, 3, 6, 5], drehung: [1, 0, 2, 3, 0, 1, 2, 0, 3] };
