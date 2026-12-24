// Checks the prologue riddles (prolog.md): node docs/story-mode/fall-01/check-prolog.mjs
import { readFileSync } from 'node:fs';
import { solveLogical, brokenRules } from '../../../shared/puzzles/logicalSolver.js';
import logical from '../../../shared/puzzles/logical.js';
import nonogram from '../../../shared/puzzles/nonogram.js';

let bad = 0;
const ok = (cond, msg) => { console.log((cond ? 'ok    ' : 'FEHLER ') + msg); if (!cond) bad++; };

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
const problem = logical.checkData(gepaeck);
ok(!problem, 'Logical: Daten gültig ' + (problem ? JSON.stringify(problem) : ''));
ok(brokenRules(gepaeck)?.length === 0, 'Logical: Lösung erfüllt alle Hinweise');
const r = solveLogical(gepaeck, { limit: 3 });
ok(r.solutions.length === 1, `Logical: ${r.solutions.length} Lösung(en), Technik ${r.technique}`);
// Clue 1 is a gift: the player already knows it from the suitcase riddle.
gepaeck.rules.forEach((_, i) => {
  if (i === 0) return;
  const n = solveLogical({ ...gepaeck, rules: gepaeck.rules.filter((q, j) => j !== i) }, { limit: 3 }).solutions.length;
  ok(n > 1, `Logical: Hinweis ${i + 1} ist nötig`);
});

// Edgars Geheimschrift: jeder Buchstabe steigt drei Stationen später aus
const shift = (s, n) => s.replace(/[A-Z]/g, c => String.fromCharCode((c.charCodeAt(0) - 65 + n + 26) % 26 + 65));
export const geheim = 'JXWH UHLVH';
ok(shift(geheim, -3) === 'GUTE REISE', `Geheimschrift: ${geheim} = ${shift(geheim, -3)}`);
const md = (() => { try { return readFileSync(new URL('./prolog.md', import.meta.url), 'utf8'); } catch { return null; } })();

// Streichhölzer: genau ein Hölzchen umlegen (Ziffern mit sieben Strichen, + und −)
const D = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function matches (start) {
  const [a, op, b, , c] = start;
  const cells = [new Set(D[a]), new Set(op === '+' ? 'hv' : 'h'), new Set(D[b]), new Set(D[c])];
  const room = ['abcdefg', 'hv', 'abcdefg', 'abcdefg'];
  const digit = s => Object.keys(D).find(k => D[k].length === s.size && [...D[k]].every(x => s.has(x)));
  const found = new Set();
  cells.forEach((from, i) => [...from].forEach(m => room.forEach((all, j) => [...all].forEach(t => {
    if (cells[j].has(t)) return;
    const n = cells.map(s => new Set(s));
    n[i].delete(m); n[j].add(t);
    if (!n[1].has('h')) return;
    const [x, y, z] = [digit(n[0]), digit(n[2]), digit(n[3])];
    if (x === undefined || y === undefined || z === undefined) return;
    const plus = n[1].has('v');
    if ((plus ? +x + +y : x - y) === +z) found.add(`${x}${plus ? '+' : '-'}${y}=${z}`);
  }))));
  return [...found];
}
const m = matches('1+1=3');
ok(m.length === 1 && m[0] === '1+1=2', `Streichhölzer 1+1=3: ${m.join(', ')}`);

const tafel = JSON.parse(readFileSync(new URL('../../../backend/story/s1-01-zug/puzzles.json', import.meta.url), 'utf8')).find(p => p.id === 'r01');
ok(nonogram.solve(nonogram.computeClues(tafel.data)).solutions.length === 1, 'Anzeigetafel: genau eine Lösung');

if (md) {
  for (const c of gepaeck.clues) ok(md.includes(c), `Text im Prolog: ${c}`);
  ok(md.includes(geheim), 'Geheimschrift steht im Prolog');
  const moods = ['normal', 'überrascht', 'verärgert', 'froh'];
  const lines = md.split('\n').map(l => l.split('|').slice(1, -1).map(c => c.trim())).filter(c => c.length === 3 && moods.includes(c[1]));
  const long = lines.filter(c => c[2].split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„])/).length > 3);
  ok(!long.length, `${lines.length} Dialogzeilen, höchstens drei Sätze ${long.map(c => c[2]).join(' / ')}`);
}
process.exit(bad ? 1 : 0);
