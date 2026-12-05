// Data for the start page in one request: puzzle counts per type, the puzzle
// of the day, the most-solved puzzles and the top players. Only summaries
// (no clues, no solutions), so the page stays small.

const { Op } = require('sequelize');
const { Puzzle, PuzzleSolve, PuzzleRating, User, sequelize } = require('../models');
const { onLeaderboard } = require('../utils/userPrivacy');
const { PUZZLE_TYPES } = require('../puzzles');
const { puzzleData, nameTranslations } = require('../utils/puzzleView');
const { sendError } = require('../utils/apiError');
const { STATUS } = require('../utils/puzzleStatus');
const { pickDaily, dateKey } = require('../utils/dailyPuzzle');
const { bestTimes, todayStart } = require('../utils/bestTimes');

const POPULAR_COUNT = 4;
const TOP_PLAYERS = 3;
// Fastest solvers of the puzzle of the day shown on its card.
const DAILY_LEADERS = 3;
/** Name, type and size of a puzzle, for lists and cards. */
function summary (puzzle) {
  const data = puzzleData(puzzle);
  const result = { id: puzzle.id, type: puzzle.type, name: puzzle.name, names: nameTranslations(puzzle), difficulty: puzzle.difficulty };
  if (puzzle.type === 'logical') {
    result.question = data.question || null;
    result.image = data.image || null;
  } else {
    result.width = data.width || null;
    result.height = data.height || null;
  }
  return result;
}

async function countsPerType () {
  const rows = await Puzzle.findAll({
    attributes: ['type', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
    where: { status: STATUS.PUBLISHED },
    group: ['type'],
    raw: true
  });
  const counts = Object.fromEntries(PUZZLE_TYPES.map(type => [type, 0]));
  for (const row of rows) {
    if (row.type in counts) counts[row.type] = Number(row.count);
  }
  return counts;
}

/** Puzzle IDs with the most solves; filled up with the best rated ones. */
async function popularIds () {
  const solved = await PuzzleSolve.findAll({
    attributes: ['PuzzleId', [sequelize.fn('COUNT', sequelize.col('id')), 'solveCount']],
    group: ['PuzzleId'],
    order: [[sequelize.literal('solveCount'), 'DESC'], ['PuzzleId', 'ASC']],
    limit: POPULAR_COUNT,
    raw: true
  });
  const ids = solved.map(row => row.PuzzleId);
  if (ids.length < POPULAR_COUNT) {
    const rated = await PuzzleRating.findAll({
      attributes: ['PuzzleId', [sequelize.fn('AVG', sequelize.col('rating')), 'avgRating']],
      where: ids.length ? { PuzzleId: { [Op.notIn]: ids } } : {},
      group: ['PuzzleId'],
      order: [[sequelize.literal('avgRating'), 'DESC'], ['PuzzleId', 'ASC']],
      limit: POPULAR_COUNT - ids.length,
      raw: true
    });
    ids.push(...rated.map(row => row.PuzzleId));
  }
  return ids;
}

async function topPlayers () {
  // Users who turned off "In der Bestenliste erscheinen" are left out.
  const hidden = (await User.findAll({ attributes: ['id', 'privacy'] }))
    .filter(user => !onLeaderboard(user)).map(user => user.id);
  const rows = await PuzzleSolve.findAll({
    attributes: ['UserId', [sequelize.fn('COUNT', sequelize.col('id')), 'solvedCount']],
    where: { UserId: hidden.length ? { [Op.ne]: null, [Op.notIn]: hidden } : { [Op.ne]: null } },
    group: ['UserId'],
    order: [[sequelize.literal('solvedCount'), 'DESC'], ['UserId', 'ASC']],
    limit: TOP_PLAYERS,
    raw: true
  });
  if (!rows.length) return [];
  const users = await User.findAll({ attributes: ['id', 'username', 'avatar'], where: { id: rows.map(r => r.UserId) } });
  const byId = new Map(users.map(user => [user.id, user]));
  return rows.map(row => ({
    id: row.UserId,
    username: byId.has(row.UserId) ? byId.get(row.UserId).username : '',
    avatar: byId.has(row.UserId) ? byId.get(row.UserId).avatar : null,
    solvedCount: Number(row.solvedCount)
  }));
}

module.exports = {
  // GET /home
  async index (req, res) {
    try {
      const key = dateKey();
      // Published puzzles only; popular IDs outside this set are dropped below.
      const puzzles = await Puzzle.findAll({
        attributes: ['id', 'type', 'name', 'difficulty', 'data'],
        where: { status: STATUS.PUBLISHED }
      });
      const byId = new Map(puzzles.map(p => [p.id, p]));

      const dailyPuzzle = pickDaily(puzzles, key);
      let daily = null;
      if (dailyPuzzle) {
        const solvedLast24h = await PuzzleSolve.count({
          where: { PuzzleId: dailyPuzzle.id, createdAt: { [Op.gte]: new Date(Date.now() - 24 * 3600 * 1000) } }
        });
        // Today's fastest first solves (times shown only if not set with
        // Tipp / Prüfen, see PuzzlePage); the full board is on the puzzle page.
        const today = await bestTimes(dailyPuzzle.id, { from: todayStart(), limit: DAILY_LEADERS });
        daily = { ...summary(dailyPuzzle), date: key, solvedLast24h, leaders: today.entries };
      }

      const [counts, popular, players] = await Promise.all([countsPerType(), popularIds(), topPlayers()]);
      res.send({
        counts,
        daily,
        popular: popular.map(id => byId.get(id)).filter(Boolean).map(summary),
        topPlayers: players
      });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'HOME_FETCH_FAILED');
    }
  },

  // Exported for tests.
  pickDaily,
  dateKey
};
