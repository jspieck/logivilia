const { Op } = require('sequelize');
const {
  User, Puzzle, PuzzleSolve, PuzzleRating, PuzzleProgress, PuzzleDraft, Comment, CommentUpvote, UserSession, UserAchievement,
  UserFollow, UserReport, CommentReport, AdminAction, TutorialProgress, StoryProgress, sequelize
} = require('../models');
const { PUZZLE_TYPES } = require('../puzzles');
const { ownUser } = require('../utils/userView');
const { sendError } = require('../utils/apiError');
const { STATUS } = require('../utils/puzzleStatus');
const { validatePatch, ACHIEVEMENT_FIELDS } = require('../utils/userSettings');
const achievements = require('../utils/achievements');

function emptyCounts () {
  return Object.fromEntries(PUZZLE_TYPES.map(type => [type, 0]));
}

/**
 * Solved and created puzzles per type for one user.
 * @returns {Promise<import('@logivilia/shared').UserStats>}
 */
async function userStats (userId) {
  const solvedRows = await PuzzleSolve.findAll({
    attributes: [[sequelize.col('Puzzle.type'), 'type'], [sequelize.fn('COUNT', sequelize.col('PuzzleSolve.id')), 'count']],
    include: [{ model: Puzzle, attributes: [] }],
    where: { UserId: userId },
    group: ['Puzzle.type'],
    raw: true
  });
  // Public numbers: puzzles still in review do not count yet.
  const createdRows = await Puzzle.findAll({
    attributes: ['type', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
    where: { UserId: userId, status: STATUS.PUBLISHED },
    group: ['type'],
    raw: true
  });
  const solved = emptyCounts();
  const created = emptyCounts();
  for (const row of solvedRows) solved[row.type] = Number(row.count);
  for (const row of createdRows) created[row.type] = Number(row.count);
  return { solved, created };
}

const isOwnAccount = req => String(req.params.userId) === String(req.user.id);

/** Everything stored about a user, for the data export (GDPR Art. 15/20). */
async function exportUser (user) {
  const UserId = user.id;
  const puzzleRef = { model: Puzzle, attributes: ['id', 'type', 'name'] };
  const followRef = as => ({ model: User, as, attributes: ['id', 'username'] });
  const [solves, ratings, comments, upvotes, puzzles, progress, drafts, sessions, tiers, level, following, followers, reports, lessons, storyRows] = await Promise.all([
    PuzzleSolve.findAll({ where: { UserId }, include: [puzzleRef], order: [['id', 'ASC']] }),
    PuzzleRating.findAll({ where: { UserId }, include: [puzzleRef], order: [['id', 'ASC']] }),
    Comment.findAll({ where: { UserId }, order: [['id', 'ASC']] }),
    CommentUpvote.findAll({ where: { UserId }, order: [['id', 'ASC']] }),
    Puzzle.findAll({
      where: { UserId },
      attributes: ['id', 'type', 'name', 'difficulty', 'date', 'author', 'status', 'reviewNote', 'createdAt'],
      order: [['id', 'ASC']]
    }),
    PuzzleProgress.findAll({ where: { UserId }, include: [puzzleRef], order: [['id', 'ASC']] }),
    PuzzleDraft.findAll({ where: { UserId }, order: [['id', 'ASC']] }),
    UserSession.findAll({ where: { UserId }, order: [['createdAt', 'ASC']] }),
    UserAchievement.findAll({ where: { UserId }, order: [['reachedAt', 'ASC'], ['id', 'ASC']] }),
    achievements.levelOfUser(UserId),
    UserFollow.findAll({ where: { FollowerId: UserId }, include: [followRef('Followed')], order: [['id', 'ASC']] }),
    UserFollow.findAll({ where: { FollowedId: UserId }, include: [followRef('Follower')], order: [['id', 'ASC']] }),
    UserReport.findAll({ where: { ReporterId: UserId }, order: [['id', 'ASC']] }),
    TutorialProgress.findAll({ where: { UserId }, order: [['doneAt', 'ASC'], ['id', 'ASC']] }),
    StoryProgress.findAll({ where: { UserId }, order: [['id', 'ASC']] })
  ]);
  const person = u => (u ? { id: u.id, username: u.username } : null);
  const puzzleOf = row => row.Puzzle
    ? { id: row.Puzzle.id, type: row.Puzzle.type, name: row.Puzzle.name }
    : { id: row.PuzzleId };
  return {
    exportedAt: new Date().toISOString(),
    // ownUser includes avatar, header colour, title, favourite type and the
    // privacy, preferences and notifications settings.
    account: { ...ownUser(user), createdAt: user.createdAt, updatedAt: user.updatedAt },
    devices: sessions.map(row => ({
      browser: row.browser, os: row.os, device: row.device,
      signedInAt: row.createdAt, lastSeenAt: row.lastSeenAt, expiresAt: row.expiresAt
    })),
    solves: solves.map(row => ({ puzzle: puzzleOf(row), solvedAt: row.createdAt, bestSeconds: row.bestSeconds })),
    savedGames: progress.map(row => ({ puzzle: puzzleOf(row), state: row.state, savedAt: row.updatedAt })),
    ratings: ratings.map(row => ({ puzzle: puzzleOf(row), rating: row.rating, ratedAt: row.updatedAt })),
    comments: comments.map(row => ({ id: row.id, puzzleId: row.PuzzleId, replyTo: row.replyId, text: row.text, date: row.date })),
    commentUpvotes: upvotes.map(row => ({ commentId: row.CommentId, date: row.createdAt })),
    createdPuzzles: puzzles.map(row => row.toJSON()),
    drafts: drafts.map(row => ({ id: row.id, type: row.type, name: row.name, state: row.state, savedAt: row.updatedAt })),
    // Reached tiers (1 = Bronze, 2 = Silber, 3 = Gold) and the XP / level
    // they give; the Vitrine is account.pinnedAchievements.
    achievements: tiers.map(row => ({ key: row.key, tier: row.tier, reachedAt: row.reachedAt })),
    level: { level: level.level, xp: level.xp, fromAchievements: level.fromTiers, fromSolves: level.fromSolves, fromStory: level.fromStory },
    // Finished tutorial lessons ("Lernen").
    tutorialLessons: lessons.map(row => ({ lesson: row.lessonKey, doneAt: row.doneAt })),
    // Story cases ("Fälle"): progress per case, solved date and stars.
    storyCases: storyRows.map(row => ({ case: row.caseKey, state: row.state, solvedAt: row.solvedAt, stars: row.stars, savedAt: row.updatedAt })),
    // Whom the user follows, who follows them, and the profiles they
    // reported (reports about the user are not included: they would name
    // the reporter's reason before an Admin looked at it).
    following: following.map(row => ({ user: person(row.Followed), since: row.createdAt })),
    followers: followers.map(row => ({ user: person(row.Follower), since: row.createdAt })),
    reports: reports.map(row => ({
      reportedUserId: row.UserId, reason: row.reason, text: row.text, status: row.status, reportedAt: row.createdAt
    }))
  };
}

module.exports = {
  // GET /users/:userId is the public profile: controllers/ProfileController.js.
  userStats,
  // GET /users/:userId/export - own account only; everything stored about
  // the user, as JSON.
  async exportData (req, res) {
    try {
      if (!isOwnAccount(req)) {
        return sendError(res, 403, 'FORBIDDEN');
      }
      res.set('Content-Disposition', `attachment; filename="logivilia-${req.user.id}.json"`);
      res.send(await exportUser(req.user));
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'USER_EXPORT_FAILED');
    }
  },
  // DELETE /users/:userId - own account only, body { password }. Deletes the
  // account with its solves, ratings, comments, upvotes, follows and reports. Published
  // puzzles stay (other players solved and rated them) but lose the link to
  // the account, and the author name if it was the username. Drafts and
  // puzzles that were never published are deleted.
  async destroy (req, res) {
    try {
      if (!isOwnAccount(req)) {
        return sendError(res, 403, 'FORBIDDEN');
      }
      const password = req.body && req.body.password;
      if (typeof password !== 'string' || !await req.user.comparePassword(password)) {
        return sendError(res, 403, 'AUTH_INVALID_CREDENTIALS');
      }
      const user = req.user;
      const UserId = user.id;
      await sequelize.transaction(async transaction => {
        const commentIds = (await Comment.findAll({ where: { UserId }, attributes: ['id'], transaction, raw: true }))
          .map(c => c.id);
        // Upvotes by the user, and other users' upvotes on the user's comments.
        await CommentUpvote.destroy({
          where: { [Op.or]: [{ UserId }, ...(commentIds.length ? [{ CommentId: commentIds }] : [])] },
          transaction
        });
        await Comment.destroy({ where: { UserId }, transaction });
        await PuzzleRating.destroy({ where: { UserId }, transaction });
        await PuzzleSolve.destroy({ where: { UserId }, transaction });
        await PuzzleProgress.destroy({ where: { UserId }, transaction });
        await PuzzleDraft.destroy({ where: { UserId }, transaction });
        await UserSession.destroy({ where: { UserId }, transaction });
        await UserAchievement.destroy({ where: { UserId }, transaction });
        await TutorialProgress.destroy({ where: { UserId }, transaction });
        await StoryProgress.destroy({ where: { UserId }, transaction });
        // Follows both ways, reports by and about the user. Reports an
        // Admin handled keep no link to a deleted Admin (HandledById).
        await UserFollow.destroy({ where: { [Op.or]: [{ FollowerId: UserId }, { FollowedId: UserId }] }, transaction });
        await UserReport.destroy({ where: { [Op.or]: [{ ReporterId: UserId }, { UserId }] }, transaction });
        await UserReport.update({ HandledById: null }, { where: { HandledById: UserId }, transaction });
        // Comment reports: those by the user go; those about the user's
        // comments stay (with their copied text) but lose the link.
        await CommentReport.destroy({ where: { ReporterId: UserId }, transaction });
        if (commentIds.length) {
          await CommentReport.update({ CommentId: null }, { where: { CommentId: commentIds }, transaction });
        }
        await CommentReport.update({ UserId: null }, { where: { UserId }, transaction });
        await CommentReport.update({ HandledById: null }, { where: { HandledById: UserId }, transaction });
        // The audit log keeps an Admin's actions, without the link.
        await AdminAction.update({ AdminId: null }, { where: { AdminId: UserId }, transaction });
        // Puzzles nobody else could see yet go with the account. Solves of
        // them are never recorded, but an Admin's saved game, rating or a
        // comment may refer to them.
        const unpublished = (await Puzzle.findAll({
          where: { UserId, status: { [Op.ne]: STATUS.PUBLISHED } }, attributes: ['id'], transaction, raw: true
        })).map(p => p.id);
        if (unpublished.length) {
          const where = { PuzzleId: unpublished };
          await PuzzleProgress.destroy({ where, transaction });
          await PuzzleRating.destroy({ where, transaction });
          await PuzzleSolve.destroy({ where, transaction });
          await Puzzle.destroy({ where: { id: unpublished }, transaction });
        }
        await Puzzle.update({ author: null }, { where: { UserId, author: user.username }, transaction });
        await Puzzle.update({ UserId: null }, { where: { UserId }, transaction });
        await user.destroy({ transaction });
      });
      res.send({ deleted: true });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'USER_DELETE_FAILED');
    }
  },
  // PATCH /users/:userId - own account only. Profile fields and settings;
  // see utils/userSettings.js for what is allowed. privacy, preferences and
  // notifications may be partial objects. Answers with the whole own user.
  async update (req, res) {
    try {
      // Users can only edit their own profile.
      if (!isOwnAccount(req)) {
        return sendError(res, 403, 'FORBIDDEN');
      }
      const user = req.user;
      // Titles and the Vitrine depend on the reached tiers.
      const needsTiers = req.body && typeof req.body === 'object' && ACHIEVEMENT_FIELDS.some(f => f in req.body);
      const context = needsTiers ? await achievements.unlocked(user.id) : {};
      const { changes, error } = validatePatch(req.body, user, { unlockedTitles: context.titles, reachedKeys: context.keys });
      if (error) {
        return sendError(res, 400, 'VALIDATION_SETTING', { field: error });
      }
      Object.assign(user, changes);
      await user.save();
      res.send({ success: true, user: ownUser(user) });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'USER_UPDATE_FAILED');
    }
  },
  // GET /users/:userId/solved?type=nonogram - IDs of the puzzles the user
  // solved (of one type, or all). Public, like the counts on the profile.
  async solved (req, res) {
    try {
      const { type } = req.query;
      const solves = await PuzzleSolve.findAll({
        attributes: ['PuzzleId'],
        where: { UserId: parseInt(req.params.userId, 10) || 0 },
        include: [{ model: Puzzle, attributes: [], where: type ? { type: String(type) } : undefined }],
        raw: true
      });
      res.send(solves.map(solve => solve.PuzzleId));
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'USER_NOT_FOUND');
    }
  }
};
