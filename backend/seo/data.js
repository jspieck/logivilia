// Database reads for the server-rendered pages and the sitemap. Only
// published puzzles and what the public profile already shows; lists are
// kept for a few minutes, because crawlers ask for them often.

const { Op } = require('sequelize');
const { Puzzle, PuzzleRating, PuzzleSolve, User, sequelize } = require('../models');
const { STATUS } = require('../utils/puzzleStatus');
const { PUZZLE_TYPES } = require('../puzzles');

const LIST_TTL_MS = 10 * 60 * 1000;
const LIST_ATTRIBUTES = ['id', 'type', 'name', 'names', 'difficulty', 'width', 'height', 'numColor', 'author', 'UserId', 'publishedAt', 'createdAt', 'updatedAt'];

const cache = new Map();

/** fn()'s result, reused for `ttl` ms. A failed call is not kept. */
function cached (key, ttl, fn) {
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  const value = Promise.resolve().then(fn);
  cache.set(key, { value, until: Date.now() + ttl });
  value.catch(() => cache.delete(key));
  return value;
}

function clearCache () {
  cache.clear();
}

/** { [PuzzleId]: { ratingAvg, ratingCount, solves } } over all puzzles. */
function puzzleStats () {
  return cached('stats', LIST_TTL_MS, async () => {
    const [ratings, solves] = await Promise.all([
      PuzzleRating.findAll({
        attributes: ['PuzzleId', [sequelize.fn('AVG', sequelize.col('rating')), 'avg'], [sequelize.fn('COUNT', sequelize.col('id')), 'n']],
        group: ['PuzzleId'],
        raw: true
      }),
      PuzzleSolve.findAll({
        attributes: ['PuzzleId', [sequelize.fn('COUNT', sequelize.col('id')), 'n']],
        group: ['PuzzleId'],
        raw: true
      })
    ]);
    const stats = new Map();
    const entry = id => {
      if (!stats.has(id)) stats.set(id, { ratingAvg: null, ratingCount: 0, solves: 0 });
      return stats.get(id);
    };
    for (const r of ratings) {
      Object.assign(entry(r.PuzzleId), { ratingAvg: Number(r.avg), ratingCount: Number(r.n) });
    }
    for (const s of solves) entry(s.PuzzleId).solves = Number(s.n);
    return stats;
  });
}

const NO_STATS = { ratingAvg: null, ratingCount: 0, solves: 0 };

/** Published puzzles of one type (list columns only), with their stats. */
function publishedOfType (type) {
  return cached(`type:${type}`, LIST_TTL_MS, async () => {
    const [rows, stats] = await Promise.all([
      Puzzle.findAll({ attributes: LIST_ATTRIBUTES, where: { type, status: STATUS.PUBLISHED }, order: [['id', 'ASC']], raw: true }),
      puzzleStats()
    ]);
    return rows.map(row => ({ ...row, ...(stats.get(row.id) || NO_STATS) }));
  });
}

// Rating with a pull towards 3.5 stars for puzzles with few ratings, so one
// 5-star vote does not beat fifty 4.8-star ones; solves break ties.
const PRIOR_RATING = 3.5;
const PRIOR_WEIGHT = 3;
const score = p => ((p.ratingAvg || 0) * p.ratingCount + PRIOR_RATING * PRIOR_WEIGHT) / (p.ratingCount + PRIOR_WEIGHT) +
  Math.log10(1 + p.solves) / 10;

async function bestOfType (type, limit = 20) {
  const all = await publishedOfType(type);
  return [...all].sort((a, b) => score(b) - score(a) || a.id - b.id).slice(0, limit);
}

async function newestOfType (type, limit = 10) {
  const all = await publishedOfType(type);
  const when = p => new Date(p.publishedAt || p.createdAt || 0).getTime();
  return [...all].sort((a, b) => when(b) - when(a) || b.id - a.id).slice(0, limit);
}

/** { nonogram: n, linelog: n, logical: n } published puzzles. */
async function typeCounts () {
  const counts = {};
  for (const type of PUZZLE_TYPES) counts[type] = (await publishedOfType(type)).length;
  return counts;
}

/** One puzzle with `data` and its author's user row (id, username), or null. */
async function puzzleById (id) {
  const puzzle = await Puzzle.findByPk(id, { include: [{ model: User, attributes: ['id', 'username'] }] });
  if (!puzzle) return null;
  const stats = (await puzzleStats()).get(puzzle.id) || NO_STATS;
  return { puzzle, stats };
}

/** New ID of an old per-type link (/nonogramSolve/12), or null. */
async function legacyPuzzleId (type, legacyId) {
  const puzzle = await Puzzle.findOne({ attributes: ['id', 'status'], where: { type, legacyId } });
  return puzzle && puzzle.status === STATUS.PUBLISHED ? puzzle.id : null;
}

/** A user with the puzzles they published (list columns + stats), or null. */
async function creatorById (id) {
  const user = await User.findByPk(id, { attributes: ['id', 'username', 'bio', 'updatedAt'] });
  if (!user) return null;
  const [rows, stats] = await Promise.all([
    Puzzle.findAll({
      attributes: LIST_ATTRIBUTES,
      where: { UserId: user.id, status: STATUS.PUBLISHED },
      order: [['publishedAt', 'DESC'], ['id', 'DESC']],
      limit: 200,
      raw: true
    }),
    puzzleStats()
  ]);
  return { user, puzzles: rows.map(row => ({ ...row, ...(stats.get(row.id) || NO_STATS) })) };
}

/** Everything the sitemap lists: published puzzles and their creators. */
function sitemapData () {
  return cached('sitemap', LIST_TTL_MS, async () => {
    const puzzles = await Puzzle.findAll({
      attributes: ['id', 'type', 'UserId', 'updatedAt'],
      where: { status: STATUS.PUBLISHED },
      order: [['id', 'ASC']],
      raw: true
    });
    // A profile page changes with its puzzle list, not with every login, so
    // its date is that of the creator's latest puzzle change.
    const lastPuzzle = new Map();
    for (const p of puzzles) {
      if (p.UserId == null) continue;
      const t = new Date(p.updatedAt).getTime();
      if (!(lastPuzzle.get(p.UserId) > t)) lastPuzzle.set(p.UserId, t);
    }
    const existing = lastPuzzle.size
      ? await User.findAll({ attributes: ['id'], where: { id: { [Op.in]: [...lastPuzzle.keys()] } }, order: [['id', 'ASC']], raw: true })
      : [];
    return {
      puzzles,
      creators: existing.map(u => ({ id: u.id, updatedAt: new Date(lastPuzzle.get(u.id)) }))
    };
  });
}

module.exports = {
  bestOfType,
  newestOfType,
  typeCounts,
  puzzleById,
  legacyPuzzleId,
  creatorById,
  sitemapData,
  clearCache
};
