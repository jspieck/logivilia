// Moderation toolkit (audit B10), Admin only:
//
//   GET    /admin/comment-reports?status=open|handled   reported comments
//   POST   /admin/comment-reports/:reportId/handled     { resolution: 'keep'|'delete' }
//   GET    /admin/comments/held                         comments held by the word filter
//   POST   /admin/comments/:commentId/release           make a held comment visible
//   DELETE /admin/comments/:commentId                   delete any comment
//   GET    /admin/users?q=                              find users (with sanctions)
//   GET    /admin/users/:userId                         one user's sanctions and history
//   POST   /admin/users/:userId/sanctions               { kind, reason, days? }
//   DELETE /admin/users/:userId/sanctions/:kind         lift a sanction
//   GET    /admin/filter-words, POST { word }, DELETE /admin/filter-words/:wordId
//   GET    /admin/audit?before=&action=&limit=          the audit log, newest first
//   GET    /admin/review/:puzzleId/assistant            review assistant report
//
// Every change is written to the audit log (utils/auditLog.js).

const { Op } = require('sequelize');
const { sequelize, AdminAction, Comment, CommentReport, CommentUpvote, FilterWord, Puzzle, User, UserReport } = require('../models');
const { sendError } = require('../utils/apiError');
const { ADMIN_ROLE, STATUS } = require('../utils/puzzleStatus');
const { logAdminAction, ACTIONS } = require('../utils/auditLog');
const { SANCTIONS, MAX_MUTE_DAYS, MAX_REASON_LENGTH, moderationOf } = require('../utils/moderation');
const { parseWord, clearCache, checkComment } = require('../utils/wordFilter');
const { notifyOfComment } = require('../utils/commentMails');
const { puzzleData } = require('../utils/puzzleView');
const solvableCheck = require('../utils/solvableCheck');

const DAY = 24 * 60 * 60 * 1000;
const MAX_DUPLICATES = 5;
const DUPLICATE_THRESHOLD = 0.9;
const LOGICAL_DUPLICATE_THRESHOLD = 0.5;

let reviewReport = null;
const loadReviewReport = async () => {
  reviewReport = reviewReport || await import('../../shared/puzzles/reviewReport.js');
  return reviewReport;
};

const person = u => (u ? { id: u.id, username: u.username } : null);
const idParam = value => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};
const decode = text => {
  try { return decodeURIComponent(String(text || '')); } catch { return String(text || ''); }
};

function adminOnly (handler, failCode = 'MODERATION_FAILED') {
  return async (req, res) => {
    if (!req.user || req.user.role !== ADMIN_ROLE) {
      return sendError(res, 403, 'FORBIDDEN');
    }
    try {
      await handler(req, res);
    } catch (err) {
      if (err instanceof solvableCheck.QueueFullError) {
        return sendError(res, 429, 'RATE_LIMITED');
      }
      console.error(err);
      sendError(res, 500, failCode);
    }
  };
}

/** Deletes a comment with its upvotes; replies stay. */
async function removeComment (comment, transaction) {
  await CommentUpvote.destroy({ where: { CommentId: comment.id }, transaction });
  await comment.destroy({ transaction });
}

/** A user as the moderation views show them. */
const userView = u => ({ ...person(u), role: u.role, joined: u.joined || u.createdAt, moderation: moderationOf(u) });

const USER_ATTRIBUTES = ['id', 'username', 'role', 'joined', 'createdAt', 'mutedUntil', 'muteReason',
  'publishBlocked', 'publishBlockReason', 'lockedAt', 'lockReason'];

