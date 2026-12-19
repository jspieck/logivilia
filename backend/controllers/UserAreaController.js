// The user area's data (docs/USER_AREA_PLAN.md, Phase 1):
//   GET /users/me/dashboard          the logged-in user's Übersicht
//   GET /users/:userId/stats         the Statistiken tab
//   GET /users/:userId/solves        the paged list of solved puzzles
//   GET /users/:userId/achievements  the Erfolge tab (Phase 4)
// Who may see what is decided in utils/userPrivacy.js; the calculations live
// in utils/userStats.js.

const { Op } = require('sequelize');
const { User, Puzzle, PuzzleSolve, PuzzleProgress, PuzzleRating, Comment, sequelize } = require('../models');
const { PUZZLE_TYPES, getPlugin, isPuzzleType } = require('../puzzles');
const { sendError } = require('../utils/apiError');
const { STATUS } = require('../utils/puzzleStatus');
const { puzzleData } = require('../utils/puzzleView');
const { canSee } = require('../utils/userPrivacy');
const { settingsOf } = require('../utils/userSettings');
const S = require('../utils/userStats');
const achievements = require('../utils/achievements');

const PUZZLE_ATTRIBUTES = ['id', 'type', 'name', 'names', 'width', 'height', 'difficulty', 'status', 'UserId'];
const FEED_LENGTH = 8;
const RECOMMENDATIONS = 4;
const SAVED_GAMES = 30;
const SOLVES_PER_PAGE = 10;
// A nonogram's saved grid is sent as a small picture up to this size.
const PREVIEW_MAX_CELLS = 30 * 30;
const COMMENT_SNIPPET = 80;

/** What lists show about a puzzle. */
const puzzleRef = p => ({
  id: p.id,
  type: p.type,
  name: p.name,
  names: p.names || null,
  width: p.width ?? null,
  height: p.height ?? null,
  difficulty: p.difficulty ?? null
});

/** The user whose area is asked for, after the privacy check; or null after an error response. */
async function shownUser (req, res, section) {
  const id = parseInt(req.params.userId, 10);
  const user = Number.isInteger(id) && id > 0 ? await User.findByPk(id, { attributes: ['id', 'username', 'role', 'privacy'] }) : null;
  if (!user) {
    sendError(res, 404, 'USER_NOT_FOUND');
    return null;
  }
  if (!canSee(req.user, user, section)) {
    sendError(res, 403, 'FORBIDDEN');
    return null;
  }
  return user;
}

/** All of a user's solves with the puzzle's shape, oldest first. */
async function ownSolves (userId, type) {
  const rows = await PuzzleSolve.findAll({
    attributes: ['PuzzleId', 'bestSeconds', 'createdAt', 'updatedAt'],
    where: { UserId: userId },
    include: [{ model: Puzzle, attributes: PUZZLE_ATTRIBUTES, where: type ? { type } : undefined }],
    order: [['createdAt', 'ASC']]
  });
  return rows.map(row => ({
    puzzle: row.Puzzle,
    type: row.Puzzle.type,
    width: row.Puzzle.width,
    height: row.Puzzle.height,
    difficulty: row.Puzzle.difficulty,
    bestSeconds: row.bestSeconds,
    solvedAt: row.createdAt,
    // The row is only updated when a new best time is set.
    setAt: row.updatedAt || row.createdAt,
    day: S.berlinDay(row.createdAt)
  }));
}

/** Sums and counts of everyone's best times, per puzzle shape (for computeRecords). */
function everyonesTimes (type) {
  return PuzzleSolve.findAll({
    attributes: [
      [sequelize.col('Puzzle.type'), 'type'],
      [sequelize.col('Puzzle.width'), 'width'],
      [sequelize.col('Puzzle.height'), 'height'],
      [sequelize.col('Puzzle.difficulty'), 'difficulty'],
      [sequelize.fn('SUM', sequelize.col('PuzzleSolve.bestSeconds')), 'total'],
      [sequelize.fn('COUNT', sequelize.col('PuzzleSolve.bestSeconds')), 'count']
    ],
    where: { bestSeconds: { [Op.gt]: 0 } },
    include: [{ model: Puzzle, attributes: [], where: type ? { type } : undefined }],
    group: [sequelize.col('Puzzle.type'), sequelize.col('Puzzle.width'), sequelize.col('Puzzle.height'), sequelize.col('Puzzle.difficulty')],
    raw: true
  });
}

