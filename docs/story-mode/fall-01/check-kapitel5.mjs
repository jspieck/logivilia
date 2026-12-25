// Checks the riddles of chapter 5: node docs/story-mode/fall-01/check-kapitel5.mjs
import linelog from '../../../shared/puzzles/linelog.js';
import { ok, ende, lies, min, pruefeLogical, pruefeText } from './check-hilfe.mjs';
import { stifte, erbfolge, skizze, skizzeZahlen, geheim, fahrplan } from './kapitel5.daten.mjs';

const md = lies('kapitel5');
const wege = [];
for (let m = 0; m < 2 ** stifte.length; m++) {
  const s = [...stifte];
  s.forEach((_, i) => { if (m >> i & 1) for (const j of [i - 1, i, i + 1]) if (j in s) s[j] ^= 1; });
  if (s.every(Boolean)) wege.push([...stifte.keys()].filter(i => m >> i & 1).map(i => i + 1).join());
}
ok(wege.length === 1 && wege[0] === '1,3,4', `Stifte: genau ein Weg (${wege.join(' / ')})`);
ok(fahrplan('WEIDENAU', [7]) === 'DLPKLUHB' && md.includes('DLPKLUHB') && md.includes('**Lösung: 7**'), 'Überschrift: Weidenau, sieben Stationen');
geheim.forEach(g => ok(md.includes(`**Lösung: ${g.loesung}**`), `Schrift: ${g.geheim} = ${g.loesung}`));
const l = { width: 12, height: 12, numColor: 1, colors: ['#2b3f47', '#ffffff'], information: skizzeZahlen, solution: skizze };
const p = linelog.checkData(l) || linelog.checkSolvable(l);
ok(!p, `Zeichnung: genau eine Lösung ${p ? JSON.stringify(p) : ''}`);
ok(min('05:00', '21:30') === 990 && md.includes('**Lösung: 21:30**'), 'Fahrkarte: 990 Minuten nach fünf ist 21:30');
pruefeLogical('Logical 5', erbfolge, md);
ok(min('06:35', '07:20') === 45, 'Schlusstafel: 45 Minuten bis 07:20');
pruefeText(md, 0);
ende();
