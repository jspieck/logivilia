// Checks Fall 1 for consistency: the JSON files against each other and against
// drehbuch.md, and the final logical with the site's own solver.
//
//   node backend/story/s1-01-zug/check.mjs
//
// Also checks the nonogram and linelog grids with the site's solvers (one
// picture each) and that the sliding shelf's stored solution works.

import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const mdPath = join(root, 'docs', 'story-mode', 'fall-01', 'drehbuch.md');
const read = name => JSON.parse(readFileSync(join(here, name), 'utf8'));
const caseData = read('case.json');
const script = read('script.json');
const puzzles = read('puzzles.json');
const clues = read('clues.json');
const md = readFileSync(mdPath, 'utf8');

const { solveLogical, brokenRules } = await import(pathToFileURL(join(root, 'shared/puzzles/logicalSolver.js')).href);
const { default: logicalPlugin } = await import(pathToFileURL(join(root, 'shared/puzzles/logical.js')).href);

const problems = [];
const fail = msg => problems.push(msg);

// --- dialog lines: JSON <-> Drehbuch tables -------------------------------
const nameOf = id => caseData.characters[id]?.name;
const key = (who, mood, text) => `${who}|${mood}|${text}`;
const mdLines = new Set();
for (const row of md.split('\n')) {
  const cells = row.split('|').slice(1, -1).map(c => c.trim());
  if (cells.length < 3) continue;
  const [who, mood, text] = cells.slice(-3);
  if (!script.moods.includes(mood)) continue;
  mdLines.add(key(who, mood, text));
}
const jsonLines = new Set();
for (const [id, steps] of Object.entries(script.dialogs)) {
  for (const step of steps) {
    if (step.do) continue;
    if (!nameOf(step.who)) fail(`${id}: unknown speaker ${step.who}`);
    if (!script.moods.includes(step.mood)) fail(`${id}: unknown mood ${step.mood}`);
    const sentences = step.text.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„])/).length;
    if (sentences > 3) fail(`${id}: more than three sentences: ${step.text}`);
    const k = key(nameOf(step.who), step.mood, step.text);
    jsonLines.add(k);
    if (!mdLines.has(k)) fail(`${id}: line not in drehbuch.md: ${k}`);
  }
}
for (const k of mdLines) if (!jsonLines.has(k)) fail(`drehbuch.md line missing in script.json: ${k}`);

// --- references -----------------------------------------------------------
const cardIds = new Set(clues.map(c => c.id));
const puzzleIds = new Set(puzzles.map(p => p.id));
const sceneIds = new Set(caseData.scenes.map(s => s.id));
const dialogIds = new Set([...Object.keys(script.dialogs), 'help']);
const needDialog = (id, where) => { if (id && !dialogIds.has(id)) fail(`${where}: unknown dialog ${id}`); };
for (const [id, steps] of Object.entries(script.dialogs)) {
  for (const s of steps) {
    if ((s.do === 'card' || s.do === 'stamp') && !cardIds.has(s.card)) fail(`${id}: unknown card ${s.card}`);
    if (s.do === 'scene' && !sceneIds.has(s.scene)) fail(`${id}: unknown scene ${s.scene}`);
    if (s.do === 'letter' && !script.letters[s.letter]) fail(`${id}: unknown letter ${s.letter}`);
  }
}
for (const scene of caseData.scenes) {
  needDialog(scene.arrive, scene.id);
  for (const h of scene.hotspots) {
    if (h.puzzle && !puzzleIds.has(h.puzzle)) fail(`${scene.id}/${h.id}: unknown puzzle ${h.puzzle}`);
    if (h.to && !sceneIds.has(h.to)) fail(`${scene.id}/${h.id}: unknown scene ${h.to}`);
    needDialog(h.dialog, `${scene.id}/${h.id}`);
    needDialog(h.blockedDialog, `${scene.id}/${h.id}`);
  }
}
for (const p of puzzles) {
  needDialog(p.before, p.id); needDialog(p.after, p.id); needDialog(p.blockedDialog, p.id);
  const r = p.reward || {};
  if (r.card && !cardIds.has(r.card)) fail(`${p.id}: unknown reward card ${r.card}`);
  const given = p.after ? script.dialogs[p.after].filter(s => s.do === 'card').map(s => s.card) : [];
  if (r.card && !given.includes(r.card)) fail(`${p.id}: card ${r.card} not handed out in ${p.after}`);
  if (!md.includes(`| ${p.no} | `) || !md.includes(p.title)) fail(`${p.id}: not in the riddle table of drehbuch.md`);
}
for (const c of clues) {
  if (!md.includes(c.text)) fail(`card ${c.id}: text not in drehbuch.md`);
  if (c.rebuttal && !md.includes(c.rebuttal.text)) fail(`card ${c.id}: rebuttal not in drehbuch.md`);
  const handed = Object.values(script.dialogs).flat().some(s => s.do === 'card' && s.card === c.id);
  if (!handed) fail(`card ${c.id}: never handed out`);
}
const counts = { all: puzzles.length, required: puzzles.filter(p => p.required).length };

