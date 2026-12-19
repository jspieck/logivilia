// Rätselhefte (puzzle booklets, audit B6): printable sets of 8-12 published
// puzzles with their solutions on the last pages.
//
// The sets are defined in backend/booklets/booklets.json, in display order.
// A set does not list puzzle IDs (they differ between databases); each of
// its sections describes the puzzles it wants:
//
//   { "type": "nonogram", "count": 4,
//     "difficulty": [min, max],
//     "minSize": 10,            grid types: the longer side is at least this
//     "maxSize": [w, h],        grid types: width <= w and height <= h
//     "colors": [min, max],     grid types: number of fill colours
//     "maxCategories": 4,       logic puzzles: at most this many categories
//     "maxValues": 5 }          logic puzzles: at most this many values each
//
// Puzzles are taken in ID order (oldest first), and no puzzle appears in two
// sets, so a set keeps its puzzles while new ones are published. A set that
// finds fewer than MIN_PUZZLES puzzles is not offered. The selection is kept
// for a few minutes.

const path = require('path');
const fs = require('fs');
const { Op } = require('sequelize');
const { Puzzle } = require('../models');
const { STATUS } = require('./puzzleStatus');
const { puzzleData, publicPuzzle, listPuzzle } = require('./puzzleView');
const { isPuzzleType } = require('../puzzles');

const FILE = path.join(__dirname, '..', 'booklets', 'booklets.json');
const SLUG = /^[a-z0-9-]{1,60}$/;
const MIN_PUZZLES = 4;
const MAX_PUZZLES = 12;
const CACHE_MS = 5 * 60 * 1000;

let cache = null;

const range = (value, fallback) => (Array.isArray(value) && value.length === 2 ? value.map(Number) : fallback);

/** The set definitions, checked. Throws on a broken file. */
function definitions () {
  const list = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  if (!Array.isArray(list)) throw new Error(`${FILE} must hold an array`);
  const seen = new Set();
  for (const def of list) {
    if (!def || !SLUG.test(def.slug) || seen.has(def.slug)) throw new Error(`booklets.json: bad or repeated slug "${def && def.slug}"`);
    seen.add(def.slug);
    if (!def.title || typeof def.title.de !== 'string') throw new Error(`booklets.json: ${def.slug} needs title.de`);
    if (!Array.isArray(def.sections) || !def.sections.length) throw new Error(`booklets.json: ${def.slug} needs sections`);
    for (const section of def.sections) {
      if (!isPuzzleType(section.type) || !Number.isInteger(section.count) || section.count < 1) {
        throw new Error(`booklets.json: ${def.slug} has a section without a valid type and count`);
      }
    }
  }
  return list;
}

/** Does the puzzle (list columns, plus `attributes` for logic puzzles) fit the section? */
function fits (section, p) {
  if (p.type !== section.type) return false;
  const [minD, maxD] = range(section.difficulty, [1, 5]);
  if (!(p.difficulty >= minD && p.difficulty <= maxD)) return false;
  if (p.type === 'logical') {
    const attrs = p.attributes || [];
    const values = attrs[0] && Array.isArray(attrs[0].values) ? attrs[0].values.length : 0;
    if (attrs.length < 2 || !values) return false;
    if (section.maxCategories && attrs.length > section.maxCategories) return false;
    if (section.maxValues && values > section.maxValues) return false;
    return true;
  }
  // Mosaics: the print view draws one grid, not tiles.
  if (p.tiled) return false;
  const w = Number(p.width);
  const h = Number(p.height);
  if (!w || !h) return false;
  const [maxW, maxH] = range(section.maxSize, [30, 30]);
  if (w > maxW || h > maxH) return false;
  if (section.minSize && Math.max(w, h) < section.minSize) return false;
  const [minC, maxC] = range(section.colors, [1, 9]);
  const colors = Number(p.numColor) || 1;
  return colors >= minC && colors <= maxC;
}

