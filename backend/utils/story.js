// Story mode ("Fälle", audit B1b): self-contained cases, each a folder
// backend/story/<caseId>/ with
//   case.json     scenes, hotspots, characters, rewards
//   script.json   dialogs (steps: lines or { do: ... }), Ignaz's help, letters
//   puzzles.json  the riddles: board types (nonogram, linelog, logical) with
//                 the type's data, and Kopfnüsse (type 'nut', utils/storyNuts.js)
//   clues.json    the cards of the Fallakte
// docs/story-mode/fall-01/drehbuch.md is the script of case 1; check.mjs in
// the case folder checks the files against it.
//
// Board riddles are synced into the Puzzles table (status 'story', key
// 'story:<caseId>:<riddleId>' in Puzzles.tutorialKey) on every start, so the
// normal boards can load them and use the check/hint endpoints. Story puzzles
// are never listed and solving them records no PuzzleSolve; the story
// progress (StoryProgresses) records them instead.
//
// What the browser gets (publicCase): no Kopfnuss answers, no board
// solutions (boards come as puzzle ids). Answers are checked here.
//
// XP: +perPuzzleXp (5) per solved riddle, +caseXp (100) when the case is
// solved, +xp (20) per star; see storyXp().

const fs = require('fs');
const path = require('path');
const { Op } = require('sequelize');
const { Puzzle } = require('../models');
const { getPlugin, ready } = require('../puzzles');
const { STATUS } = require('./puzzleStatus');
const { pickFields } = require('./puzzleView');
const { publicNut } = require('./storyNuts');
const { sameJson } = require('./sameJson');

let DIR = path.join(__dirname, '..', 'story');
const CASE_ID = /^s\d+-\d{2}-[a-z0-9-]+$/;
const BOARD_TYPES = ['nonogram', 'linelog', 'logical'];

const isCaseId = id => typeof id === 'string' && CASE_ID.test(id);
const storyKey = (caseId, riddleId) => `story:${caseId}:${riddleId}`;

const cache = new Map();

/** The four files of a case (read once per change of case.json's mtime), or null. */
function loadCase (caseId) {
  if (!isCaseId(caseId)) return null;
  const folder = path.join(DIR, caseId);
  const file = path.join(folder, 'case.json');
  if (!fs.existsSync(file)) return null;
  const mtimes = ['case', 'script', 'puzzles', 'clues'].map(name => {
    try {
      return fs.statSync(path.join(folder, `${name}.json`)).mtimeMs;
    } catch {
      return 0;
    }
  }).join();
  const cached = cache.get(caseId);
  if (cached && cached.mtimes === mtimes) return cached.value;
  const read = name => JSON.parse(fs.readFileSync(path.join(folder, `${name}.json`), 'utf8'));
  const value = { meta: read('case'), script: read('script'), puzzles: read('puzzles'), clues: read('clues') };
  if (value.meta.id !== caseId) throw new Error(`${file}: id must be "${caseId}"`);
  cache.set(caseId, { mtimes, value });
  return value;
}

/** Ids of every case folder, in season/number order. */
function caseIds () {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR)
    .filter(name => isCaseId(name) && fs.existsSync(path.join(DIR, name, 'case.json')))
    .sort();
}

/** Is the case released (no releaseDate, or one that has passed)? */
const isReleased = (meta, now = new Date()) => !meta.releaseDate || new Date(meta.releaseDate) <= now;

/** The cases for the overview, released ones only. */
function listCases () {
  return caseIds().map(loadCase).filter(c => c && isReleased(c.meta)).map(({ meta, puzzles }) => ({
    id: meta.id,
    season: meta.season,
    number: meta.number,
    title: meta.title,
    district: meta.district,
    teaser: meta.teaser,
    difficulty: meta.difficulty,
    minutes: meta.minutes,
    riddles: puzzles.length,
    required: puzzles.filter(p => p.required).length,
    image: meta.image || null
  }));
}

/** A released case by id, or null. */
function findCase (caseId) {
  const found = loadCase(caseId);
  return found && isReleased(found.meta) ? found : null;
}

