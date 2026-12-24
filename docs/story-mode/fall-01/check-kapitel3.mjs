// Checks the riddles of chapter 3: node docs/story-mode/fall-01/check-kapitel3.mjs
import { ok, ende, lies, min, pruefeLogical, pruefeNonogramm, pruefeStuecke, pruefeText } from './check-hilfe.mjs';
import { schritte, anhaenger, briefstuecke } from './kapitel3.daten.mjs';

const md = lies('kapitel3');
// Oskar's sums: exactly one way with one or two cords missing at most twice per window
const wege = [];
for (let m = 0; m < 3 ** 6; m++) {
  const k = [...Array(6).keys()].map(i => Math.floor(m / 3 ** i) % 3);
  if ([4, 3, 3, 4, 4].every((s, i) => k[i] + k[i + 1] === s)) wege.push(k.join(''));
}
ok(wege.length === 1 && wege[0] === '221222' && md.includes('**Lösung: 3**'), `Kordeln: genau eine Möglichkeit (${wege})`);
pruefeNonogramm('Anhänger', anhaenger, 2);
pruefeStuecke('Brief', briefstuecke);
ok(min('00:15', '12:00') === min('00:00', '11:45') && md.includes('**Lösung: 00:15**'), 'Spiegel: 00:15 sieht aus wie Viertel vor zwölf');
pruefeLogical('Logical 4', schritte, md);
ok(min('04:35', '07:20') === 165, 'Schlusstafel: 2 Stunden 45 Minuten bis 07:20');
pruefeText(md, 1);
ende();