/** Average best time of everyone, per puzzle id. */
async function puzzleAverages (ids) {
  if (!ids.length) return new Map();
  const rows = await PuzzleSolve.findAll({
    attributes: ['PuzzleId', [sequelize.fn('AVG', sequelize.col('bestSeconds')), 'avg'], [sequelize.fn('COUNT', sequelize.col('id')), 'solves']],
    where: { PuzzleId: ids },
    group: ['PuzzleId'],
    raw: true
  });
  return new Map(rows.map(r => [r.PuzzleId, { avg: r.avg == null ? null : Math.round(Number(r.avg)), solves: Number(r.solves) }]));
}

/** Rank per type among all players, by number of solves. */
async function ranksPerType (userId) {
  const rows = await PuzzleSolve.findAll({
    attributes: ['UserId', [sequelize.col('Puzzle.type'), 'type'], [sequelize.fn('COUNT', sequelize.col('PuzzleSolve.id')), 'count']],
    where: { UserId: { [Op.ne]: null } },
    include: [{ model: Puzzle, attributes: [] }],
    group: [sequelize.col('PuzzleSolve.UserId'), sequelize.col('Puzzle.type')],
    raw: true
  });
  return Object.fromEntries(PUZZLE_TYPES.map(type => [type, S.rankOf(rows.filter(r => r.type === type), userId)]));
}

/** The best (lowest) rank over all types: { rank, type } or null. */
function bestRank (ranks) {
  let best = null;
  for (const type of PUZZLE_TYPES) {
    const r = ranks[type];
    if (r && (!best || r.rank < best.rank)) best = { rank: r.rank, type };
  }
  return best;
}

const average = values => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);
const timed = solves => solves.map(s => Number(s.bestSeconds)).filter(n => n > 0);

// ---------------------------------------------------------------------------
// Dashboard pieces
// ---------------------------------------------------------------------------

async function savedGames (user, solves, records) {
  const rows = await PuzzleProgress.findAll({
    where: { UserId: user.id },
    include: [{ model: Puzzle, attributes: [...PUZZLE_ATTRIBUTES, 'data'] }],
    order: [['updatedAt', 'DESC']],
    limit: SAVED_GAMES
  });
  const bestByCategory = new Map(records.map(r => [r.category, r.best]));
  return rows
    .filter(row => row.Puzzle && (row.Puzzle.status === STATUS.PUBLISHED || row.Puzzle.UserId === user.id))
    .map((row, index) => {
      const state = row.state && typeof row.state === 'string' ? safeParse(row.state) : row.state;
      const puzzle = row.Puzzle;
      const game = {
        puzzle: puzzleRef(puzzle),
        updatedAt: row.updatedAt,
        percent: getPlugin(puzzle.type).progressPercent(state),
        elapsed: state && Number.isInteger(state.elapsed) && state.elapsed >= 0 ? state.elapsed : null,
        categoryBest: bestByCategory.get(S.recordCategory(puzzle)) ?? null,
        preview: null
      };
      // The first card shows the saved grid as a small picture.
      if (index === 0 && puzzle.type === 'nonogram' && state && Array.isArray(state.cells) &&
          state.cells.length === state.w * state.h && state.cells.length <= PREVIEW_MAX_CELLS) {
        const data = puzzleData(puzzle);
        game.preview = { width: state.w, height: state.h, cells: state.cells, colors: Array.isArray(data.colors) ? data.colors : [] };
      }
      return game;
    });
}

