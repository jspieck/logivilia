// Tutorial paths ("Lernen", audit B1). Each puzzle type has one path of
// lessons; each lesson plays one puzzle. The puzzles (with their solutions)
// live in backend/tutorials/<type>.json, in path order:
//
//   [{ "key": "nonogram-01", "name": "Erste Schritte", "difficulty": 1,
//      "data": { ...the type's data fields, as POST /puzzles takes them } }]
//
// The lesson texts, steps and highlights are frontend-only, in
// frontend/src/tutorials/<type>.js, and refer to a puzzle by its key.
//
// syncTutorials() writes the files into the Puzzles table (status 'tutorial',
// matched by tutorialKey): new keys are created, changed ones updated, so the
// JSON files are the only source. It runs on every start (app.js) and after
// the seed. A puzzle that fails its plugin's checkData or checkSolvable is
// skipped with an error in the log (tests call it with { strict: true }).
// Keys removed from a file are left in the table (saved games may point at
// them) but no longer listed.

const path = require('path');
const fs = require('fs');
const { Puzzle } = require('../models');
const { getPlugin, PUZZLE_TYPES, ready } = require('../puzzles');
const solvableCheck = require('./solvableCheck');
const { STATUS } = require('./puzzleStatus');
const { pickFields } = require('./puzzleView');
const { sameJson } = require('./sameJson');

let DIR = path.join(__dirname, '..', 'tutorials');
const KEY = /^[a-z]+-\d{2}$/;

/** The entries of backend/tutorials/<type>.json (read fresh each time). */
function tutorialEntries (type) {
  const file = path.join(DIR, `${type}.json`);
  if (!fs.existsSync(file)) {
    return [];
  }
  const entries = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(entries)) {
    throw new Error(`${file} must hold an array`);
  }
  return entries;
}

/** Problems of one entry as text, or null when it may be stored. */
async function entryProblem (type, entry, seen) {
  if (!entry || typeof entry.key !== 'string' || !KEY.test(entry.key) || !entry.key.startsWith(`${type}-`)) {
    return `key must look like "${type}-01"`;
  }
  if (seen.has(entry.key)) {
    return 'key is used twice';
  }
  if (typeof entry.name !== 'string' || !entry.name.trim()) {
    return 'name is missing';
  }
  if (!Number.isInteger(entry.difficulty) || entry.difficulty < 1 || entry.difficulty > 5) {
    return 'difficulty must be 1-5';
  }
  const plugin = getPlugin(type);
  const extra = Object.keys(entry.data || {}).filter(field => !plugin.dataFields.includes(field));
  if (extra.length) {
    return `unknown data fields: ${extra.join(', ')}`;
  }
  const problem = plugin.checkData(entry.data);
  if (problem) {
    return `checkData: ${JSON.stringify(problem)}`;
  }
  const unsolvable = plugin.checkSolvable && await solvableCheck.checkSolvable(type, entry.data);
  if (unsolvable) {
    return `checkSolvable: ${JSON.stringify(unsolvable)}`;
  }
  return null;
}

/**
 * Writes every tutorial file into the Puzzles table.
 * @returns {Promise<{ created: number, updated: number, skipped: string[] }>}
 */
async function syncTutorials ({ strict = false } = {}) {
  await ready;
  const report = { created: 0, updated: 0, skipped: [] };
  for (const type of PUZZLE_TYPES) {
    const seen = new Set();
    for (const entry of tutorialEntries(type)) {
      const problem = await entryProblem(type, entry, seen);
      if (problem) {
        const message = `Tutorial ${type} "${entry && entry.key}": ${problem}`;
        if (strict) throw new Error(message);
        console.error(message);
        report.skipped.push(entry && entry.key);
        continue;
      }
      seen.add(entry.key);
      const data = pickFields(entry.data, getPlugin(type).dataFields);
      const values = { type, name: entry.name, difficulty: entry.difficulty, data, status: STATUS.TUTORIAL, author: 'Logivilia' };
      const existing = await Puzzle.findOne({ where: { tutorialKey: entry.key } });
      if (!existing) {
        await Puzzle.create({ ...values, tutorialKey: entry.key });
        report.created++;
      } else if (existing.name !== values.name || existing.difficulty !== values.difficulty ||
                 !sameJson(existing.data, values.data) || existing.type !== type ||
                 existing.status !== STATUS.TUTORIAL) {
        await existing.update(values);
        report.updated++;
      }
    }
  }
  return report;
}

/**
 * The lessons of one path as the frontend needs them, in file order:
 * [{ key, id, name, difficulty }]. Only keys that are in the table.
 */
async function tutorialPath (type) {
  const keys = tutorialEntries(type).map(entry => entry && entry.key).filter(Boolean);
  if (!keys.length) {
    return [];
  }
  const rows = await Puzzle.findAll({
    attributes: ['id', 'name', 'difficulty', 'tutorialKey'],
    where: { tutorialKey: keys, status: STATUS.TUTORIAL, type }
  });
  const byKey = new Map(rows.map(row => [row.tutorialKey, row]));
  return keys.filter(key => byKey.has(key)).map(key => {
    const row = byKey.get(key);
    return { key, id: row.id, name: row.name, difficulty: row.difficulty };
  });
}

/** type → the lesson keys of its path, in order (from the files). */
function tutorialKeys () {
  return Object.fromEntries(PUZZLE_TYPES.map(type => [type,
    tutorialEntries(type).map(entry => entry && entry.key).filter(key => typeof key === 'string' && KEY.test(key))]));
}

/** Is `key` a lesson of some tutorial path? */
const isTutorialKey = key => typeof key === 'string' && Object.values(tutorialKeys()).some(keys => keys.includes(key));

/** Tests only: read the tutorial files from another folder. */
function setTutorialDir (dir) {
  DIR = dir;
}

module.exports = { syncTutorials, tutorialPath, tutorialEntries, tutorialKeys, isTutorialKey, setTutorialDir };
