const {Comment, CommentReport, CommentUpvote, User, Puzzle} = require('../models');
const { sendError } = require('../utils/apiError');
const { STATUS } = require('../utils/puzzleStatus');
const { notifyOfComment } = require('../utils/commentMails');
const { isMuted } = require('../utils/moderation');
const { checkComment } = require('../utils/wordFilter');

const REPORT_TEXT_MAX = 500;

module.exports = {
  async index (req, res) {
    try {
      const comments = await Comment.findAll({
        include: [{
          model: User,
          attributes: ['id', 'username', 'role', 'avatar']
        }, {
          model: CommentUpvote,
          attributes: ['id', 'UserId']
        }],
        // Held comments wait for an Admin (utils/wordFilter.js).
        where: {
          PuzzleId: parseInt(req.params.puzzleId, 10) || 0,
          held: false
        },
        order: [['id', 'ASC']],
        attributes: [
          'id', 'PuzzleId', 'replyId', 'text', 'date',
          'createdAt', 'updatedAt', 'UserId'
        ]
      })
      // Count upvotes in JS: grouping by the upvote id (as before) produced
      // one row per upvote and a count of at most 1.
      res.send(comments.map(comment => {
        const json = comment.toJSON()
        json.upvotes = json.CommentUpvotes ? json.CommentUpvotes.length : 0
        return json
      }))
    } catch (err) {
      console.error(err)
      sendError(res, 500, 'COMMENT_LIST_FAILED')
    }
  },
  async post (req, res) {
    try {
      const UserId = req.user.id;
      // Muted by an Admin (utils/moderation.js): the user sees until when and why.
      if (isMuted(req.user)) {
        return sendError(res, 403, 'COMMENT_MUTED', {
          until: new Date(req.user.mutedUntil).toISOString(),
          reason: req.user.muteReason || null
        });
      }
      // Only published puzzles take comments (see utils/puzzleStatus.js).
      const puzzle = await Puzzle.findByPk(parseInt(req.params.puzzleId, 10), { attributes: ['id', 'status', 'name', 'UserId', 'commentMailAt'] });
      if (!puzzle || puzzle.status !== STATUS.PUBLISHED) {
        return sendError(res, 404, 'PUZZLE_NOT_FOUND');
      }
      const date = new Date().toISOString();
      const { text, replyId } = req.body;
      // text arrives URI-encoded from the frontend, hence the generous limit
      if (typeof text !== 'string' || text.trim() === '' || text.length > 20000) {
        return sendError(res, 400, 'COMMENT_INVALID');
      }
      // -1 marks a top-level comment
      const commentObj = {
        text,
        replyId: Number.isInteger(replyId) ? replyId : -1,
        PuzzleId: puzzle.id,
        UserId,
        date
      };
      // A comment with a filter word is saved but held for an Admin; its
      // e-mails go out once it is released.
      const filtered = await checkComment(text);
      const comment = await Comment.create({ ...commentObj, held: filtered.length > 0 });
      res.send(comment);
      // After answering: e-mails never delay or fail the request.
      if (!comment.held) {
        notifyOfComment(comment, puzzle, req.user);
      }
    } catch (err) {
      console.log(err);
      sendError(res, 500, 'COMMENT_CREATE_FAILED');
    }
  },
  async delete (req, res) {
    try {
      const userId = req.user.id;
      const {commentId} = req.params;
      const comment = await Comment.findOne({
        where: {
          id: commentId,
          UserId: userId
        }
      });
      if (!comment) {
        return sendError(res, 403, 'FORBIDDEN')
      }
      await comment.destroy();
      res.send(comment);
    } catch (err) {
      console.log(err);
      sendError(res, 500, 'COMMENT_DELETE_FAILED');
    }
  },

  // POST /comments/:commentId/report - { reason: 'rude'|'spam'|'spoiler'|'other',
  // text? }. One open report per reporter and comment (409 REPORT_EXISTS).
  async report (req, res) {
    try {
      const id = Number(req.params.commentId);
      const comment = Number.isInteger(id) && id > 0 && await Comment.findByPk(id, {
        attributes: ['id', 'text', 'UserId', 'PuzzleId', 'held']
      });
      if (!comment || comment.held) {
        return sendError(res, 404, 'COMMENT_NOT_FOUND');
      }
      if (comment.UserId === req.user.id) {
        return sendError(res, 400, 'REPORT_SELF');
      }
      const { reason } = req.body || {};
      const rawText = req.body && req.body.text;
      if (!CommentReport.REASONS.includes(reason) || (rawText != null && typeof rawText !== 'string') ||
        (typeof rawText === 'string' && rawText.trim().length > REPORT_TEXT_MAX)) {
        return sendError(res, 400, 'REPORT_INVALID');
      }
      const open = await CommentReport.count({ where: { CommentId: comment.id, ReporterId: req.user.id, status: 'open' } });
      if (open) {
        return sendError(res, 409, 'REPORT_EXISTS');
      }
      const row = await CommentReport.create({
        CommentId: comment.id,
        PuzzleId: comment.PuzzleId,
        UserId: comment.UserId,
        ReporterId: req.user.id,
        commentText: comment.text,
        reason,
        text: typeof rawText === 'string' && rawText.trim() ? rawText.trim() : null
      });
      res.status(201).send({ id: row.id, reported: true });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'REPORT_FAILED');
    }
  }
}