// Checks the finale: node docs/story-mode/fall-01/check-finale.mjs
import { ok, ende, lies } from './check-hilfe.mjs';

const md = lies('finale');
const teile = md.split('### Rätsel ').slice(1).map(t => t.split('\n| Wer |')[0]);
[1, 2, 2, 2].forEach((n, i) => ok((teile[i].match(/^- \[x\] /gm) || []).length === n && (teile[i].match(/^- \[ \] /gm) || []).length === 6 - n, `Schritt ${i + 1}: ${n} von sechs`));
// Edgar's sentences are quoted word for word from the earlier chapters
const alt = ['prolog', 'kapitel1', 'kapitel2', 'kapitel3'].map(lies).join('\n');
for (const [, s] of teile[3].matchAll(/^- \[.\] „(.+)“$/gm)) ok(alt.includes(s), `Zitat steht so im Text: ${s}`);
const lines = md.split('\n').map(l => l.split('|').slice(1, -1).map(c => c.trim())).filter(c => c.length === 3 && ['normal', 'überrascht', 'verärgert', 'froh'].includes(c[1]));
const long = lines.filter(c => c[2].split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„])/).length > 3);
ok(!long.length, `${lines.length} Dialogzeilen, höchstens drei Sätze ${long.map(c => c[2]).join(' / ')}`);
ende();