module.exports = {
  commentReports: adminOnly(async (req, res) => {
    const status = req.query.status === 'handled' ? 'handled' : 'open';
    const rows = await CommentReport.findAll({
      where: { status },
      include: [
        { model: User, as: 'Author', attributes: USER_ATTRIBUTES },
        { model: User, as: 'Reporter', attributes: ['id', 'username'] },
        { model: User, as: 'HandledBy', attributes: ['id', 'username'] },
        { model: Puzzle, attributes: ['id', 'type', 'name'] }
      ],
      order: status === 'open' ? [['createdAt', 'ASC'], ['id', 'ASC']] : [['handledAt', 'DESC'], ['id', 'DESC']],
      limit: 100
    });
    res.send(rows.map(r => ({
      id: r.id,
      commentId: r.CommentId,
      reason: r.reason,
      text: r.text,
      commentText: decode(r.commentText),
      status: r.status,
      resolution: r.resolution,
      createdAt: r.createdAt,
      handledAt: r.handledAt,
      puzzle: r.Puzzle ? { id: r.Puzzle.id, type: r.Puzzle.type, name: r.Puzzle.name } : null,
      author: r.Author ? userView(r.Author) : null,
      reporter: person(r.Reporter),
      handledBy: person(r.HandledBy)
    })));
  }, 'REPORT_FAILED'),

  // Handling one report handles every open report of the same comment.
  handleCommentReport: adminOnly(async (req, res) => {
    const id = idParam(req.params.reportId);
    const report = id && await CommentReport.findByPk(id);
    if (!report) {
      return sendError(res, 404, 'REPORT_NOT_FOUND');
    }
    const resolution = req.body && req.body.resolution;
    if (resolution !== 'keep' && resolution !== 'delete') {
      return sendError(res, 400, 'REPORT_INVALID');
    }
    if (report.status === 'handled') {
      return res.send({ id: report.id, status: report.status, resolution: report.resolution });
    }
    const handled = { status: 'handled', resolution, handledAt: new Date(), HandledById: req.user.id };
    // Reports first: deleting the comment clears their CommentId.
    await sequelize.transaction(async transaction => {
      const where = report.CommentId ? { CommentId: report.CommentId, status: 'open' } : { id: report.id };
      await CommentReport.update(handled, { where, transaction });
      if (resolution === 'delete' && report.CommentId) {
        const comment = await Comment.findByPk(report.CommentId, { transaction });
        if (comment) await removeComment(comment, transaction);
      }
    });
    await logAdminAction(req.user, 'commentReport.handle', { type: 'commentReport', id: report.id }, {
      resolution, commentId: report.CommentId, authorId: report.UserId, reason: report.reason,
      ...(resolution === 'delete' ? { text: decode(report.commentText).slice(0, 300) } : {})
    });
    res.send({ id: report.id, status: 'handled', resolution });
  }, 'REPORT_FAILED'),

  heldComments: adminOnly(async (req, res) => {
    const rows = await Comment.findAll({
      where: { held: true },
      include: [
        { model: User, attributes: USER_ATTRIBUTES },
        { model: Puzzle, attributes: ['id', 'type', 'name'] }
      ],
      order: [['createdAt', 'ASC'], ['id', 'ASC']],
      limit: 100
    });
    const result = [];
    for (const c of rows) {
      result.push({
        id: c.id,
        text: decode(c.text),
        words: await checkComment(c.text),
        createdAt: c.createdAt,
        replyId: c.replyId,
        puzzle: c.Puzzle ? { id: c.Puzzle.id, type: c.Puzzle.type, name: c.Puzzle.name } : null,
        author: c.User ? userView(c.User) : null
      });
    }
    res.send(result);
  }),

  releaseComment: adminOnly(async (req, res) => {
    const id = idParam(req.params.commentId);
    const comment = id && await Comment.findByPk(id);
    if (!comment) {
      return sendError(res, 404, 'COMMENT_NOT_FOUND');
    }
    if (comment.held) {
      await comment.update({ held: false });
      await logAdminAction(req.user, 'comment.release', { type: 'comment', id: comment.id },
        { authorId: comment.UserId, puzzleId: comment.PuzzleId });
      // The e-mails that were held back with it.
      const [puzzle, author] = await Promise.all([
        Puzzle.findByPk(comment.PuzzleId, { attributes: ['id', 'status', 'name', 'UserId', 'commentMailAt'] }),
        User.findByPk(comment.UserId)
      ]);
      if (puzzle && author && puzzle.status === STATUS.PUBLISHED) notifyOfComment(comment, puzzle, author);
    }
    res.send({ id: comment.id, held: false });
  }),

  deleteComment: adminOnly(async (req, res) => {
    const id = idParam(req.params.commentId);
    const comment = id && await Comment.findByPk(id);
    if (!comment) {
      return sendError(res, 404, 'COMMENT_NOT_FOUND');
    }
    const details = { authorId: comment.UserId, puzzleId: comment.PuzzleId, held: Boolean(comment.held), text: decode(comment.text).slice(0, 300) };
    // Reports first: deleting the comment clears their CommentId.
    await sequelize.transaction(async transaction => {
      await CommentReport.update(
        { status: 'handled', resolution: 'delete', handledAt: new Date(), HandledById: req.user.id },
        { where: { CommentId: id, status: 'open' }, transaction });
      await removeComment(comment, transaction);
    });
    await logAdminAction(req.user, 'comment.delete', { type: 'comment', id }, details);
    res.send({ id, deleted: true });
  }, 'COMMENT_DELETE_FAILED'),

  // ?q= part of a username; without q, the users with a sanction in force.
  users: adminOnly(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 50) : '';
    const where = q
      ? { username: { [Op.like]: `%${q}%` } }
      : { [Op.or]: [{ mutedUntil: { [Op.gt]: new Date() } }, { publishBlocked: true }, { lockedAt: { [Op.ne]: null } }] };
    const rows = await User.findAll({ attributes: USER_ATTRIBUTES, where, order: [['username', 'ASC']], limit: 30 });
    res.send(rows.map(userView));
  }),

  user: adminOnly(async (req, res) => {
    const id = idParam(req.params.userId);
    const user = id && await User.findByPk(id, { attributes: USER_ATTRIBUTES });
    if (!user) {
      return sendError(res, 404, 'USER_NOT_FOUND');
    }
    const [profileReports, commentReports, comments, heldComments, history] = await Promise.all([
      UserReport.count({ where: { UserId: id } }),
      CommentReport.count({ where: { UserId: id } }),
      Comment.count({ where: { UserId: id } }),
      Comment.count({ where: { UserId: id, held: true } }),
      AdminAction.findAll({
        where: { targetType: 'user', targetId: id },
        include: [{ model: User, as: 'Admin', attributes: ['id', 'username'] }],
        order: [['createdAt', 'DESC'], ['id', 'DESC']],
        limit: 20
      })
    ]);
    res.send({
      ...userView(user),
      counts: { profileReports, commentReports, comments, heldComments },
      history: history.map(a => ({ id: a.id, action: a.action, details: a.details, createdAt: a.createdAt, admin: person(a.Admin) }))
    });
  }),

  // { kind: 'mute' | 'blockPublish' | 'lock', reason, days? (mute: 1-365) }
  sanction: adminOnly(async (req, res) => {
    const id = idParam(req.params.userId);
    const user = id && await User.findByPk(id);
    if (!user) {
      return sendError(res, 404, 'USER_NOT_FOUND');
    }
    const { kind, days } = req.body || {};
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (!SANCTIONS.includes(kind) || !reason || reason.length > MAX_REASON_LENGTH ||
      (kind === 'mute' && !(Number.isInteger(days) && days >= 1 && days <= MAX_MUTE_DAYS))) {
      return sendError(res, 400, 'SANCTION_INVALID');
    }
    if (user.role === ADMIN_ROLE) {
      return sendError(res, 403, 'FORBIDDEN');
    }
    const changes = {
      mute: { mutedUntil: new Date(Date.now() + days * DAY), muteReason: reason },
      blockPublish: { publishBlocked: true, publishBlockReason: reason },
      lock: { lockedAt: new Date(), lockReason: reason }
    }[kind];
    await user.update(changes);
    await logAdminAction(req.user, `user.${kind}`, { type: 'user', id: user.id },
      { username: user.username, reason, ...(kind === 'mute' ? { days, until: changes.mutedUntil.toISOString() } : {}) });
    res.send(userView(user));
  }),

  lift: adminOnly(async (req, res) => {
    const id = idParam(req.params.userId);
    const user = id && await User.findByPk(id);
    if (!user) {
      return sendError(res, 404, 'USER_NOT_FOUND');
    }
    const kind = req.params.kind;
    if (!SANCTIONS.includes(kind)) {
      return sendError(res, 400, 'SANCTION_INVALID');
    }
    const changes = {
      mute: { mutedUntil: null, muteReason: null },
      blockPublish: { publishBlocked: false, publishBlockReason: null },
      lock: { lockedAt: null, lockReason: null }
    }[kind];
    const action = { mute: 'user.unmute', blockPublish: 'user.unblockPublish', lock: 'user.unlock' }[kind];
    await user.update(changes);
    await logAdminAction(req.user, action, { type: 'user', id: user.id }, { username: user.username });
    res.send(userView(user));
  }),

  filterWords: adminOnly(async (req, res) => {
    const rows = await FilterWord.findAll({ attributes: ['id', 'word', 'createdAt'], order: [['word', 'ASC']] });
    res.send(rows.map(r => ({ id: r.id, word: r.word, createdAt: r.createdAt })));
  }),

  addFilterWord: adminOnly(async (req, res) => {
    const parsed = parseWord(req.body && req.body.word);
    if (!parsed) {
      return sendError(res, 400, 'FILTER_WORD_INVALID');
    }
    const [row, created] = await FilterWord.findOrCreate({ where: { word: parsed.word } });
    clearCache();
    if (created) {
      await logAdminAction(req.user, 'filter.add', { type: 'filterWord', id: row.id }, { word: row.word });
    }
    res.status(created ? 201 : 200).send({ id: row.id, word: row.word, createdAt: row.createdAt });
  }),

  removeFilterWord: adminOnly(async (req, res) => {
    const id = idParam(req.params.wordId);
    const row = id && await FilterWord.findByPk(id);
    if (row) {
      await row.destroy();
      clearCache();
      await logAdminAction(req.user, 'filter.remove', { type: 'filterWord', id }, { word: row.word });
    }
    res.send({ id, deleted: true });
  }),

  // ?before=<id> pages back, ?action= filters, ?limit= (max 200).
  audit: adminOnly(async (req, res) => {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);
    const where = {};
    const before = idParam(req.query.before);
    if (before) where.id = { [Op.lt]: before };
    if (typeof req.query.action === 'string' && ACTIONS.includes(req.query.action)) where.action = req.query.action;
    else if (typeof req.query.action === 'string' && /^[a-zA-Z]+$/.test(req.query.action)) where.action = { [Op.like]: `${req.query.action}.%` };
    const rows = await AdminAction.findAll({
      where,
      include: [{ model: User, as: 'Admin', attributes: ['id', 'username'] }],
      order: [['id', 'DESC']],
      limit: limit + 1
    });
    res.send({
      actions: rows.slice(0, limit).map(a => ({
        id: a.id,
        action: a.action,
        targetType: a.targetType,
        targetId: a.targetId,
        details: a.details,
        createdAt: a.createdAt,
        admin: person(a.Admin)
      })),
      more: rows.length > limit
    });
  }),

  // -> { solver, duplicates: [{ id, name, type, status, score, kind }], text? }
  // kind: 'samePicture' | 'mirroredPicture' | 'similarPicture' | 'sameClues' | 'similarClues'
  assistant: adminOnly(async (req, res) => {
    const id = idParam(req.params.puzzleId);
    const puzzle = id && await Puzzle.findByPk(id);
    if (!puzzle) {
      return sendError(res, 404, 'PUZZLE_NOT_FOUND');
    }
    const report = await loadReviewReport();
    const data = puzzleData(puzzle);
    const solver = await solvableCheck.solverReport(puzzle.type, data);

    // Near-duplicates among every other puzzle of the type (of the same size
    // for pictures; lists are filtered in SQL by the copied columns).
    const where = { type: puzzle.type, id: { [Op.ne]: puzzle.id } };
    const picture = report.pictureOf(puzzle.type, data);
    if (picture) Object.assign(where, { width: puzzle.width, height: puzzle.height });
    const others = await Puzzle.findAll({ attributes: ['id', 'type', 'name', 'status', 'data', 'UserId', 'width', 'height'], where });
    const duplicates = [];
    for (const other of others) {
      const otherData = puzzleData(other);
      if (picture) {
        const otherPicture = report.pictureOf(other.type, otherData);
        if (!otherPicture) continue;
        const { score, mirrored } = report.pictureSimilarity(picture, otherPicture);
        if (score >= DUPLICATE_THRESHOLD) {
          const kind = score === 1 ? (mirrored ? 'mirroredPicture' : 'samePicture') : 'similarPicture';
          duplicates.push({ id: other.id, name: other.name, type: other.type, status: other.status, score, kind });
        }
      } else if (puzzle.type === 'logical') {
        const { score, clues } = report.logicalSimilarity(data, otherData);
        if (score >= LOGICAL_DUPLICATE_THRESHOLD) {
          duplicates.push({ id: other.id, name: other.name, type: other.type, status: other.status, score, kind: clues === 1 ? 'sameClues' : 'similarClues' });
        }
      }
    }
    duplicates.sort((a, b) => b.score - a.score || a.id - b.id);

    res.send({
      solver,
      authorDifficulty: puzzle.difficulty,
      duplicates: duplicates.slice(0, MAX_DUPLICATES).map(d => ({ ...d, score: Math.round(d.score * 100) / 100 })),
      text: puzzle.type === 'logical' ? report.logicalTextReport(data, puzzle.name) : null
    });
  }, 'PUZZLE_FETCH_FAILED')
};
