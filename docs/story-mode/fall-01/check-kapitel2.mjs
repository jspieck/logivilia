// Checks the riddles of chapter 2: node docs/story-mode/fall-01/check-kapitel2.mjs
import linelog from '../../../shared/puzzles/linelog.js';
import { ok, ende, lies, min, pruefeLogical, pruefeNonogramm, pruefeStuecke, pruefeText } from './check-hilfe.mjs';
import { schlafplan, tasse, abdruck, abdruckZahlen, riegel, planstuecke } from './kapitel2.daten.mjs';

const md = lies('kapitel2');
pruefeStuecke('Belegungsplan', planstuecke);
pruefeNonogramm('Tasse', tasse, 1);
const l = { width: 12, height: 12, numColor: 1, colors: ['#2b3f47', '#ffffff'], information: abdruckZahlen, solution: abdruck };
const p = linelog.checkData(l) || linelog.checkSolvable(l);
ok(!p, `Abdruck: genau eine Lösung ${p ? JSON.stringify(p) : ''}`);

// The bars: no two overlap, and the brass one gets out
const n = 6, zellen = s => [...Array(s[3]).keys()].map(k => s[0] ? s[1] * n + s[2] + k : (s[2] + k) * n + s[1]);
const alle = riegel.flatMap(zellen);
ok(new Set(alle).size === alle.length && alle.every(c => c >= 0 && c < 36), 'Riegel: keiner liegt auf einem anderen');
let front = [riegel.map(s => s[2])], zuege = 0;
const seen = new Set([front[0].join()]), draussen = s => s[0] + riegel[0][3] === n;
while (front.length && !front.some(draussen)) {
  const next = [];
  for (const s of front) {
    const bars = riegel.map((r, i) => [r[0], r[1], s[i], r[3]]), voll = new Set(bars.flatMap(zellen));
    bars.forEach((b, i) => [-1, 1].forEach(d => {
      for (let q = b[2] + d; ; q += d) {
        const rand = d < 0 ? q : q + b[3] - 1;
        if (rand < 0 || rand >= n || voll.has(b[0] ? b[1] * n + rand : rand * n + b[1])) break;
        const t = s.map((x, j) => j === i ? q : x), k = t.join();
        if (!seen.has(k)) { seen.add(k); next.push(t); }
      }
    }));
  }
  front = next; zuege++;
}
ok(front.length > 0 && zuege > 4, `Riegel: lösbar in ${zuege} Zügen`);

pruefeLogical('Logical 3', schlafplan, md);
ok(5 + 3 * 7 + (7 - 3) === 30 && md.includes('**Lösung: 00:30**'), 'Sanduhr: 5 + 21 + 4 = 30 Minuten nach Mitternacht');
ok(min('03:20', '07:20') === 240, 'Schlusstafel: vier Stunden bis 07:20');
pruefeText(md, 1);
ende();
