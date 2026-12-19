// The public profile (user area Phase 5, docs/USER_AREA_PLAN.md):
//   GET    /users/:userId               profile for anyone (login optional)
//   GET    /users/:userId/compare       "Du vs. X" for logged-in players
//   POST   /users/:userId/follow        follow (logged in)
//   DELETE /users/:userId/follow        stop following
//   GET    /users/:userId/followers     who follows: the user and Admins only
//   GET    /users/me/following          whom the logged-in user follows
//   POST   /users/:userId/report        report a profile to the Admins
// What visitors see follows the privacy flags (utils/userPrivacy.js for
// stats and solves, utils/userView.js for city, gender, age). With
// ?view=public the owner gets exactly what visitors get (the
// "So sehen andere dein Profil" preview).

const { Op } = require('sequelize');
const {
  User, Puzzle, PuzzleSolve, PuzzleRating, Comment, CommentUpvote, UserAchievement, UserFollow, UserReport, sequelize
} = require('../models');
const { PUZZLE_TYPES } = require('../puzzles');
const { sendError } = require('../utils/apiError');
const { STATUS, isAdmin } = require('../utils/puzzleStatus');
const { puzzleData } = require('../utils/puzzleView');
const { publicUser } = require('../utils/userView');
const { canSee, onLeaderboard } = require('../utils/userPrivacy');
const { settingsOf } = require('../utils/userSettings');
const { plainText } = require('../utils/commentMails');
const optionalUser = require('../policies/optionalUser');
const S = require('../utils/userStats');
const achievements = require('../utils/achievements');
const { userStats } = require('./UserController');

const MAX_PUZZLES = 200;
const RECENT_SOLVES = 5;
const RECENT_COMMENTS = 3;
const COMMENT_LENGTH = 200;
const REPORT_TEXT_MAX = 500;
const PROFILE_ATTRIBUTES = { exclude: ['password', 'resetPasswordToken', 'resetPasswordExpires', 'emailVerificationToken'] };

