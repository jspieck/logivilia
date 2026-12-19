// The puzzle of the day: one published puzzle per German calendar day,
// the same on every server. Used by the start page (HomeController) and the
// best-time boards (a puzzle page knows whether it shows today's puzzle).

const { Puzzle } = require('../models');
const { PUZZLE_TYPES } = require('../puzzles');
const { STATUS } = require('./puzzleStatus');

// The puzzle of the day should be doable in a break.
const DAILY_MAX_DIFFICULTY = 3;
const TIME_ZONE = 'Europe/Berlin';

/** Today's date in Germany as YYYY-MM-DD (the day changes at local midnight). */
function dateKey (now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now);
}

/** Small stable string hash (FNV-1a), so every server picks the same puzzle. */
function hash (text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * The puzzle of the day for `key` (YYYY-MM-DD) out of `puzzles` (any order).
 * The type rotates daily (nonogram, linelog, logical, ...), over the types
 * that have a puzzle to offer (so a new, still empty type changes nothing). Within a type the
 * puzzles are shuffled into a fixed order (by a hash of their id) and each of
 * that type's days takes the next one, so no puzzle comes back before every
 * other one has had its day. New puzzles slot into the order; nobody has to
 * schedule anything.
 */
function pickDaily (puzzles, key) {
  const dayNumber = Math.floor(Date.parse(`${key}T00:00:00Z`) / 86400000);
  const byType = PUZZLE_TYPES
    .map(type => puzzles
      .filter(p => p.type === type && (p.difficulty == null || p.difficulty <= DAILY_MAX_DIFFICULTY))
      .map(p => ({ p, order: hash(`${type}:${p.id}`) }))
      .sort((a, b) => a.order - b.order || a.p.id - b.p.id)
      .map(entry => entry.p))
    .filter(candidates => candidates.length);
  if (!byType.length) return null;
  const round = Math.floor(dayNumber / byType.length);
  const candidates = byType[dayNumber % byType.length];
  return candidates[round % candidates.length];
}

/** ID of today's puzzle of the day (published puzzles only), or null. */
async function dailyPuzzleId (now = new Date()) {
  const puzzles = await Puzzle.findAll({
    attributes: ['id', 'type', 'difficulty'],
    where: { status: STATUS.PUBLISHED },
    raw: true
  });
  const daily = pickDaily(puzzles, dateKey(now));
  return daily ? daily.id : null;
}

module.exports = { pickDaily, dateKey, dailyPuzzleId, DAILY_MAX_DIFFICULTY, TIME_ZONE };