const riddleOf = (story, riddleId) => story.puzzles.find(p => p.id === riddleId) || null;

/**
 * Writes the board riddles of every case into the Puzzles table (status
 * 'story'). Created when new, updated when the data changed.
 */
async function syncStory ({ strict = false } = {}) {
  await ready;
  const report = { created: 0, updated: 0, skipped: [] };
  for (const caseId of caseIds()) {
    const story = loadCase(caseId);
    for (const riddle of story.puzzles.filter(p => BOARD_TYPES.includes(p.type))) {
      const key = storyKey(caseId, riddle.id);
      const plugin = getPlugin(riddle.type);
      const problem = typeof riddle.data !== 'object' ? 'data missing' : plugin.checkData(riddle.data);
      if (problem) {
        const message = `Story ${key}: ${JSON.stringify(problem)}`;
        if (strict) throw new Error(message);
        console.error(message);
        report.skipped.push(key);
        continue;
      }
      const data = pickFields(riddle.data, plugin.dataFields);
      const values = { type: riddle.type, name: riddle.title, difficulty: riddle.difficulty, data, status: STATUS.STORY, author: 'Logivilia' };
      const existing = await Puzzle.findOne({ where: { tutorialKey: key } });
      if (!existing) {
        await Puzzle.create({ ...values, tutorialKey: key });
        report.created++;
      } else if (existing.name !== values.name || existing.difficulty !== values.difficulty || existing.type !== values.type ||
                 existing.status !== STATUS.STORY || !sameJson(existing.data, values.data)) {
        await existing.update(values);
        report.updated++;
      }
    }
  }
  return report;
}

/** { [riddleId]: puzzle id } of a case's board riddles. */
async function boardIds (caseId) {
  const rows = await Puzzle.findAll({
    attributes: ['id', 'tutorialKey'],
    where: { status: STATUS.STORY, tutorialKey: { [Op.like]: `story:${caseId}:%` } },
    raw: true
  });
  return Object.fromEntries(rows.map(r => [r.tutorialKey.split(':')[2], r.id]));
}

/** A riddle as the browser gets it. */
function publicRiddle (riddle, ids) {
  const { data, ...rest } = riddle;
  if (riddle.type === 'nut') return { ...rest, data: publicNut(riddle) };
  return { ...rest, puzzleId: ids[riddle.id] ?? null };
}

/** The whole case for the player: everything but answers and solutions. */
async function publicCase (story) {
  const ids = await boardIds(story.meta.id);
  return {
    case: story.meta,
    script: story.script,
    clues: story.clues,
    puzzles: story.puzzles.map(r => publicRiddle(r, ids))
  };
}

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------

/**
 * The state of a case as the browser keeps it. Everything is checked
 * against the case files; unknown ids are dropped.
 *   solved   riddle ids (only the solve endpoint adds them for accounts)
 *   cards    card ids in the order they were found
 *   stamps   cards stamped "widerlegt"
 *   found    hidden hotspots found ("<scene>/<hotspot>")
 *   lupen    magnifiers in hand (spent on hints)
 *   kiki     Kiki found
 *   scene    the scene the player is in
 *   seen     dialogs played once (arrivals, events): "<scene>" / "<scene>#<i>"
 *   hints    { [riddleId]: number of hints read }
 *   finalAssisted  the final logical was solved with the board's help
 */
function emptyState (story) {
  return {
    solved: [],
    cards: [],
    stamps: [],
    found: [],
    lupen: story.meta.lupenStart || 0,
    kiki: false,
    scene: story.meta.start,
    seen: [],
    hints: {},
    finalAssisted: false
  };
}

const MAX_LUPEN = 20;

function hiddenSpots (story) {
  return story.meta.scenes.flatMap(s => s.hotspots.filter(h => h.hidden).map(h => ({ key: `${s.id}/${h.id}`, kind: h.kind })));
}