const userIdParam = req => {
  const id = parseInt(req.params.userId, 10);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const puzzleRef = p => ({
  id: p.id,
  type: p.type,
  name: p.name,
  names: p.names || null,
  width: p.width ?? null,
  height: p.height ?? null,
  difficulty: p.difficulty ?? null
});

const average = (total, count) => (count ? Math.round((total / count) * 10) / 10 : null);

/** Published puzzles of the user with solves and ratings by other players. */
async function createdPuzzles (user, viewer) {
  const rows = await Puzzle.findAll({
    attributes: ['id', 'type', 'name', 'names', 'width', 'height', 'difficulty', 'data', 'publishedAt', 'createdAt'],
    where: { UserId: user.id, status: STATUS.PUBLISHED },
    order: [['publishedAt', 'DESC'], ['id', 'DESC']],
    limit: MAX_PUZZLES
  });
  const ids = rows.map(p => p.id);
  const others = { PuzzleId: ids, UserId: { [Op.ne]: user.id } };
  const [solves, ratings, mine] = await Promise.all([
    ids.length
      ? PuzzleSolve.findAll({ attributes: ['PuzzleId', [sequelize.fn('COUNT', sequelize.col('id')), 'n']], where: others, group: ['PuzzleId'], raw: true })
      : [],
    ids.length
      ? PuzzleRating.findAll({
        attributes: ['PuzzleId', [sequelize.fn('SUM', sequelize.col('rating')), 'total'], [sequelize.fn('COUNT', sequelize.col('id')), 'n']],
        where: others,
        group: ['PuzzleId'],
        raw: true
      })
      : [],
    viewer && ids.length && viewer.id !== user.id
      ? PuzzleSolve.findAll({ attributes: ['PuzzleId'], where: { PuzzleId: ids, UserId: viewer.id }, raw: true })
      : null
  ]);
  const solveCount = new Map(solves.map(r => [r.PuzzleId, Number(r.n)]));
  const rating = new Map(ratings.map(r => [r.PuzzleId, { total: Number(r.total), count: Number(r.n) }]));
  const solvedByViewer = mine ? new Set(mine.map(r => r.PuzzleId)) : null;
  let ratingTotal = 0;
  let ratingCount = 0;
  for (const r of rating.values()) {
    ratingTotal += r.total;
    ratingCount += r.count;
  }
  const items = rows.map(p => {
    const r = rating.get(p.id);
    return {
      ...puzzleRef(p),
      // Logic puzzles have a picture; grids are drawn empty by the frontend
      // (a solution picture would give the puzzle away).
      image: p.type === 'logical' ? puzzleData(p).image || null : null,
      publishedAt: p.publishedAt || p.createdAt,
      solves: solveCount.get(p.id) || 0,
      rating: r ? { average: average(r.total, r.count), count: r.count } : { average: null, count: 0 },
      solvedByViewer: solvedByViewer ? solvedByViewer.has(p.id) : null
    };
  });
  return {
    total: items.length,
    solves: items.reduce((sum, p) => sum + p.solves, 0),
    ratingAverage: average(ratingTotal, ratingCount),
    solvedByViewer: solvedByViewer ? items.filter(p => p.solvedByViewer).length : null,
    items
  };
}

async function recentSolves (userId) {
  const rows = await PuzzleSolve.findAll({
    attributes: ['PuzzleId', 'bestSeconds', 'createdAt'],
    where: { UserId: userId },
    include: [{ model: Puzzle, attributes: ['id', 'type', 'name', 'names', 'width', 'height', 'difficulty'], where: { status: STATUS.PUBLISHED } }],
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    limit: RECENT_SOLVES
  });
  return rows.map(r => ({ puzzle: puzzleRef(r.Puzzle), bestSeconds: r.bestSeconds, solvedAt: r.createdAt }));
}

async function recentComments (userId) {
  const rows = await Comment.findAll({
    attributes: ['id', 'text', 'date', 'createdAt', 'PuzzleId'],
    where: { UserId: userId, held: false },
    include: [{ model: Puzzle, attributes: ['id', 'type', 'name', 'names', 'width', 'height', 'difficulty'], where: { status: STATUS.PUBLISHED } }],
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    limit: RECENT_COMMENTS
  });
  const ids = rows.map(c => c.id);
  const upvotes = ids.length
    ? await CommentUpvote.findAll({
      attributes: ['CommentId', [sequelize.fn('COUNT', sequelize.col('id')), 'n']],
      where: { CommentId: ids },
      group: ['CommentId'],
      raw: true
    })
    : [];
  const count = new Map(upvotes.map(u => [u.CommentId, Number(u.n)]));
  return rows.map(c => {
    const text = plainText(c.text);
    return {
      id: c.id,
      puzzle: puzzleRef(c.Puzzle),
      text: text.length > COMMENT_LENGTH ? `${text.slice(0, COMMENT_LENGTH)}…` : text,
      date: c.date || c.createdAt,
      upvotes: count.get(c.id) || 0
    };
  });
}

/** The Vitrine: pinned badges with their current tier and rarity, plus tier counts. */
async function vitrine (user) {
  const [rows, share] = await Promise.all([
    UserAchievement.findAll({ attributes: ['key', 'tier'], where: { UserId: user.id }, raw: true }),
    achievements.rarity()
  ]);
  const highest = {};
  const counts = [0, 0, 0];
  for (const r of rows) {
    const tier = Number(r.tier);
    highest[r.key] = Math.max(highest[r.key] || 0, tier);
    if (tier >= 1 && tier <= 3) counts[tier - 1]++;
  }
  const pinned = settingsOf(user).pinnedAchievements
    .filter(key => highest[key])
    .map(key => ({ key, tier: highest[key], share: share.shares[key]?.[highest[key] - 1] ?? null }));
  return { pinned, earned: rows.length, total: Object.keys(share.shares).length * 3, counts };
}

/** Rank per type among the players listed in the Bestenliste. */
async function leaderboardRanks (userId) {
  const [users, rows] = await Promise.all([
    User.findAll({ attributes: ['id', 'privacy'] }),
    PuzzleSolve.findAll({
      attributes: ['UserId', [sequelize.col('Puzzle.type'), 'type'], [sequelize.fn('COUNT', sequelize.col('PuzzleSolve.id')), 'count']],
      where: { UserId: { [Op.ne]: null } },
      include: [{ model: Puzzle, attributes: [] }],
      group: [sequelize.col('PuzzleSolve.UserId'), sequelize.col('Puzzle.type')],
      raw: true
    })
  ]);
  const shown = new Set(users.filter(onLeaderboard).map(u => u.id));
  return Object.fromEntries(PUZZLE_TYPES.map(type => {
    const r = S.rankOf(rows.filter(row => row.type === type && shown.has(row.UserId)), userId);
    return [type, r ? { rank: r.rank, players: r.players } : null];
  }));
}

const followerCount = userId => UserFollow.count({ where: { FollowedId: userId } });

/** Everything the comparison needs about one player. */
async function compareSide (userId) {
  const today = S.berlinDay(new Date());
  const [solves, gold] = await Promise.all([
    PuzzleSolve.findAll({
      attributes: ['PuzzleId', 'bestSeconds', 'createdAt', 'updatedAt'],
      where: { UserId: userId },
      include: [{ model: Puzzle, attributes: ['id', 'type', 'width', 'height', 'difficulty'] }],
      raw: true,
      nest: true
    }),
    UserAchievement.count({ where: { UserId: userId, tier: 3 } })
  ]);
  const solved = Object.fromEntries(PUZZLE_TYPES.map(type => [type, 0]));
  const shaped = solves.map(s => {
    if (s.Puzzle && solved[s.Puzzle.type] !== undefined) solved[s.Puzzle.type]++;
    return { ...s.Puzzle, PuzzleId: s.PuzzleId, bestSeconds: s.bestSeconds, setAt: s.updatedAt || s.createdAt, day: S.berlinDay(s.createdAt) };
  });
  return {
    solved,
    longestStreak: S.streakFromDays(shaped.map(s => s.day), today).longest,
    gold,
    records: new Map(S.computeRecords(shaped, []).map(r => [r.category, r])),
    times: new Map(shaped.filter(s => Number(s.bestSeconds) > 0).map(s => [s.PuzzleId, Number(s.bestSeconds)])),
    puzzleIds: new Set(shaped.map(s => s.PuzzleId))
  };
}

/**
 * A best time both players have: the record category in which they solved
 * the most puzzles together.
 */
function sharedBestTime (me, them) {
  let best = null;
  for (const category of S.CATEGORIES) {
    const a = me.records.get(category);
    const b = them.records.get(category);
    if (!a || !b) continue;
    const weight = a.count + b.count;
    if (!best || weight > best.weight) best = { category, me: a.best, them: b.best, weight };
  }
  return best && { category: best.category, me: best.me, them: best.them };
}

function sharedSolves (me, them) {
  let count = 0;
  let meFaster = 0;
  let themFaster = 0;
  for (const id of me.puzzleIds) {
    if (!them.puzzleIds.has(id)) continue;
    count++;
    const a = me.times.get(id);
    const b = them.times.get(id);
    if (a && b && a < b) meFaster++;
    if (a && b && b < a) themFaster++;
  }
  return { count, meFaster, themFaster };
}

const userSummary = u => (u ? { id: u.id, username: u.username, avatar: settingsOf(u).avatar } : null);

module.exports = {
  async show (req, res) {
    try {
      const id = userIdParam(req);
      const user = id && await User.findByPk(id, { attributes: PROFILE_ATTRIBUTES });
      if (!user) {
        return sendError(res, 404, 'USER_NOT_FOUND');
      }
      const viewer = await optionalUser(req);
      // The owner's preview: privacy as for a guest.
      const privacyViewer = req.query.view === 'public' && viewer && viewer.id === user.id ? null : viewer;
      const visible = {
        stats: canSee(privacyViewer, user, 'stats'),
        solves: canSee(privacyViewer, user, 'solves')
      };
      visible.ranks = visible.stats && (onLeaderboard(user) || Boolean(privacyViewer && (privacyViewer.id === user.id || isAdmin(privacyViewer))));
      const [stats, level, puzzles, solves, comments, shelf, ranks, followers, following] = await Promise.all([
        userStats(user.id),
        achievements.levelOfUser(user.id),
        createdPuzzles(user, viewer),
        visible.solves ? recentSolves(user.id) : null,
        recentComments(user.id),
        vitrine(user),
        visible.ranks ? leaderboardRanks(user.id) : null,
        followerCount(user.id),
        viewer && viewer.id !== user.id
          ? UserFollow.count({ where: { FollowerId: viewer.id, FollowedId: user.id } }).then(Boolean)
          : null
      ]);
      res.send({
        ...publicUser(user),
        stats,
        level: level.level,
        followers,
        following,
        puzzles,
        recentSolves: solves,
        comments,
        vitrine: shelf,
        ranks,
        visible
      });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'USER_NOT_FOUND');
    }
  },

  // GET /users/:userId/compare - { me, them, solved: { me, them },
  // bestTime: { category, me, them } | null, longestStreak, gold,
  // shared: { count, meFaster, themFaster } | null }. Needs the other
  // player's `stats` flag; shared solves also their `solves` flag.
  async compare (req, res) {
    try {
      const id = userIdParam(req);
      const them = id && await User.findByPk(id, { attributes: ['id', 'username', 'role', 'avatar', 'privacy'] });
      if (!them) {
        return sendError(res, 404, 'USER_NOT_FOUND');
      }
      if (them.id === req.user.id) {
        return sendError(res, 400, 'COMPARE_SELF');
      }
      if (!canSee(req.user, them, 'stats')) {
        return sendError(res, 403, 'FORBIDDEN');
      }
      const [a, b] = await Promise.all([compareSide(req.user.id), compareSide(them.id)]);
      res.send({
        me: userSummary(req.user),
        them: userSummary(them),
        solved: { me: a.solved, them: b.solved },
        bestTime: sharedBestTime(a, b),
        longestStreak: { me: a.longestStreak, them: b.longestStreak },
        gold: { me: a.gold, them: b.gold },
        shared: canSee(req.user, them, 'solves') ? sharedSolves(a, b) : null
      });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'USER_STATS_FAILED');
    }
  },

  // POST /users/:userId/follow -> { following: true, followers }
  async follow (req, res) {
    try {
      const id = userIdParam(req);
      const followed = id && await User.findByPk(id, { attributes: ['id'] });
      if (!followed) {
        return sendError(res, 404, 'USER_NOT_FOUND');
      }
      if (followed.id === req.user.id) {
        return sendError(res, 400, 'FOLLOW_SELF');
      }
      await UserFollow.findOrCreate({ where: { FollowerId: req.user.id, FollowedId: followed.id } });
      res.send({ following: true, followers: await followerCount(followed.id) });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'FOLLOW_FAILED');
    }
  },

  // DELETE /users/:userId/follow -> { following: false, followers }
  async unfollow (req, res) {
    try {
      const id = userIdParam(req);
      if (!id) {
        return sendError(res, 404, 'USER_NOT_FOUND');
      }
      await UserFollow.destroy({ where: { FollowerId: req.user.id, FollowedId: id } });
      res.send({ following: false, followers: await followerCount(id) });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'FOLLOW_FAILED');
    }
  },

  // GET /users/:userId/followers - [{ id, username, avatar, since }], newest
  // first. The user themself and Admins only (owner decision 2026-11-28).
  async followers (req, res) {
    try {
      const id = userIdParam(req);
      if (!id || (id !== req.user.id && !isAdmin(req.user))) {
        return sendError(res, 403, 'FORBIDDEN');
      }
      const rows = await UserFollow.findAll({
        where: { FollowedId: id },
        include: [{ model: User, as: 'Follower', attributes: ['id', 'username', 'avatar'] }],
        order: [['createdAt', 'DESC'], ['id', 'DESC']]
      });
      res.send(rows.filter(r => r.Follower).map(r => ({ ...userSummary(r.Follower), since: r.createdAt })));
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'FOLLOW_FAILED');
    }
  },

  // GET /users/me/following - [{ id, username, avatar, since }]
  async following (req, res) {
    try {
      const rows = await UserFollow.findAll({
        where: { FollowerId: req.user.id },
        include: [{ model: User, as: 'Followed', attributes: ['id', 'username', 'avatar'] }],
        order: [['createdAt', 'DESC'], ['id', 'DESC']]
      });
      res.send(rows.filter(r => r.Followed).map(r => ({ ...userSummary(r.Followed), since: r.createdAt })));
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'FOLLOW_FAILED');
    }
  },

  // POST /users/:userId/report - { reason: 'username'|'bio'|'other', text? }.
  // One open report per reporter and profile (409 REPORT_EXISTS).
  async report (req, res) {
    try {
      const id = userIdParam(req);
      const reported = id && await User.findByPk(id, { attributes: ['id'] });
      if (!reported) {
        return sendError(res, 404, 'USER_NOT_FOUND');
      }
      if (reported.id === req.user.id) {
        return sendError(res, 400, 'REPORT_SELF');
      }
      const { reason } = req.body || {};
      const rawText = req.body && req.body.text;
      if (!UserReport.REASONS.includes(reason) || (rawText != null && typeof rawText !== 'string') ||
        (typeof rawText === 'string' && rawText.trim().length > REPORT_TEXT_MAX)) {
        return sendError(res, 400, 'REPORT_INVALID');
      }
      const open = await UserReport.count({ where: { UserId: reported.id, ReporterId: req.user.id, status: 'open' } });
      if (open) {
        return sendError(res, 409, 'REPORT_EXISTS');
      }
      const text = typeof rawText === 'string' && rawText.trim() ? rawText.trim() : null;
      const row = await UserReport.create({ UserId: reported.id, ReporterId: req.user.id, reason, text });
      res.status(201).send({ id: row.id, reported: true });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'REPORT_FAILED');
    }
  },

  // Exported for tests.
  sharedBestTime,
  sharedSolves
};
