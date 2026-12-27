// The review assistant's checks (audit B10), all computed locally: no
// external service is asked.
//
// - solverReport(type, data): is the solution unique, how the solver got
//   there (technique, steps, guesses) and a difficulty estimate 1-5. Slow
//   (up to a few seconds): the backend runs it in a worker thread.
// - similarity(type, a, b): 0-1, how alike two puzzles of one type are
//   (same picture, mirrored too, or the same clues).
// - logicalTextReport(data, name): for a Logikrätsel, the state of the
//   English translation and mechanical text problems (double spaces,
//   doubled words, missing full stops, brackets, repeated clues, ...).
//   Spelling itself is left to the Admin's browser spellchecker.

import nonogram, { normalizedSolution } from './nonogram.js';
import linelog from './linelog.js';
import { fullyFormalized } from './logical.js';
import { solveNonogram } from './nonogramSolver.js';
import { solveLinelog } from './linelogSolver.js';
import { solveLogical } from './logicalSolver.js';
import { solveBlocklog } from './blocklogSolver.js';
import { solveNonogram3d } from './nonogram3dSolver.js';
import { cluesFor } from './nonogram3d.js';
import { nonogramScore, linelogScore, blocklogScore, nonogram3dScore, logicalScore, puzzleScore, difficultyLevel } from './difficultyScore.js';
import { toNumberGrid } from './grid.js';
import { translationFits } from './logicalTranslation.js';
import { tilesOf } from './tiles.js';

const REPORT_MILLIS = 4000;

/**
 * @typedef {{ unique: boolean | null, status: string, technique?: string,
 *   steps?: number, guesses?: number, nodes?: number, millis: number,
 *   difficulty: number | null, formalized?: { covered: number, clues: number } }} SolverReport
 * status: 'unique' | 'ambiguous' | 'none' | 'too-complex' | 'no-rules' | 'partial-rules' | 'invalid'
 */

/** @returns {SolverReport} */
export function solverReport (type, data) {
  const started = Date.now();
  const done = report => ({ ...report, millis: Date.now() - started });

  // Mosaic: the save check per tile, and the difficulty of its hardest tile.
  if ((type === 'nonogram' || type === 'linelog') && tilesOf(data)) {
    const plugin = /** @type {any} */ (type === 'nonogram' ? nonogram : linelog);
    const problem = plugin.checkSolvable(data);
    if (!problem) {
      const score = puzzleScore(type, data, { maxMillis: REPORT_MILLIS });
      return done({ unique: true, status: 'unique', difficulty: score === null ? null : difficultyLevel(score) });
    }
    const status = problem.code === 'PUZZLE_TOO_COMPLEX' ? 'too-complex' : problem.code === 'PUZZLE_NOT_UNIQUE' ? 'ambiguous' : 'invalid';
    return done({ unique: status === 'too-complex' ? null : false, status, difficulty: null });
  }

  if (type === 'nonogram') {
    const solution = normalizedSolution(data);
    if (!solution) return done({ unique: null, status: 'invalid', difficulty: null });
    const { rowClues, columnClues } = nonogram.computeClues(data);
    const r = solveNonogram({ rowClues, columnClues }, { limit: 2, maxMillis: REPORT_MILLIS });
    if (!r.complete) return done({ unique: null, status: 'too-complex', technique: r.technique, steps: r.steps, difficulty: 5 });
    if (r.solutions.length !== 1) {
      return done({ unique: false, status: r.solutions.length ? 'ambiguous' : 'none', technique: r.technique, steps: r.steps, difficulty: null });
    }
    return done({ unique: true, status: 'unique', technique: r.technique, steps: r.steps, difficulty: difficultyLevel(nonogramScore(r)) });
  }

  if (type === 'linelog') {
    const solution = toNumberGrid(Array.isArray(data.solution) ? data.solution : []);
    const r = solveLinelog(linelog.computeClues(data), { target: solution, maxMillis: REPORT_MILLIS, countRoutes: true });
    const base = { nodes: r.nodes, guesses: r.guesses };
    if (r.status === 'too-complex') return done({ unique: null, status: r.status, ...base, difficulty: 5 });
    if (r.status !== 'unique') return done({ unique: false, status: r.status, ...base, difficulty: null });
    return done({ unique: true, status: 'unique', technique: r.guesses ? 'search' : 'logic', ...base, difficulty: difficultyLevel(linelogScore(r)) });
  }

  if (type === 'blocklog') {
    const r = solveBlocklog(/** @type {any} */ (data), { maxMillis: REPORT_MILLIS });
    if (r.status === 'too-complex') return done({ unique: null, status: r.status, difficulty: 5 });
    if (r.status !== 'unique') return done({ unique: false, status: r.status, difficulty: null });
    return done({ unique: true, status: 'unique', technique: r.logicalOnly ? 'logic' : 'search', difficulty: difficultyLevel(blocklogScore(r)) });
  }

  if (type === 'nonogram3d') {
    const size = { width: Number(data.width), height: Number(data.height), depth: Number(data.depth) };
    const r = solveNonogram3d({ ...size, clues: cluesFor(data) }, { maxMillis: REPORT_MILLIS });
    if (r.status === 'too-complex') return done({ unique: null, status: r.status, difficulty: 5 });
    if (r.status !== 'unique') return done({ unique: false, status: r.status, difficulty: null });
    return done({ unique: true, status: 'unique', technique: r.logicalOnly ? 'logic' : 'search', difficulty: difficultyLevel(nonogram3dScore(r)) });
  }

  if (type === 'logical') {
    const rules = Array.isArray(data.rules) ? data.rules : [];
    const clueCount = Array.isArray(data.clues) ? data.clues.length : 0;
    const covered = new Set(rules.map(rule => rule.clue)).size;
    const formalized = { covered, clues: clueCount };
    if (!rules.length) return done({ unique: null, status: 'no-rules', formalized, difficulty: null });
    if (!fullyFormalized(data)) return done({ unique: null, status: 'partial-rules', formalized, difficulty: null });
    const attributes = Array.isArray(data.attributes) ? data.attributes : [];
    const r = solveLogical({ attributes, hiddenAttributes: data.hiddenAttributes, rules }, { limit: 2, maxMillis: REPORT_MILLIS });
    const base = { technique: r.technique, steps: r.steps, nodes: r.nodes, formalized };
    if (!r.complete) return done({ unique: null, status: 'too-complex', ...base, difficulty: 5 });
    if (r.solutions.length !== 1) return done({ unique: false, status: r.solutions.length ? 'ambiguous' : 'none', ...base, difficulty: null });
    return done({ unique: true, status: 'unique', ...base, difficulty: difficultyLevel(logicalScore(r)) });
  }

  return done({ unique: null, status: 'invalid', difficulty: null });
}

