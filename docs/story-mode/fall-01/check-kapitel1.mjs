// Checks the riddles of chapter 1: node docs/story-mode/fall-01/check-kapitel1.mjs
import { readFileSync } from 'node:fs';
import { solveLogical, brokenRules } from '../../../shared/puzzles/logicalSolver.js';
import logical from '../../../shared/puzzles/logical.js';
import nonogram from '../../../shared/puzzles/nonogram.js';
import { beute, monogramm, gravur, dose, uhr } from './kapitel1.daten.mjs';

let bad = 0;
const ok = (cond, msg) => { console.log((cond ? 'ok    ' : 'FEHLER ') + msg); if (!cond) bad++; };
const md = readFileSync(new URL('./kapitel1.md', import.meta.url), 'utf8');

ok(36 - 4 * 5 - 4 * 5 / 2 === 6 && md.includes('**Lösung: 6**'), 'Löffel: 36 - 20 - 10 = 6');

const problem = logical.checkData(beute);
ok(!problem, 'Logical: Daten gültig ' + (problem ? JSON.stringify(problem) : ''));
ok(brokenRules(beute)?.length === 0, 'Logical: Lösung erfüllt alle Hinweise');
const r = solveLogical(beute, { limit: 3 });
ok(r.solutions.length === 1, `Logical: ${r.solutions.length} Lösung(en), Technik ${r.technique}`);
beute.rules.forEach((_, i) => {
  const n = solveLogical({ ...beute, rules: beute.rules.filter((q, j) => j !== i) }, { limit: 3 }).solutions.length;
  ok(n > 1, `Logical: Hinweis ${i + 1} ist nötig`);
});
beute.clues.forEach(c => ok(md.includes(c), `Text im Kapitel: ${c}`));

const nono = { width: 10, height: 10, numColor: 1, colors: ['#3d2a1e', '#ffffff'], solution: monogramm };
ok(!nonogram.checkData(nono) && nonogram.solve(nonogram.computeClues(nono)).solutions.length === 1, 'Monogramm: genau eine Lösung');

ok((gravur + gravur).includes('FÜRIMMERHELENE') && gravur.length === 14, 'Ring: rundherum FÜR IMMER HELENE');

// The watch: of all 720 times, only one fits the angle of the hands when nobody knows where the top is
const lage = t => [t / 2 % 30, ((t % 60 * 6 - t / 2) % 360 + 360) % 360].join();
const zeit = uhr.stunde % 12 * 60 + uhr.minute;
const passt = [...Array(720).keys()].filter(t => lage(t) === lage(zeit));
ok(passt.length === 1, `Uhr: ${passt.length} Zeit passt zur Stellung der Zeiger`);
ok(uhr.minute % 12 === 0, 'Uhr: beide Zeiger stehen genau auf einem Strich');

// Sliding tiles: shortest way by breadth-first search
const ziel = '123456780';
let front = [dose.join('')], n = 0;
const seen = new Set(front);
while (front.length && !front.includes(ziel)) {
  const next = [];
  for (const s of front) {
    const i = s.indexOf('0');
    for (const j of [i - 3, i + 3, i % 3 ? i - 1 : -1, i % 3 < 2 ? i + 1 : -1]) {
      if (j < 0 || j > 8) continue;
      const a = [...s]; [a[i], a[j]] = [a[j], a[i]];
      const t = a.join('');
      if (!seen.has(t)) { seen.add(t); next.push(t); }
    }
  }
  front = next; n++;
}
ok(front.length > 0, `Puderdose: lösbar in ${n} Zügen`);

ok((md.match(/^- \[x\] /gm) || []).length === 2 && (md.match(/^- \[ \] /gm) || []).length === 4, 'Widerspruch: zwei von sechs Notizen');
const min = (a, b) => ((+b.slice(0, 2) * 60 + +b.slice(3)) - (+a.slice(0, 2) * 60 + +a.slice(3)) + 1440) % 1440;
ok(min('01:52', '07:20') === 5 * 60 + 28, 'Schlusstafel: 5 Stunden 28 Minuten bis 07:20');
ok(min('23:50', '01:20') === 90 && min('00:20', '01:20') === 60, 'Todeszeit: 60 bis 90 Minuten vor 01:20');

const lines = md.split('\n').map(l => l.split('|').slice(1, -1).map(c => c.trim())).filter(c => c.length === 3 && ['normal', 'überrascht', 'verärgert', 'froh'].includes(c[1]));
const long = lines.filter(c => c[2].split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„])/).length > 3);
ok(!long.length, `${lines.length} Dialogzeilen, höchstens drei Sätze ${long.map(c => c[2]).join(' / ')}`);
process.exit(bad ? 1 : 0);
