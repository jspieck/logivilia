// Builds the playable chapters from the scripts:
//   node docs/story-mode/fall-01/spielbar/build.mjs
// All spoken lines, stage directions, notes, questions and hints come from
// ../prolog.md, ../kapitel1.md to ../kapitel5.md and ../finale.md. Change the text there, run this again and
// reload the page. What belongs to a riddle but not to the text (areas in the
// picture, grids) stands in KAPITEL below or in kapitelN.daten.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { bundleBoards } from '../../../../frontend/src/story-boards/bundle.mjs';
import { getPlugin } from '../../../../shared/puzzles/index.js';
import { difficultyLevel, puzzleScore } from '../../../../shared/puzzles/difficultyScore.js';
import { rahmen } from './rokoko.mjs';
import { gepaeck } from '../prolog.daten.mjs';
import { beute, monogramm, gravur, dose, uhr } from '../kapitel1.daten.mjs';
import { schlafplan, tasse, abdruck, abdruckZahlen, riegel, planstuecke } from '../kapitel2.daten.mjs';
import { schritte, anhaenger, briefstuecke } from '../kapitel3.daten.mjs';
import { stickerei, foto, fotostuecke, siegel } from '../kapitel4.daten.mjs';
import { stifte, erbfolge, skizze, skizzeZahlen, geheim } from '../kapitel5.daten.mjs';

const at = p => new URL(p, import.meta.url);
const MOODS = ['normal', 'überrascht', 'verärgert', 'froh'];
// Lines inside a riddle section that describe the riddle, not the story
const RIDDLE_TEXT = /^(Drei Stellen|Tipps?:|Motiv:|Darunter|Frage:|Auf der Bank liegt|Aufgabe:|\*Fünf|\*\*Weg|\d+\. |- )/;