// ---------------------------------------------------------------------------
// Near-duplicates
// ---------------------------------------------------------------------------

/** The picture of a grid puzzle (colour index per cell), or null. */
export function pictureOf (type, data) {
  if (type === 'nonogram') return normalizedSolution(data);
  if (type === 'linelog') {
    const grid = toNumberGrid(Array.isArray(data.solution) ? data.solution : []);
    return grid.length ? grid : null;
  }
  return null;
}

const flipH = g => g.map(row => [...row].reverse());
const flipV = g => [...g].reverse();

/** Share of equal cells, 0-1; 0 if the sizes differ. */
function gridMatch (a, b) {
  if (a.length !== b.length || !a.length || a[0].length !== b[0].length) return 0;
  let same = 0;
  let total = 0;
  for (let y = 0; y < a.length; y++) {
    for (let x = 0; x < a[y].length; x++) {
      total++;
      if (a[y][x] === b[y][x]) same++;
    }
  }
  return total ? same / total : 0;
}

/** Best match of two pictures, mirrored versions included: { score, mirrored }. */
export function pictureSimilarity (a, b) {
  let best = { score: gridMatch(a, b), mirrored: false };
  for (const variant of [flipH(b), flipV(b), flipV(flipH(b))]) {
    const score = gridMatch(a, variant);
    if (score > best.score) best = { score, mirrored: true };
  }
  return best;
}

/** A clue or value as compared: lower-case, punctuation and extra spaces gone. */
export const normalizeText = text => String(text ?? '').toLowerCase().normalize('NFC')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function jaccard (a, b) {
  if (!a.size && !b.size) return 0;
  let shared = 0;
  for (const x of a) if (b.has(x)) shared++;
  return shared / (a.size + b.size - shared);
}

/** How alike two logicals are: { score, clues, values } (each 0-1). */
export function logicalSimilarity (a, b) {
  const cluesOf = d => new Set((Array.isArray(d.clues) ? d.clues : []).map(normalizeText).filter(Boolean));
  const valuesOf = d => new Set((Array.isArray(d.attributes) ? d.attributes : [])
    .flatMap(attr => (Array.isArray(attr.values) ? attr.values : [])).map(normalizeText).filter(Boolean));
  const clues = jaccard(cluesOf(a), cluesOf(b));
  const values = jaccard(valuesOf(a), valuesOf(b));
  return { score: 0.7 * clues + 0.3 * values, clues, values };
}

// ---------------------------------------------------------------------------
// Logikrätsel texts
// ---------------------------------------------------------------------------

const TRANSLATED_TEXT_FIELDS = ['name', 'description', 'question'];

/**
 * The texts of a logical as a flat list:
 * [{ field: 'name'|'description'|'question'|'clue'|'attribute'|'value', index?, valueIndex?, text }]
 * @param {any} data
 * @param {string} name
 * @param {any} [tr] a translation of data, or null for the German texts
 */
export function logicalTexts (data, name, tr = null) {
  const src = tr || data;
  const list = [];
  const push = (field, text, extra = {}) => {
    if (typeof text === 'string' && text.trim()) list.push({ field, text, ...extra });
  };
  push('name', tr ? tr.name : name);
  push('description', src.description);
  push('question', src.question);
  (Array.isArray(src.clues) ? src.clues : []).forEach((clue, index) => push('clue', clue, { index }));
  (Array.isArray(src.attributes) ? src.attributes : []).forEach((attr, index) => {
    if (!attr) return;
    push('attribute', attr.name, { index });
    (Array.isArray(attr.values) ? attr.values : []).forEach((value, valueIndex) =>
      push('value', typeof value === 'string' ? value : String(value ?? ''), { index, valueIndex }));
  });
  return list;
}

