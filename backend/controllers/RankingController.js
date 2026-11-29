const { Op } = require('sequelize');
const { User, Puzzle, PuzzleSolve, sequelize } = require('../models');
const { PUZZLE_TYPES } = require('../puzzles');
const { sendError } = require('../utils/apiError');
const { onLeaderboard } = require('../utils/userPrivacy');
const { berlinDay, berlinStart, mondayOf } = require('../utils/userStats');
const optionalUser = require('../policies/optionalUser');

const TOP = 10;
const WEEK_MS = 7 * 86400000;
const PERIODS = ['all', 'month', 'week'];

/** Start of the period in German time (this Monday / the 1st), or null for all. */
function periodStart (period, now) {
  const today = berlinDay(now);
  if (period === 'week') return berlinStart(mondayOf(today));
  if (period === 'month') return berlinStart(`${today.slice(0, 7)}-01`);
  return null;
}

/** Solves per user and puzzle type, optionally only in [from, to). */
async function countSolves ({ from = null, to = null } = {}) {
  const createdAt = {};
  if (from) createdAt[Op.gte] = from;
  if (to) createdAt[Op.lt] = to;
  return PuzzleSolve.findAll({
    attributes: [
      'UserId',
      [sequelize.col('Puzzle.type'), 'type'],
      [sequelize.fn('COUNT', sequelize.col('PuzzleSolve.id')), 'solvedCount']
    ],
    where: from || to ? { createdAt } : undefined,
    include: [{ model: Puzzle, attributes: [] }],
    group: [sequelize.col('PuzzleSolve.UserId'), sequelize.col('Puzzle.type')],
    raw: true
  });
}

/**
 * Sorted standings per type for the users in `include` (more solves first,
 * then lower id - the same order as userStats.rankOf).
 * @returns {Record<string, { id: number, solvedCount: number }[]>}
 */
function standings (rows, include) {
  const byType = Object.fromEntries(PUZZLE_TYPES.map(type => [type, []]));
  for (const row of rows) {
    const id = Number(row.UserId);
    if (byType[row.type] && include(id)) byType[row.type].push({ id, solvedCount: Number(row.solvedCount) });
  }
  for (const type of PUZZLE_TYPES) byType[type].sort((a, b) => b.solvedCount - a.solvedCount || a.id - b.id);
  return byType;
}

module.exports = {
  PERIODS,
  periodStart,

  // GET /rankings?period=all|month|week - the 10 users with the most solves
  // per puzzle type, counted from PuzzleSolves (createdAt = first solve).
  // Users without solves are not listed, nor users who turned off
  // "In der Bestenliste erscheinen" - except that a logged-in viewer is
  // always counted for their own `me` entry, so they see their place.
  // `trend` (period "all" only): places gained since 7 days ago, computed
  // from the solves older than a week; null = not ranked a week ago.
  async index (req, res) {
    try {
      const period = PERIODS.includes(req.query.period) ? req.query.period : 'all';
      const now = new Date();
      const viewer = await optionalUser(req);
      const users = await User.findAll({ attributes: ['id', 'username', 'avatar', 'privacy'] });
      const shown = new Map(users.filter(onLeaderboard).map(user => [user.id, user]));
      const counted = id => shown.has(id) || (viewer && viewer.id === id);
      const isShown = id => shown.has(id);

      const current = standings(await countSolves({ from: periodStart(period, now) }), counted);
      const before = period === 'all'
        ? standings(await countSolves({ to: new Date(now.getTime() - WEEK_MS) }), counted)
        : null;

      const entry = (type, row, rank) => {
        const user = shown.get(row.id);
        const result = { id: row.id, username: user.username || '', avatar: user.avatar || null, solvedCount: row.solvedCount };
        if (before) {
          const previous = before[type].filter(r => isShown(r.id)).findIndex(r => r.id === row.id);
          result.trend = previous < 0 ? null : previous + 1 - rank;
        }
        return result;
      };

      /** @type {any} */
      const rankings = { period };
      const me = viewer ? {} : null;
      for (const type of PUZZLE_TYPES) {
        const publicList = current[type].filter(row => isShown(row.id));
        rankings[type] = publicList.slice(0, TOP).map((row, i) => entry(type, row, i + 1));
        if (me) {
          // The viewer's place among the public list plus themself.
          const list = current[type].filter(row => isShown(row.id) || row.id === viewer.id);
          const index = list.findIndex(row => row.id === viewer.id);
          if (index < 0) {
            me[type] = null;
          } else {
            const above = index > 0 ? list[index - 1] : null;
            const aboveUser = above && shown.get(above.id);
            me[type] = {
              rank: index + 1,
              solvedCount: list[index].solvedCount,
              hidden: !isShown(viewer.id),
              next: above
                ? { rank: index, username: (aboveUser && aboveUser.username) || '', solvedCount: above.solvedCount }
                : null
            };
          }
        }
      }
      rankings.me = me;
      res.send(rankings);
    } catch (error) {
      console.error('Error fetching rankings:', error);
      sendError(res, 500, 'RANKING_FETCH_FAILED');
    }
  }
};
