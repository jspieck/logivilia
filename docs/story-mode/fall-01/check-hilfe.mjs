// What the checks of chapters 2 and 3 share: logicals, notes and the length of the lines
import { readFileSync } from 'node:fs';
import { solveLogical, brokenRules } from '../../../shared/puzzles/logicalSolver.js';
import logical from '../../../shared/puzzles/logical.js';
import nonogram from '../../../shared/puzzles/nonogram.js';

let bad = 0;
export const ok = (cond, msg) => { console.log((cond ? 'ok    ' : 'FEHLER ') + msg); if (!cond) bad++; };
export const ende = () => process.exit(bad ? 1 : 0);
export const lies = name => readFileSync(new URL(`./${name}.md`, import.meta.url), 'utf8').replace(/\r/g, '');
export const min = (a, b) => ((+b.slice(0, 2) * 60 + +b.slice(3)) - (+a.slice(0, 2) * 60 + +a.slice(3)) + 1440) % 1440;

export function pruefeLogical (name, l, md) {
  const problem = logical.checkData(l);
  ok(!problem, `${name}: Daten gültig ${problem ? JSON.stringify(problem) : ''}`);
  ok(brokenRules(l)?.length === 0, `${name}: Lösung erfüllt alle Hinweise`);
  const zahl = rules => solveLogical({ ...l, rules }, { limit: 3 }).solutions.length;
  ok(zahl(l.rules) === 1, `${name}: genau eine Lösung`);
  l.rules.forEach((_, i) => ok(zahl(l.rules.filter((q, j) => j !== i)) > 1, `${name}: Hinweis ${i + 1} ist nötig`));
  l.clues.forEach((c, i) => ok(md.includes(`\n${i + 1}. ${c}\n`), `Text im Kapitel: ${c}`));
  l.solution.forEach(z => ok(md.includes(`| ${z.join(' | ')} |`), `Lösung im Kapitel: ${z.join(', ')}`));
}
export function pruefeNonogramm (name, bild, farben) {
  const d = { width: bild[0].length, height: bild.length, numColor: farben, colors: [...['#3d2a1e', '#4f7350'].slice(0, farben), '#ffffff'], solution: bild };
  ok(!nonogram.checkData(d) && !nonogram.checkSolvable(d), `${name}: genau eine Lösung`);
}
export function pruefeStuecke (name, { lage, drehung }) {
  ok([...lage].sort().join('') === '012345678' && drehung.length === 9 && drehung.every(d => d >= 0 && d < 4), `${name}: neun verschiedene Stücke`);
  ok(lage.every((t, i) => t !== i || drehung[i]), `${name}: kein Stück liegt schon richtig`);
}
export function pruefeText (md, widersprueche) {
  ok((md.match(/^- \[x\] /gm) || []).length === 2 * widersprueche && (md.match(/^- \[ \] /gm) || []).length === 4 * widersprueche, 'Zettel: je zwei von sechs');
  const lines = md.split('\n').map(l => l.split('|').slice(1, -1).map(c => c.trim())).filter(c => c.length === 3 && ['normal', 'überrascht', 'verärgert', 'froh'].includes(c[1]));
  const long = lines.filter(c => c[2].split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„])/).length > 3);
  ok(!long.length, `${lines.length} Dialogzeilen, höchstens drei Sätze ${long.map(c => c[2]).join(' / ')}`);
}