function safeParse (text) {
  try { return JSON.parse(text); } catch { return null; }
}

async function activity (user, solves, mondayStart) {
  const [ratings, comments, ownPuzzles, tiers] = await Promise.all([
    PuzzleRating.findAll({
      where: { UserId: user.id },
      include: [{ model: Puzzle, attributes: PUZZLE_ATTRIBUTES }],
      order: [['updatedAt', 'DESC']],
      limit: FEED_LENGTH
    }),
    Comment.findAll({
      where: { UserId: user.id, held: false },
      include: [{ model: Puzzle, attributes: PUZZLE_ATTRIBUTES }],
      order: [['createdAt', 'DESC']],
      limit: FEED_LENGTH
    }),
    Puzzle.findAll({ attributes: PUZZLE_ATTRIBUTES, where: { UserId: user.id, status: STATUS.PUBLISHED } }),
    achievements.recentTiers(user.id, FEED_LENGTH)
  ]);
  // Solves of the user's own puzzles by others this week, one entry per puzzle.
  let ownSolvedThisWeek = [];
  if (ownPuzzles.length) {
    const rows = await PuzzleSolve.findAll({
      attributes: ['PuzzleId', [sequelize.fn('COUNT', sequelize.col('id')), 'count'], [sequelize.fn('MAX', sequelize.col('createdAt')), 'last']],
      where: { PuzzleId: ownPuzzles.map(p => p.id), UserId: { [Op.ne]: user.id }, createdAt: { [Op.gte]: mondayStart } },
      group: ['PuzzleId'],
      raw: true
    });
    const byId = new Map(ownPuzzles.map(p => [p.id, p]));
    ownSolvedThisWeek = rows.map(r => ({
      kind: 'ownSolved', at: new Date(r.last).toISOString(), puzzle: puzzleRef(byId.get(r.PuzzleId)), count: Number(r.count)
    }));
  }
  const items = [
    ...solves.slice(-FEED_LENGTH).map(s => ({ kind: 'solve', at: new Date(s.solvedAt).toISOString(), puzzle: puzzleRef(s.puzzle), seconds: s.bestSeconds })),
    ...ratings.filter(r => r.Puzzle).map(r => ({ kind: 'rating', at: new Date(r.updatedAt).toISOString(), puzzle: puzzleRef(r.Puzzle), rating: r.rating })),
    ...comments.filter(c => c.Puzzle && c.Puzzle.status === STATUS.PUBLISHED).map(c => ({
      kind: 'comment',
      at: new Date(c.date || c.createdAt).toISOString(),
      puzzle: puzzleRef(c.Puzzle),
      text: String(c.text || '').slice(0, COMMENT_SNIPPET)
    })),
    ...ownSolvedThisWeek,
    ...tiers.map(r => ({ kind: 'achievement', at: r.at, key: r.key, tier: r.tier, xp: r.xp }))
  ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, FEED_LENGTH);

  const [ratedThisWeek, commentedThisWeek] = await Promise.all([
    PuzzleRating.count({ where: { UserId: user.id, updatedAt: { [Op.gte]: mondayStart } } }),
    Comment.count({ where: { UserId: user.id, createdAt: { [Op.gte]: mondayStart } } })
  ]);
  return { items, week: { solved: solves.filter(s => s.solvedAt >= mondayStart).length, rated: ratedThisWeek, commented: commentedThisWeek } };
}

