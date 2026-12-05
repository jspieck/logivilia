// Best-time boards per puzzle (audit B-4/B-5): the fastest solvers of one
// puzzle, from PuzzleSolves.bestSeconds. Used by GET /puzzles/:id/times and
// the start page's puzzle of the day.
//
// - Only solves with a time count. Boards send no time when the player used
//   "Tipp" or "Prüfen" (see PuzzlePage.vue), so helped solves stay off.
// - Users who turned off "In der Bestenliste erscheinen" are not listed;
//   a logged-in viewer still gets their own place (`me`, with hidden: true).
// - `from`: only solves first recorded from then on (createdAt), e.g. today
//   for the puzzle of the day.
// - Equal times share a place; the earlier solve is listed first.

const { Op } = require('sequelize');
const { PuzzleSolve, User } = require('../models');
const { onLeaderboard } = require('./userPrivacy');
const { berlinDay, berlinStart } = require('./userStats');

const DEFAULT_LIMIT = 10;

/** Start of today in German time. */
function todayStart (now = new Date()) {
  return berlinStart(berlinDay(now));
}

/** Place of each entry: 1 + the number of strictly faster ones. */
function withRanks (list) {
  let rank = 0;
  return list.map((row, i) => {
    if (i === 0 || row.seconds !== list[i - 1].seconds) rank = i + 1;
    return { ...row, rank };
  });
}

/**
 * @param {number} puzzleId
 * @param {{ from?: Date | null, viewerId?: number | null, limit?: number }} [options]
 * @returns {Promise<{ entries: { rank: number, id: number, username: string, avatar: string | null, seconds: number }[],
 *   total: number, me: { rank: number, seconds: number, hidden: boolean } | null }>}
 *   total: listed players with a time (the viewer included if hidden).
 */
async function bestTimes (puzzleId, { from = null, viewerId = null, limit = DEFAULT_LIMIT } = {}) {
  const where = { PuzzleId: puzzleId, UserId: { [Op.ne]: null }, bestSeconds: { [Op.ne]: null } };
  if (from) where.createdAt = { [Op.gte]: from };
  const rows = await PuzzleSolve.findAll({
    attributes: ['UserId', 'bestSeconds', 'createdAt'],
    where,
    order: [['bestSeconds', 'ASC'], ['createdAt', 'ASC'], ['UserId', 'ASC']],
    raw: true
  });
  if (!rows.length) return { entries: [], total: 0, me: null };

  const users = await User.findAll({
    attributes: ['id', 'username', 'avatar', 'privacy'],
    where: { id: [...new Set(rows.map(row => row.UserId))] }
  });
  const shown = new Map(users.filter(onLeaderboard).map(user => [user.id, user]));
  const timeOf = row => ({ id: Number(row.UserId), seconds: Number(row.bestSeconds) });

  const publicList = withRanks(rows.filter(row => shown.has(Number(row.UserId))).map(timeOf));
  const entries = publicList.slice(0, limit).map(row => {
    const user = shown.get(row.id);
    return { rank: row.rank, id: row.id, username: user.username || '', avatar: user.avatar || null, seconds: row.seconds };
  });

  let me = null;
  let total = publicList.length;
  if (viewerId) {
    const withViewer = withRanks(rows
      .filter(row => shown.has(Number(row.UserId)) || Number(row.UserId) === viewerId)
      .map(timeOf));
    const own = withViewer.find(row => row.id === viewerId);
    if (own) {
      me = { rank: own.rank, seconds: own.seconds, hidden: !shown.has(viewerId) };
      if (me.hidden) total += 1;
    }
  }
  return { entries, total, me };
}

module.exports = { bestTimes, todayStart, DEFAULT_LIMIT };