const tafel = JSON.parse(readFileSync(at('../../../../backend/story/s1-01-zug/puzzles.json'), 'utf8')).find(p => p.id === 'r01').data.solution;
// Nonograms, linelogs and logicals are played on the site's own boards, from the same data as on the site
const brett = (art, daten, extra) => {
  const fehler = getPlugin(art).checkData(daten) || getPlugin(art).checkSolvable?.(daten);
  if (fehler) throw new Error(`${art}: ${JSON.stringify(fehler)}`);
  return { typ: 'brett', art, daten, stufe: difficultyLevel(puzzleScore(art, daten)), ...extra };
};
const PAPIER = '#fdf8ea'; // the boards' empty cells, as --board-bg in nachtzug-brett.css
const logik = l => brett('logical', l);
const nono = (bild, { farben = ['#2b3f47'], ...extra } = {}) => brett('nonogram', { width: bild[0].length, height: bild.length, numColor: farben.length, colors: [...farben, PAPIER], solution: bild }, extra);
const linien = (bild, zahlen) => brett('linelog', { width: bild[0].length, height: bild.length, numColor: 1, colors: ['#2b3f47', PAPIER], information: zahlen, solution: bild });
const KAPITEL = [
  {
    name: 'prolog', titel: 'Prolog', szenen: 6, weiter: ['kapitel1.html', 'Weiter zu Kapitel 1'],
    blick: [['Hand', [295, 722, 70, 52]], ['Saum', [1255, 850, 130, 68]]],
    raetsel: {
      // petals on the lid, torn tag, dry lid / wet bench
      1: { typ: 'suche', frage: 'Ein Koffer steht allein auf dem Bahnsteig. Wem gehört er, und seit wann steht er da? Drei Stellen im Bild verraten etwas darüber.', orte: [[[785, 662, 132, 54]], [[918, 682, 100, 52]], [[180, 745, 335, 155]]] },
      2: nono(tafel, { frage: 'Die Zahlen sagen, wie viele Klappen in einer Reihe zusammen dunkel sind.', tafel: true }),
      3: { typ: 'schrift', frage: 'Jeder Buchstabe ist ein Fahrgast, der drei Stationen zu spät aussteigt. Was steht auf der Karte?', geheim: 'JXWH UHLVH', loesung: 'GUTE REISE' },
      4: { typ: 'holz' },
      5: logik(gepaeck)
    }
  },
  {
    name: 'kapitel1', titel: 'Kapitel 1', szenen: 7, blick: [], weiter: ['kapitel2.html', 'Weiter zu Kapitel 2'],
    raetsel: {
      1: { typ: 'wort' },
      2: { typ: 'wort' },
      // both curtain cords, flowers in the dry basin, bag under the mattress
      3: { typ: 'suche', frage: 'Schau dich in Ruhe um. Drei Dinge in diesem Abteil sind auffällig.', orte: [[[935, 500, 105, 130], [1380, 500, 105, 130]], [[170, 640, 220, 170]], [[720, 880, 220, 120]]] },
      4: { typ: 'uhr', ...uhr },
      5: { typ: 'wort', ring: gravur },
      6: { typ: 'schiebe', start: dose },
      7: nono(monogramm),
      8: logik(beute),
      9: { typ: 'widerspruch' }
    }
  },
  {
    name: 'kapitel2', titel: 'Kapitel 2', szenen: 7, blick: [], weiter: ['kapitel3.html', 'Weiter zu Kapitel 3'],
    raetsel: {
      1: { typ: 'suche', frage: 'Schau dir die beiden Türen genau an. Drei Dinge sind hier auffällig.', orte: [[[840, 250, 245, 80]], [[1420, 250, 250, 80]], [[940, 955, 630, 60]]] },
      2: { typ: 'fetzen', motiv: 'plan', ...planstuecke },
      3: nono(tasse),
      4: linien(abdruck, abdruckZahlen),
      5: { typ: 'riegel', riegel },
      6: logik(schlafplan),
      7: { typ: 'zeit', stunde: 0, minute: 30 },
      8: { typ: 'widerspruch' }
    }
  },
  {
    name: 'kapitel3', titel: 'Kapitel 3', szenen: 7, blick: [], weiter: ['kapitel4.html', 'Weiter zu Kapitel 4'],
    raetsel: {
      1: { typ: 'wort' },
      2: { typ: 'suche', frage: 'Schau dich in Abteil 3 um. Drei Dinge sind hier auffällig.', orte: [[[950, 265, 200, 455]], [[455, 750, 135, 85]], [[1440, 800, 255, 195]]] },
      3: nono(anhaenger, { farben: ['#b9842b', '#4f7350'] }),
      4: { typ: 'fetzen', motiv: 'brief', ...briefstuecke },
      5: { typ: 'widerspruch' },
      6: { typ: 'suche', frage: 'Schau dich in Abteil 2 um. Drei Dinge sind hier auffällig.', orte: [[[720, 930, 80, 85]], [[455, 565, 245, 250]], [[190, 690, 165, 115]]] },
      7: { typ: 'spiegeluhr', stunde: 0, minute: 15 },
      8: logik(schritte)
    }
  },
  {
    name: 'kapitel4', titel: 'Kapitel 4', szenen: 7, blick: [], weiter: ['kapitel5.html', 'Weiter zu Kapitel 5'],
    raetsel: {
      1: { typ: 'suche', frage: 'Schau dir den Mantel genau an. Drei Dinge sind auffällig.', orte: [[[980, 485, 105, 170]], [[1085, 415, 70, 330]], [[1110, 785, 190, 130]]] },
      2: { typ: 'wort', svg: stickerei },
      3: { typ: 'ordnen' },
      4: { typ: 'fetzen', svg: foto, ...fotostuecke },
      5: { typ: 'wort' },
      6: nono(siegel)
    }
  },
  {
    name: 'kapitel5', titel: 'Kapitel 5', szenen: 7, blick: [], weiter: ['finale.html', 'Weiter zum Finale'],
    raetsel: {
      1: { typ: 'stifte', stifte },
      2: { typ: 'wort' },
      3: { typ: 'schrift', falsch: 'Das ergibt noch keinen Satz.', ...geheim[0] },
      4: linien(skizze, skizzeZahlen),
      5: { typ: 'schrift', falsch: 'Das ergibt noch keinen Satz.', ...geheim[1] },
      6: { typ: 'zeit', stunde: 21, minute: 30 },
      7: logik(erbfolge)
    }
  },
  {
    name: 'finale', titel: 'Finale', szenen: 6, blick: [], falsch: 'Zusammen beweisen die beiden das nicht.',
    raetsel: { 1: { typ: 'widerspruch', karten: 1 }, 2: { typ: 'widerspruch' }, 3: { typ: 'widerspruch' }, 4: { typ: 'widerspruch' }, 5: { typ: 'wort' } }
  }
];