/** Published puzzles and the user's solves of them, per type, with a highlight each. */
async function catalogue (solves) {
  const rows = await Puzzle.findAll({
    attributes: ['type', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
    where: { status: STATUS.PUBLISHED },
    group: ['type'],
    raw: true
  });
  const totals = Object.fromEntries(rows.map(r => [r.type, Number(r.count)]));
  return PUZZLE_TYPES.map(type => {
    const mine = solves.filter(s => s.type === type && s.puzzle.status === STATUS.PUBLISHED);
    const entry = { type, solved: mine.length, total: totals[type] || 0, hardest: null, largest: null };
    if (type === 'logical') {
      entry.hardest = mine.reduce((max, s) => Math.max(max, Number(s.difficulty) || 0), 0) || null;
    } else {
      const largest = mine.reduce((best, s) => {
        const area = (s.width || 0) * (s.height || 0);
        return area > (best ? best.width * best.height : 0) ? { width: s.width, height: s.height } : best;
      }, null);
      entry.largest = largest;
    }
    return entry;
  });
}

/**
 * The difficulty the user is fastest in, compared with everyone: per
 * difficulty the mean of (own time / everyone's average on that puzzle);
 * falls back to the difficulty solved most. Null without solves.
 */
function fastestDifficulty (solves, averages) {
  const ratios = new Map();
  const counts = new Map();
  for (const s of solves) {
    const d = Number(s.difficulty);
    if (!d) continue;
    counts.set(d, (counts.get(d) || 0) + 1);
    const avg = averages.get(s.puzzle.id)?.avg;
    if (s.bestSeconds > 0 && avg > 0) {
      const list = ratios.get(d) || [];
      list.push(s.bestSeconds / avg);
      ratios.set(d, list);
    }
  }
  let best = null;
  let bestRatio = Infinity;
  for (const [d, list] of ratios) {
    if (list.length < 2) continue;
    const ratio = list.reduce((a, b) => a + b, 0) / list.length;
    if (ratio < bestRatio || (ratio === bestRatio && d > best)) { best = d; bestRatio = ratio; }
  }
  if (best !== null) return best;
  let most = null;
  for (const [d, n] of counts) if (most === null || n > counts.get(most)) most = d;
  return most;
}

async function recommendations (user, solves, games, difficulty) {
  const exclude = [...new Set([...solves.map(s => s.puzzle.id), ...games.map(g => g.puzzle.id)])];
  const where = {
    status: STATUS.PUBLISHED,
    [Op.or]: [{ UserId: null }, { UserId: { [Op.ne]: user.id } }]
  };
  if (exclude.length) where.id = { [Op.notIn]: exclude };
  const candidates = await Puzzle.findAll({ attributes: PUZZLE_ATTRIBUTES, where });
  if (!candidates.length) return [];
  const ids = candidates.map(p => p.id);
  const [averages, ratings] = await Promise.all([
    puzzleAverages(ids),
    PuzzleRating.findAll({
      attributes: ['PuzzleId', [sequelize.fn('AVG', sequelize.col('rating')), 'avg']],
      where: { PuzzleId: ids },
      group: ['PuzzleId'],
      raw: true
    })
  ]);
  const avgRating = new Map(ratings.map(r => [r.PuzzleId, Number(r.avg)]));
  const solveCount = id => averages.get(id)?.solves || 0;
  const byPopularity = (a, b) => solveCount(b.id) - solveCount(a.id) || (avgRating.get(b.id) || 0) - (avgRating.get(a.id) || 0) || a.id - b.id;
  const matching = difficulty ? candidates.filter(p => p.difficulty === difficulty).sort(byPopularity) : [];
  const rest = candidates.filter(p => !matching.includes(p)).sort(byPopularity);
  // Mix the types: take the most popular of each type in turn.
  const picked = [];
  for (const pool of [matching, rest]) {
    const queues = PUZZLE_TYPES.map(type => pool.filter(p => p.type === type));
    while (picked.length < RECOMMENDATIONS && queues.some(q => q.length)) {
      for (const q of queues) {
        if (q.length && picked.length < RECOMMENDATIONS) picked.push(q.shift());
      }
    }
  }
  return picked.map(p => ({
    puzzle: puzzleRef(p),
    solves: solveCount(p.id),
    avgRating: avgRating.has(p.id) ? Math.round(avgRating.get(p.id) * 10) / 10 : null
  }));
}

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------

const SORTS = {
  date: [['createdAt', 'DESC'], ['id', 'DESC']],
  time: null, // built per request (nullsLast)
  name: [[Puzzle, 'name', 'ASC'], ['id', 'DESC']]
};

function nullsLast () {
  const q = name => sequelize.getQueryInterface().quoteIdentifier(name);
  return sequelize.literal(`CASE WHEN ${q('PuzzleSolve')}.${q('bestSeconds')} IS NULL THEN 1 ELSE 0 END`);
}

module.exports = {
  // GET /users/me/dashboard - the logged-in user's overview:
  // { savedGames, kpis, streak, activity, catalogue, recommendations }
  async dashboard (req, res) {
    try {
      const user = req.user;
      if (!canSee(user, user, 'dashboard')) return sendError(res, 403, 'FORBIDDEN');
      const today = S.berlinDay(new Date());
      const monday = S.mondayOf(today);
      const mondayStart = S.berlinStart(monday);
      const solves = await ownSolves(user.id);
      const [everyone, ranks] = await Promise.all([everyonesTimes(), ranksPerType(user.id)]);
      const records = S.computeRecords(solves, everyone);
      const games = await savedGames(user, solves, records);
      const streak = S.streakFromDays(solves.map(s => s.day), today);

      // Average time this month against last month.
      const thisMonth = today.slice(0, 7);
      const [y, m] = thisMonth.split('-').map(Number);
      const lastMonth = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
      const avgThis = average(timed(solves.filter(s => s.day.startsWith(thisMonth))));
      const avgLast = average(timed(solves.filter(s => s.day.startsWith(lastMonth))));

      const averages = await puzzleAverages(solves.map(s => s.puzzle.id));
      const difficulty = fastestDifficulty(solves, averages);
      const [feed, types, recs] = await Promise.all([
        activity(user, solves, mondayStart),
        catalogue(solves),
        recommendations(user, solves, games, difficulty)
      ]);

      res.send({
        savedGames: games,
        kpis: {
          solved: solves.length,
          solvedThisWeek: solves.filter(s => s.solvedAt >= mondayStart).length,
          averageSeconds: average(timed(solves)),
          averageThisMonth: avgThis,
          averageLastMonth: avgLast,
          lastMonth: `${lastMonth}-01`,
          bestRank: bestRank(ranks)
        },
        streak,
        activity: feed,
        catalogue: types,
        recommendations: { difficulty, items: recs }
      });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'USER_STATS_FAILED');
    }
  },

  // GET /users/:userId/stats?range=30d|90d|1y|all&type= - the statistics tab.
  async stats (req, res) {
    try {
      const user = await shownUser(req, res, 'stats');
      if (!user) return;
      const range = Object.prototype.hasOwnProperty.call(S.RANGES, req.query.range) ? req.query.range : '90d';
      const type = isPuzzleType(req.query.type) ? req.query.type : null;
      const types = type ? [type] : PUZZLE_TYPES;
      const today = S.berlinDay(new Date());
      const start = S.rangeStart(range, today);

      const [solves, everyone, ranks] = await Promise.all([ownSolves(user.id, type), everyonesTimes(type), ranksPerType(user.id)]);
      const inRange = start ? solves.filter(s => s.day >= start) : solves;

      const fastest = inRange.reduce((best, s) => (s.bestSeconds > 0 && (!best || s.bestSeconds < best.bestSeconds) ? s : best), null);
      const streak = S.streakFromDays(inRange.map(s => s.day), today);
      const difficulty = [1, 2, 3, 4, 5].map(d => inRange.filter(s => Number(s.difficulty) === d).length);
      const { weekdays, hours } = S.timeHistograms(inRange.map(s => s.solvedAt));

      res.send({
        range,
        type,
        rangeStart: start,
        summary: {
          solved: inRange.length,
          solvedAll: solves.length,
          averageSeconds: average(timed(inRange)),
          fastest: fastest ? { seconds: fastest.bestSeconds, category: S.recordCategory(fastest), puzzle: puzzleRef(fastest.puzzle) } : null,
          longestStreak: streak.longest ? { days: streak.longest, from: streak.longestFrom, to: streak.longestTo } : null
        },
        perPeriod: S.solveBuckets(inRange, range, today, types),
        records: S.computeRecords(solves, everyone),
        difficulty,
        weekdays,
        hours,
        favouriteSlot: S.favouriteSlot(hours),
        ranks
      });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'USER_STATS_FAILED');
    }
  },

  // GET /users/:userId/solves?q=&sort=date|time|name&type=&page= - solved
  // puzzles, 10 per page: { items, total, page, perPage }
  async solves (req, res) {
    try {
      const user = await shownUser(req, res, 'solves');
      if (!user) return;
      const type = isPuzzleType(req.query.type) ? req.query.type : null;
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100).toLowerCase() : '';
      const sort = Object.prototype.hasOwnProperty.call(SORTS, req.query.sort) ? req.query.sort : 'date';
      const page = Math.max(1, Math.min(10000, parseInt(req.query.page, 10) || 1));

      const puzzleWhere = [];
      if (type) puzzleWhere.push({ type });
      if (q) {
        puzzleWhere.push(sequelize.where(sequelize.fn('INSTR', sequelize.fn('LOWER', sequelize.col('Puzzle.name')), q), Op.gt, 0));
      }
      const order = sort === 'time' ? [[nullsLast(), 'ASC'], ['bestSeconds', 'ASC'], ['id', 'DESC']] : SORTS[sort];
      const { rows, count } = await PuzzleSolve.findAndCountAll({
        attributes: ['id', 'PuzzleId', 'bestSeconds', 'createdAt'],
        where: { UserId: user.id },
        include: [{ model: Puzzle, attributes: PUZZLE_ATTRIBUTES, where: puzzleWhere.length ? { [Op.and]: puzzleWhere } : undefined }],
        order,
        limit: SOLVES_PER_PAGE,
        offset: (page - 1) * SOLVES_PER_PAGE
      });
      const ids = rows.map(r => r.PuzzleId);
      const [averages, ratings, all] = await Promise.all([
        puzzleAverages(ids),
        ids.length ? PuzzleRating.findAll({ attributes: ['PuzzleId', 'rating'], where: { UserId: user.id, PuzzleId: ids }, raw: true }) : [],
        ownSolves(user.id)
      ]);
      const rating = new Map(ratings.map(r => [r.PuzzleId, r.rating]));
      const records = new Map(S.computeRecords(all, []).map(r => [r.category, r.best]));
      res.send({
        items: rows.map(r => ({
          puzzle: puzzleRef(r.Puzzle),
          solvedAt: r.createdAt,
          bestSeconds: r.bestSeconds,
          everyoneAverage: averages.get(r.PuzzleId)?.avg ?? null,
          rating: rating.get(r.PuzzleId) ?? null,
          record: r.bestSeconds > 0 && records.get(S.recordCategory(r.Puzzle)) === r.bestSeconds
        })),
        total: count,
        page,
        perPage: SOLVES_PER_PAGE
      });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'USER_STATS_FAILED');
    }
  },

  // GET /users/:userId/achievements - the Erfolge tab: level and XP, every
  // badge with its tier, current number and when each tier was reached,
  // rarity per tier, and the Vitrine. Owner and Admins (utils/userPrivacy.js).
  async achievements (req, res) {
    try {
      const user = await shownUser(req, res, 'achievements');
      if (!user) return;
      const [data, full] = await Promise.all([
        achievements.summary(user.id),
        User.findByPk(user.id, { attributes: ['id', 'pinnedAchievements', 'titleKey'] })
      ]);
      const { pinnedAchievements, titleKey } = settingsOf(full);
      const reached = new Set(data.badges.filter(b => b.tier > 0).map(b => b.key));
      res.send({ ...data, pinned: pinnedAchievements.filter(k => reached.has(k)), titleKey });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'ACHIEVEMENTS_FAILED');
    }
  },

  // Exported for tests.
  fastestDifficulty
};