function cleanState (story, raw) {
  const base = emptyState(story);
  if (!raw || typeof raw !== 'object') return base;
  const riddleIds = new Set(story.puzzles.map(p => p.id));
  const cardIds = new Set(story.clues.map(c => c.id));
  const stampable = new Set(story.clues.filter(c => c.rebuttal).map(c => c.id));
  const spots = new Set(hiddenSpots(story).map(s => s.key));
  const sceneIds = new Set(story.meta.scenes.map(s => s.id));
  const ids = (list, allowed, max = 100) => Array.isArray(list)
    ? [...new Set(list.filter(id => typeof id === 'string' && allowed(id)))].slice(0, max)
    : [];
  const hints = {};
  if (raw.hints && typeof raw.hints === 'object') {
    for (const [id, n] of Object.entries(raw.hints)) {
      if (riddleIds.has(id) && Number.isInteger(n) && n > 0) hints[id] = Math.min(n, 10);
    }
  }
  const lupen = Number(raw.lupen);
  return {
    solved: ids(raw.solved, id => riddleIds.has(id)),
    cards: ids(raw.cards, id => cardIds.has(id)),
    stamps: ids(raw.stamps, id => stampable.has(id)),
    found: ids(raw.found, id => spots.has(id)),
    lupen: Number.isInteger(lupen) ? Math.max(0, Math.min(lupen, MAX_LUPEN)) : base.lupen,
    kiki: raw.kiki === true,
    scene: typeof raw.scene === 'string' && sceneIds.has(raw.scene) ? raw.scene : base.scene,
    seen: ids(raw.seen, id => /^[a-z0-9-]+(#\d+)?$/.test(id), 200),
    hints,
    finalAssisted: raw.finalAssisted === true
  };
}

/** Does the state meet a `requires` ({ solved, cards })? */
function meets (requires, state) {
  if (!requires) return true;
  return (requires.solved || []).every(id => state.solved.includes(id)) &&
    (requires.cards || []).every(id => state.cards.includes(id));
}

/**
 * May the riddle be solved now (for recording)? Its own `requires` on solved
 * riddles must hold, and the final one needs every other required riddle.
 * Cards are the browser's word, so only `solved` is checked here.
 */
function canRecord (story, riddle, state) {
  if (!meets({ solved: riddle.requires && riddle.requires.solved }, state)) return false;
  if (riddle.final) {
    return story.puzzles.filter(p => p.required && !p.final).every(p => state.solved.includes(p.id));
  }
  // A riddle's scene must be reachable: the exits to it need their riddles.
  const scene = story.meta.scenes.find(s => s.id === riddle.scene);
  if (!scene || scene.id === story.meta.start) return true;
  const exits = story.meta.scenes.flatMap(s => s.hotspots.filter(h => h.kind === 'exit' && h.to === scene.id));
  return exits.some(h => meets({ solved: h.requires && h.requires.solved }, state));
}

/** Stars of a solved case: { ohneTipp, lupen, kiki } → booleans. */
function starsOf (story, state) {
  const lupenSpots = hiddenSpots(story).filter(s => s.kind === 'lupe').map(s => s.key);
  const final = story.puzzles.find(p => p.final);
  return {
    ohneTipp: !state.finalAssisted && !(final && state.hints[final.id]),
    lupen: lupenSpots.every(k => state.found.includes(k)),
    kiki: state.kiki
  };
}

const starCount = stars => Object.values(stars).filter(Boolean).length;

/** XP of one progress row ({ state, solvedAt, stars }) for its case. */
function xpOf (story, row) {
  const r = story.meta.rewards;
  const starXp = r.stars.reduce((sum, s) => sum + (row.stars && row.stars[s.id] ? s.xp : 0), 0);
  const solvedRiddles = row.state.solved.length;
  return solvedRiddles * r.perPuzzleXp + (row.solvedAt ? r.caseXp + starXp : 0);
}

/** Tests only: read the cases from another folder. */
function setStoryDir (dir) {
  DIR = dir;
  cache.clear();
}

module.exports = {
  BOARD_TYPES,
  isCaseId,
  storyKey,
  loadCase,
  findCase,
  caseIds,
  listCases,
  riddleOf,
  syncStory,
  publicCase,
  emptyState,
  cleanState,
  meets,
  canRecord,
  starsOf,
  starCount,
  xpOf,
  setStoryDir
};
