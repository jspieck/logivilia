// Checks the riddles of chapter 4: node docs/story-mode/fall-01/check-kapitel4.mjs
import { ok, ende, lies, min, pruefeNonogramm, pruefeStuecke, pruefeText } from './check-hilfe.mjs';
import { blumen, fotostuecke, siegel } from './kapitel4.daten.mjs';

const md = lies('kapitel4');
const zahl = [...blumen].sort((a, b) => a[1] - b[1]).map(b => b[0]).join('');
ok(new Set(blumen.map(b => b[1])).size === 4 && md.includes(`**Lösung: ${zahl}**`), `Stickerei: ${zahl}`);
const briefe = [...md.matchAll(/^- \((\d)\) /gm)].map(m => +m[1]);
ok([...briefe].sort().join('') === '123456' && briefe.every((n, i) => n !== i + 1), `Briefe: sechs verschiedene, keiner liegt schon richtig (${briefe})`);
pruefeStuecke('Foto', fotostuecke);
const geld = [10];
for (let jahr = 1; jahr < 10; jahr++) geld.push(geld.at(-1) + jahr);
ok(md.includes(`${geld.slice(0, 9).join(', ')} und dann ein Fleck`) && md.includes(`**Lösung: ${geld[9]}**`), `Zahlungen: ${geld}`);
pruefeNonogramm('Siegel', siegel, 1);
ok(siegel.every(z => z.join('') === [...z].reverse().join('')), 'Siegel: links und rechts gleich');
ok(min('05:25', '07:20') === 115, 'Schlusstafel: 1 Stunde 55 Minuten bis 07:20');
pruefeText(md, 0);
ende();