/** Published puzzles, oldest first: list columns, and the categories of logic puzzles. */
async function candidates () {
  const rows = await Puzzle.findAll({
    where: { status: STATUS.PUBLISHED },
    attributes: ['id', 'type', 'name', 'names', 'difficulty', 'width', 'height', 'numColor', 'tiled', 'author', 'date'],
    order: [['id', 'ASC']]
  });
  const logicalIds = rows.filter(r => r.type === 'logical').map(r => r.id);
  const attributes = new Map();
  if (logicalIds.length) {
    const logicals = await Puzzle.findAll({ where: { id: { [Op.in]: logicalIds } }, attributes: ['id', 'data'] });
    for (const row of logicals) attributes.set(row.id, puzzleData(row).attributes || []);
  }
  return rows.map(row => ({ ...row.get({ plain: true }), attributes: attributes.get(row.id) }));
}

/** Every offered set with the IDs of its puzzles, in order. */
async function selection () {
  if (cache && cache.until > Date.now()) return cache.value;
  const value = (async () => {
    const pool = await candidates();
    const used = new Set();
    const sets = [];
    for (const def of definitions()) {
      const picked = [];
      for (const section of def.sections) {
        let taken = 0;
        for (const p of pool) {
          if (taken >= section.count || picked.length >= MAX_PUZZLES) break;
          if (used.has(p.id) || !fits(section, p)) continue;
          used.add(p.id);
          picked.push(p);
          taken++;
        }
      }
      if (picked.length >= MIN_PUZZLES) sets.push({ def, puzzles: picked });
    }
    return sets;
  })();
  cache = { value, until: Date.now() + CACHE_MS };
  value.catch(() => { cache = null; });
  return value;
}

function clearBookletCache () {
  cache = null;
}

/** What every view of a set shows: number, texts, counts. */
function summary ({ def, puzzles }, index) {
  const types = {};
  for (const p of puzzles) types[p.type] = (types[p.type] || 0) + 1;
  return {
    slug: def.slug,
    number: index + 1,
    title: def.title,
    description: def.description || null,
    accent: typeof def.accent === 'string' && /^#[0-9a-f]{6}$/i.test(def.accent) ? def.accent : '#7957d5',
    puzzleCount: puzzles.length,
    types,
    difficulty: [Math.min(...puzzles.map(p => p.difficulty || 1)), Math.max(...puzzles.map(p => p.difficulty || 1))],
    // Multi-colour clues only read well in colour.
    colorPrint: puzzles.some(p => p.type !== 'logical' && Number(p.numColor) > 1)
  };
}

/** The list of sets, each with its puzzles as the overview tables show them. */
async function bookletList () {
  const sets = await selection();
  return sets.map((set, i) => ({ ...summary(set, i), puzzles: set.puzzles.map(p => listPuzzle(p)) }));
}

/** The solution in the form the print view draws it. */
function solutionOf (type, data) {
  if (type === 'logical') return Array.isArray(data.solution) ? data.solution.map(row => row.map(String)) : null;
  const grid = Array.isArray(data.solution) ? data.solution : [];
  const height = Number(data.height) || grid.length;
  const width = Number(data.width) || (grid[0] ? grid[0].length : 0);
  const palette = Array.isArray(data.colors) ? data.colors.length : Infinity;
  return grid.slice(0, height).map(row => (Array.isArray(row) ? row.slice(0, width) : []).map(cell => {
    const n = Number(cell);
    return Number.isInteger(n) && n > 0 && n < palette ? n : 0;
  }));
}

/**
 * One set with its puzzles as players get them (publicPuzzle) and, for the
 * last pages, their solutions. Null for an unknown slug.
 */
async function bookletDetail (slug) {
  const sets = await selection();
  const index = sets.findIndex(set => set.def.slug === slug);
  if (index < 0) return null;
  const set = sets[index];
  const ids = set.puzzles.map(p => p.id);
  const rows = await Puzzle.findAll({ where: { id: { [Op.in]: ids }, status: STATUS.PUBLISHED } });
  const byId = new Map(rows.map(row => [row.id, row]));
  const puzzles = [];
  const solutions = {};
  for (const id of ids) {
    const row = byId.get(id);
    if (!row) continue;
    puzzles.push(publicPuzzle(row));
    solutions[id] = solutionOf(row.type, puzzleData(row));
  }
  return { ...summary(set, index), puzzleCount: puzzles.length, puzzles, solutions };
}

module.exports = { bookletList, bookletDetail, clearBookletCache, definitions, fits };