const info = JSON.parse(readFileSync(at('bilder/bilder.json'), 'utf8'));
const player = readFileSync(at('player.html'), 'utf8').replaceAll('/*ROKOKO*/', rahmen());
const boards = await bundleBoards();
const brettStil = readFileSync(at('nachtzug-brett.css'), 'utf8');
for (const k of KAPITEL) {
  const md = readFileSync(at(`../${k.name}.md`), 'utf8').replace(/\r/g, '');
  const scenes = [];
  let scene = null, riddle = null, look = null;
  let quote = [];
  const flushQuote = () => {
    const lines = quote.filter(Boolean);
    if (lines.length && /Uhr\.\*\*/.test(lines[0])) scene.events.push({ t: 'ende', text: lines.map(l => l.replaceAll('*', '')) });
    else if (lines.length && /^\*\*(Brief|Telegramm)\*\*$/.test(lines[0])) scene.events.push({ t: 'papier', art: lines[0].replaceAll('*', '').toLowerCase(), text: lines.slice(1) });
    quote = [];
  };
  for (const raw of md.split('\n')) {
    const line = raw.trim();
    if (quote.length && !line.startsWith('>')) flushQuote();
    let m;
    if ((m = line.match(/^## Szene (\d+): (.*)/))) { scene = { no: +m[1], title: m[2], events: [] }; scenes.push(scene); riddle = look = null; continue; }
    if (line.startsWith('## ')) { scene = null; continue; }
    if (!scene || !line || line === '---') continue;
    if ((m = line.match(/^<!-- Bild: (\w+) -->$/))) { scene.events.push({ t: 'bild', name: m[1] }); continue; }
    if (line.startsWith('>')) { quote.push(line.replace(/^>\s?/, '')); continue; }
    if ((m = line.match(/^### Rätsel (\d+): (.*?) \(/))) { riddle = { t: 'raetsel', no: +m[1], title: m[2], tipps: [] }; look = null; scene.events.push(riddle); continue; }
    if (line.startsWith('|')) {
      const c = line.split('|').slice(1, -1).map(x => x.trim());
      if (c.length === 3 && MOODS.includes(c[1])) {
        const say = { t: 'sagt', wer: c[0], mood: c[1], text: c[2] };
        look ? look.lines.push(say) : scene.events.push(say);
        riddle = null;
      } else if (riddle && c.length === 2 && !/^(-+|Stelle)$/.test(c[0])) (riddle.stellen ||= []).push(c);
      continue;
    }
    if ((m = line.match(/^→ \*\*Notiz:\*\* \*(.*)\*/))) { look = null; scene.events.push({ t: 'notiz', text: m[1] }); continue; }
    if ((m = line.match(/^Klickt man auf (.*):/))) { look = { t: 'blick', ziel: m[1], lines: [] }; scene.events.push(look); continue; }
    if (riddle && /^Tipps?:/.test(line)) { riddle.tipps = [...line.matchAll(/„([^“]+)“/g)].map(x => x[1]); continue; }
    if (riddle && (m = line.match(/^Frage: \*([^*]+)\*(?: \*\*Lösung: (.+)\*\*)?/))) { riddle.frage = m[1]; riddle.loesung = m[2]; continue; }
    if (riddle && (m = line.match(/^- \[(x| )\] (.*)/))) { (riddle.karten ||= []).push([m[1] === 'x', m[2]]); continue; }
    if (riddle && (m = line.match(/^- \((\d)\) (.*)/))) { (riddle.karten ||= []).push([+m[1], m[2]]); continue; }
    if (riddle && (m = line.match(/^\d+\. (.*)/))) { (riddle.hinweise ||= []).push(m[1]); continue; }
    if (line.startsWith('**Knopf') || RIDDLE_TEXT.test(line)) continue;
    look = null;
    scene.events.push({ t: 'regie', text: line.replaceAll('**', '') });
  }

  // ---- checks: a text change must not break the flow
  const all = scenes.flatMap(s => s.events);
  const fail = m => { console.error(`FEHLER ${k.name}: ${m}`); process.exitCode = 1; };
  if (scenes.length !== k.szenen) fail(`${scenes.length} Szenen statt ${k.szenen}`);
  for (const [no, r] of Object.entries(k.raetsel)) {
    const e = all.find(x => x.t === 'raetsel' && x.no === +no);
    if (!e) { fail(`Rätsel ${no} fehlt`); continue; }
    if (!r.frage && !e.frage && r.typ !== 'holz' && r.art !== 'logical') fail(`Rätsel ${no} hat keine Frage`);
    if (r.typ === 'wort' && !e.loesung) fail(`Rätsel ${no} hat keine Lösung`);
    if (r.typ === 'suche' && e.stellen?.length !== r.orte.length) fail(`Rätsel ${no}: Stellen und Flächen passen nicht zusammen`);
    if (r.typ === 'widerspruch' && e.karten?.filter(c => c[0]).length !== (r.karten || 2)) fail(`Rätsel ${no} braucht genau ${r.karten || 2} richtige Notizen`);
    if (r.typ === 'schrift' && !r.frage && e.loesung !== r.loesung) fail(`Rätsel ${no}: Lösung im Text passt nicht`);
  }
  if (!all.some(e => e.t === 'ende')) fail('Schlusstafel fehlt');
  scenes.forEach(s => s.events[0]?.t === 'bild' || fail(`Szene ${s.no} beginnt nicht mit einem Bild`));
  if (all.filter(e => e.t === 'blick').length !== k.blick.length) fail('„Klickt man auf …“ passt nicht zu den Flächen');

  const names = [...new Set(all.filter(e => e.t === 'bild').map(e => e.name))];
  const src = {};
  const load = f => { try { src[f] = 'data:image/webp;base64,' + readFileSync(at(`bilder/${f}.webp`)).toString('base64'); } catch { fail(`Bild ${f} fehlt`); } };
  for (const n of names) { load(n); for (const t of Object.keys(info.bilder[n] || {})) load(`${n}-${t}`); }
  if (Object.values(k.raetsel).some(r => r.tafel)) load('tafel');
  const data = JSON.stringify({ titel: k.titel, weiter: k.weiter, falsch: k.falsch, blick: k.blick, raetsel: k.raetsel, scenes, src, info: { poses: info.poses, bilder: Object.fromEntries(names.map(n => [n, info.bilder[n] || {}])) } }).replaceAll('<', '\\u003c');
  const mitBrett = Object.values(k.raetsel).some(r => r.typ === 'brett');
  const html = player.replace('/*BRETTER*/', () => mitBrett ? `<style>${boards.css}\n${brettStil}</style>\n<script>${boards.js}</script>` : '').replace('/*DATEN*/null', () => data);
  writeFileSync(at(`${k.name}.html`), html);
  console.log(`${k.name}.html: ${scenes.length} Szenen, ${all.flatMap(e => e.lines || [e]).filter(e => e.t === 'sagt').length} Dialogzeilen, ${(html.length / 1048576).toFixed(1)} MB`);
}
