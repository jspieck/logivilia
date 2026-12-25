// Riddle data of chapter 5, shared by check-kapitel5.mjs and spielbar/build.mjs
const N = 0, V = 1, P = 2;
const v = (attr, value) => ({ attr, value });
const bild = zeilen => zeilen.map(z => [...z].map(c => +(c === '#')));

// lock pins, 1 = up. A press flips the pin and both neighbours; the only way is 1, 3 and 4
export const stifte = [0, 1, 1, 1, 0, 1];

// Edgar's timetable script: every letter travels too far, word by word
export const fahrplan = (satz, zahlen) => satz.split(' ').map((w, i) => [...w].map(b => String.fromCharCode(65 + (b.charCodeAt(0) - 65 + zahlen[i % zahlen.length]) % 26)).join('')).join(' ');
export const geheim = [['SIE HAT EINE TOCHTER', [7]], ['SUCH DEN MANTEL', [7, 8, 9]]].map(([loesung, z]) => ({ loesung, geheim: fahrplan(loesung, z) }));

export const erbfolge = {
  description: 'Fünf Verwandte des Königs, einer nach dem anderen.',
  question: 'Wer ist wie mit dem König verwandt, und auf welchem Platz der Thronfolge?',
  clues: [
    'Eine Tochter steht immer ganz vorn.',
    'Ottilie hat auf den Thron verzichtet und steht ganz hinten.',
    'Die Schwester des Königs ist ins Kloster gegangen und hat verzichtet.',
    'Der Neffe steht vor dem Onkel, und der Onkel steht vor der Cousine.',
    'Wilma steht direkt hinter Kasimir.',
    'Edgar steht vor Kasimir, aber nicht auf Platz eins.'
  ],
  attributes: [
    { name: 'Name', values: ['Edgar', 'Kasimir', 'Ottilie', 'Priscilla', 'Wilma'] },
    { name: 'Verwandt als', values: ['Cousine', 'Neffe', 'Onkel', 'Schwester', 'Tochter'] },
    { name: 'Platz', values: ['Platz 1', 'Platz 2', 'Platz 3', 'Platz 4', 'Platz 5'], ordered: 'list' }
  ],
  solution: [
    ['Edgar', 'Neffe', 'Platz 2'], ['Kasimir', 'Onkel', 'Platz 3'], ['Ottilie', 'Schwester', 'Platz 5'],
    ['Priscilla', 'Tochter', 'Platz 1'], ['Wilma', 'Cousine', 'Platz 4']
  ],
  image: '',
  rules: []
};
const paare = (f, a, b) => ({ type: 'anyOf', rules: [1, 2, 3, 4, 5].flatMap(i => [1, 2, 3, 4, 5].filter(j => f(i, j)).map(j => ({ type: 'allOf', rules: [{ type: 'same', a, b: v(P, `Platz ${i}`) }, { type: 'same', a: b, b: v(P, `Platz ${j}`) }] }))) });
const vor = (i, j) => i < j;
erbfolge.rules = [
  { clue: 0, type: 'same', a: v(V, 'Tochter'), b: v(P, 'Platz 1') },
  { clue: 1, type: 'same', a: v(N, 'Ottilie'), b: v(P, 'Platz 5') },
  { clue: 2, type: 'same', a: v(V, 'Schwester'), b: v(N, 'Ottilie') },
  { clue: 3, type: 'allOf', rules: [paare(vor, v(V, 'Neffe'), v(V, 'Onkel')), paare(vor, v(V, 'Onkel'), v(V, 'Cousine'))] },
  { clue: 4, ...paare((i, j) => j === i + 1, v(N, 'Kasimir'), v(N, 'Wilma')) },
  { clue: 5, type: 'allOf', rules: [paare(vor, v(N, 'Edgar'), v(N, 'Kasimir')), { type: 'notSame', a: v(N, 'Edgar'), b: v(P, 'Platz 1') }] }
];

// Edgar's sketch: the pendant with its loop, round above and pointed below
export const skizze = bild([
  '.....##.....',
  '....#..#....',
  '.....##.....',
  '..########..',
  '.##########.',
  '.##.####.##.',
  '.###.##.###.',
  '.##########.',
  '..########..',
  '...######...',
  '....####....',
  '.....##.....'
]);
// made with generate() from linelogEditor.js (seed 3)
export const skizzeZahlen = [
  '.....22.....',
  '....1..1....',
  '.....22.....',
  '..6...73.3..',
  '.2...73.34..',
  '.2..1..7.4..',
  '...4..7.43..',
  '.62.8..4.23.',
  '..2......2..',
  '...444..4...',
  '.......4....',
  '.....8......'
].map(z => [...z].map(c => +c || 0));
