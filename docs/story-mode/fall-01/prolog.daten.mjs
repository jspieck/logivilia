// Riddle data of the prologue, shared by check-prolog.mjs and spielbar/build.mjs
// Logical 1: Wer reist womit?
const P = 0, G = 1, K = 2;
const v = (attr, value) => ({ attr, value });
export const gepaeck = {
  description: 'Fünf Fahrgäste, fünf Gepäckstücke, fünf Gewichte. Der Wind hat Oskars Zettel durcheinandergebracht.',
  question: 'Wem gehört welches Gepäckstück, und wie schwer ist es?',
  clues: [
    'Der Lederkoffer gehört Priscilla.',
    'Marys Gepäck wiegt genau doppelt so viel wie der Schrankkoffer.',
    'Serenas Gepäck ist leichter als das von Mary.',
    'Martins Gepäck wiegt 5 kg weniger als der Lederkoffer.',
    'Die Bücherkiste ist schwerer als Priscillas Gepäck.',
    'Die Hutschachtel ist leichter als die Reisetasche.'
  ],
  attributes: [
    { name: 'Fahrgast', values: ['Edgar', 'Martin', 'Mary', 'Priscilla', 'Serena'] },
    { name: 'Gepäckstück', values: ['Bücherkiste', 'Hutschachtel', 'Lederkoffer', 'Reisetasche', 'Schrankkoffer'] },
    { name: 'Gewicht', values: ['3 kg', '6 kg', '9 kg', '14 kg', '22 kg'], ordered: 'numeric' }
  ],
  solution: [
    ['Edgar', 'Bücherkiste', '22 kg'], ['Martin', 'Reisetasche', '9 kg'], ['Mary', 'Hutschachtel', '6 kg'],
    ['Priscilla', 'Lederkoffer', '14 kg'], ['Serena', 'Schrankkoffer', '3 kg']
  ],
  image: '',
  rules: [
    { clue: 0, type: 'same', a: v(P, 'Priscilla'), b: v(G, 'Lederkoffer') },
    { clue: 1, type: 'times', a: v(P, 'Mary'), b: v(G, 'Schrankkoffer'), by: K, factor: 2 },
    { clue: 2, type: 'before', a: v(P, 'Serena'), b: v(P, 'Mary'), by: K },
    { clue: 3, type: 'differsBy', a: v(P, 'Martin'), b: v(G, 'Lederkoffer'), by: K, offset: -5 },
    { clue: 4, type: 'after', a: v(G, 'Bücherkiste'), b: v(P, 'Priscilla'), by: K },
    { clue: 5, type: 'before', a: v(G, 'Hutschachtel'), b: v(G, 'Reisetasche'), by: K }
  ]
};