// --- final logical --------------------------------------------------------
const final = puzzles.find(p => p.final);
const data = final.data;
const problem = logicalPlugin.checkData(data);
if (problem) fail(`logical: checkData: ${JSON.stringify(problem)}`);
const broken = brokenRules(data);
if (!broken || broken.length) fail(`logical: rules contradict the solution: ${JSON.stringify(broken)}`);
const solved = solveLogical(data, { limit: 3 });
if (solved.solutions.length !== 1) fail(`logical: ${solved.solutions.length} solutions`);
final.clueCards.forEach((cardId, i) => {
  const card = clues.find(c => c.id === cardId);
  if (!card || card.kind !== 'hinweis') fail(`logical clue ${i}: card ${cardId} is not a Hinweis`);
  else if (card.logicalClue !== i) fail(`logical clue ${i}: card ${cardId} says logicalClue ${card.logicalClue}`);
  else if (!card.text.endsWith(data.clues[i]) && !card.text.includes(data.clues[i].replace(/\.$/, ''))) {
    // Witness cards word it as speech; the clue must at least name the same people.
    const names = data.clues[i].match(/Bruno|Henni|Fenja|Paul/g) || [];
    if (!names.every(n => card.text.includes(n))) fail(`logical clue ${i}: card ${cardId} text does not match "${data.clues[i]}"`);
  }
});
const hinweise = clues.filter(c => c.kind === 'hinweis').map(c => c.id).sort();
if (JSON.stringify(hinweise) !== JSON.stringify([...final.clueCards].sort())) fail('logical: Hinweis cards and clueCards differ');
// --- grids ------------------------------------------------------------------
const { default: nonogramPlugin } = await import(pathToFileURL(join(root, 'shared/puzzles/nonogram.js')).href);
const { default: linelogPlugin } = await import(pathToFileURL(join(root, 'shared/puzzles/linelog.js')).href);
const grids = [];
for (const p of puzzles) {
  if (p.type === 'nonogram') {
    if (nonogramPlugin.checkData(p.data)) fail(`${p.id}: nonogram checkData`);
    const r = nonogramPlugin.solve(nonogramPlugin.computeClues(p.data));
    if (r.solutions.length !== 1) fail(`${p.id}: nonogram has ${r.solutions.length} solutions`);
    grids.push(`${p.id} ${p.data.width}×${p.data.height} ${r.technique}`);
  } else if (p.type === 'linelog') {
    if (linelogPlugin.checkData(p.data)) fail(`${p.id}: linelog checkData`);
    const problem = linelogPlugin.checkSolvable(p.data);
    if (problem) fail(`${p.id}: linelog ${JSON.stringify(problem)}`);
    grids.push(`${p.id} ${p.data.width}×${p.data.height} linelog`);
  }
}
const { checkNut } = await import(pathToFileURL(join(root, 'backend/utils/storyNuts.js')).href);
const slide = puzzles.find(p => p.engine === 'slide');
if (!checkNut(slide, { moves: slide.data.solution }).solved) fail(`${slide.id}: stored slide solution does not work`);
for (const p of puzzles.filter(q => q.engine === 'arrange')) {
  const answer = Object.fromEntries(p.data.pieces.map(pc => [pc.id, { at: pc.home, rot: 0 }]));
  if (!checkNut(p, answer).solved) fail(`${p.id}: home placement is not accepted`);
}

const necessary = data.rules.map((_, i) => {
  const rules = data.rules.filter((r, j) => j !== i);
  return solveLogical({ ...data, rules }, { limit: 3 }).solutions.length > 1;
});

console.log(`Rätsel: ${counts.all} (${counts.required} Pflicht), Karten: ${clues.length}, Dialoge: ${Object.keys(script.dialogs).length}, Zeilen: ${jsonLines.size}`);
console.log(`Gitter: ${grids.join(', ')}`);
console.log(`Logical: ${solved.solutions.length} Lösung, Technik ${solved.technique}, jeder Hinweis nötig: ${necessary.every(Boolean)}`);
if (problems.length) {
  console.log(`\n${problems.length} Problem(e):`);
  for (const p of problems) console.log(' - ' + p);
  process.exit(1);
}
console.log('Alles stimmt überein.');