const SENTENCE_FIELDS = ['description', 'question', 'clue'];

/** Mechanical problems in one text: [{ kind, detail? }]. */
export function textIssues (field, text) {
  const issues = [];
  if (text !== text.trim()) issues.push({ kind: 'outerSpace' });
  if (/ {2,}/.test(text.trim())) issues.push({ kind: 'doubleSpace' });
  if (/\s[,.;:!?](?!\d)/.test(text)) issues.push({ kind: 'spaceBeforePunctuation' });
  const doubled = text.match(/(?:^|[^\p{L}])(\p{L}{2,})\s+\1(?![\p{L}])/iu);
  if (doubled) issues.push({ kind: 'doubledWord', detail: doubled[1] });
  if (/[.,;:!?][\p{L}]/u.test(text.replace(/\b\p{L}\.\p{L}\./gu, '').replace(/\d[.,]\d/g, ''))) {
    issues.push({ kind: 'missingSpaceAfterPunctuation' });
  }
  const pairs = [['(', ')'], ['[', ']']];
  for (const [open, close] of pairs) {
    if (text.split(open).length !== text.split(close).length) issues.push({ kind: 'unbalanced', detail: `${open}${close}` });
  }
  const quotes = (text.match(/"/g) || []).length;
  const deOpen = (text.match(/„/g) || []).length;
  const deClose = (text.match(/[“”]/g) || []).length;
  if (quotes % 2 || (deOpen && deOpen !== deClose)) issues.push({ kind: 'unbalanced', detail: '„“' });
  if (SENTENCE_FIELDS.includes(field)) {
    const t = text.trim();
    if (!/[.!?:…)"“”»]$/.test(t)) issues.push({ kind: 'noFinalPunctuation' });
    if (field === 'clue' && /^\p{Ll}/u.test(t)) issues.push({ kind: 'lowercaseStart' });
  }
  return issues;
}

/**
 * @returns {{ issues: { lang: string, field: string, index?: number, valueIndex?: number, text: string, kind: string, detail?: string }[],
 *   translations: { [locale: string]: { state: 'complete' | 'incomplete' | 'stale' | 'missing', missing: string[], untranslated: number } },
 *   texts: { lang: string, field: string, index?: number, valueIndex?: number, text: string }[] }}
 */
export function logicalTextReport (data, name) {
  const issues = [];
  const texts = [];
  const check = (lang, list) => {
    for (const entry of list) {
      texts.push({ lang, ...entry });
      for (const issue of textIssues(entry.field, entry.text)) issues.push({ lang, ...entry, ...issue });
    }
    // The same clue twice.
    const seen = new Map();
    for (const entry of list.filter(e => e.field === 'clue')) {
      const key = normalizeText(entry.text);
      if (seen.has(key)) issues.push({ lang, ...entry, kind: 'repeatedClue', detail: String(seen.get(key) + 1) });
      else seen.set(key, entry.index);
    }
    // The same value twice in one category.
    for (const attr of list.filter(e => e.field === 'attribute')) {
      const values = list.filter(e => e.field === 'value' && e.index === attr.index).map(e => normalizeText(e.text));
      if (new Set(values).size !== values.length) issues.push({ lang, ...attr, kind: 'repeatedValue' });
    }
  };
  check('de', logicalTexts(data, name));

  /** @type {{ [locale: string]: { state: 'complete' | 'incomplete' | 'stale' | 'missing', missing: string[], untranslated: number } }} */
  const translations = {};
  const all = data.translations && typeof data.translations === 'object' ? data.translations : {};
  for (const locale of new Set(['en', ...Object.keys(all)])) {
    const tr = all[locale];
    if (!tr) {
      translations[locale] = { state: 'missing', missing: [], untranslated: 0 };
      continue;
    }
    if (!translationFits(data, tr)) {
      translations[locale] = { state: 'stale', missing: [], untranslated: 0 };
      continue;
    }
    const missing = TRANSLATED_TEXT_FIELDS.filter(f => (f === 'name' ? name : data[f]) && !(typeof tr[f] === 'string' && tr[f].trim()));
    if (Array.isArray(data.clues) && data.clues.length && !(Array.isArray(tr.clues) && tr.clues.every(c => typeof c === 'string' && c.trim()))) {
      missing.push('clues');
    }
    if (Array.isArray(data.attributes) && data.attributes.length && !Array.isArray(tr.attributes)) missing.push('attributes');
    // Clues left identical to the German text (forgotten).
    const untranslated = (Array.isArray(tr.clues) ? tr.clues : [])
      .filter((c, i) => typeof c === 'string' && c.trim() && normalizeText(c) === normalizeText(data.clues[i])).length;
    translations[locale] = { state: missing.length ? 'incomplete' : 'complete', missing, untranslated };
    check(locale, logicalTexts(data, name, tr));
  }
  return { issues, translations, texts };
}
