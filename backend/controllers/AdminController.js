// Admin-only diagnostics. On hosts where the app's console output is not
// visible (e.g. netcup Plesk), these endpoints report problems directly in
// the HTTP response instead.

const nodemailer = require('nodemailer');
const config = require('../config/config');
const { sendError } = require('../utils/apiError');
const { mailLocale, mailText } = require('../utils/mails');

const { Puzzle, User, UserReport, sequelize } = require('../models');
const { listPuzzle } = require('../utils/puzzleView');
const { STATUS, ADMIN_ROLE } = require('../utils/puzzleStatus');
const { notifyAuthorOfReview } = require('../utils/reviewMails');
const { awardSafely } = require('../utils/achievements');
const { carryOverPartSolves } = require('../utils/mosaicSolves');
const logger = require('../utils/logger');
const { logAdminAction } = require('../utils/auditLog');

const MAX_NOTE_LENGTH = 2000;

// The mail settings in use, without the password itself.
function mailSettings () {
  return {
    host: config.mail.host,
    port: config.mail.port,
    secure: config.mail.secure,
    user: config.mail.user,
    from: config.mail.from,
    appUrl: config.mail.appUrl,
    passwordSet: Boolean(config.mail.password)
  };
}

module.exports = {
  // GET /api/admin/review - puzzles waiting for review, oldest first:
  // [{ id, type, name, ..., createdAt, updatedAt, reviewNote, aiGenerated, creator: { id, username } }]
  // aiGenerated: made by an AI and added by a migration (Puzzle model).
  async reviewQueue (req, res) {
    if (req.user.role !== ADMIN_ROLE) {
      return sendError(res, 403, 'FORBIDDEN');
    }
    try {
      const rows = await Puzzle.findAll({
        attributes: ['id', 'type', 'name', 'names', 'difficulty', 'width', 'height', 'numColor', 'date', 'author',
          'reviewNote', 'aiGenerated', 'createdAt', 'updatedAt', 'UserId'],
        where: { status: STATUS.PENDING },
        include: [{ model: User, attributes: ['id', 'username'] }],
        order: [['updatedAt', 'ASC'], ['id', 'ASC']]
      });
      res.send(rows.map(p => listPuzzle(p, {
        status: STATUS.PENDING,
        reviewNote: p.reviewNote ?? null,
        aiGenerated: !!p.aiGenerated,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        creator: p.User ? { id: p.User.id, username: p.User.username } : null
      })));
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'PUZZLE_LIST_FAILED');
    }
  },

  // POST /api/admin/puzzles/:puzzleId/review - { decision: 'approve' |
  // 'reject', note? }. Approving publishes the puzzle (and clears the note);
  // rejecting sends it back to the author with the note, which is required.
  // Only pending puzzles can be reviewed. -> { id, status, reviewNote }
  async review (req, res) {
    if (req.user.role !== ADMIN_ROLE) {
      return sendError(res, 403, 'FORBIDDEN');
    }
    try {
      const { decision } = req.body || {};
      const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, MAX_NOTE_LENGTH) : '';
      if ((decision !== 'approve' && decision !== 'reject') || (decision === 'reject' && !note)) {
        return sendError(res, 400, 'REVIEW_INVALID');
      }
      const id = Number(req.params.puzzleId);
      const puzzle = Number.isInteger(id) && id > 0 && await Puzzle.findByPk(id);
      if (!puzzle) {
        return sendError(res, 404, 'PUZZLE_NOT_FOUND');
      }
      if (puzzle.status !== STATUS.PENDING) {
        return sendError(res, 409, 'REVIEW_NOT_PENDING');
      }
      // Together, so a failed carry-over leaves the puzzle pending to try again.
      const carriedOver = await sequelize.transaction(async transaction => {
        await puzzle.update(decision === 'approve'
          ? { status: STATUS.PUBLISHED, reviewNote: null }
          : { status: STATUS.REJECTED, reviewNote: note }, { transaction });
        // A mosaic made of older single nonograms: their solvers have solved it.
        return decision === 'approve' ? carryOverPartSolves(puzzle, { transaction }) : [];
      });
      await logAdminAction(req.user, decision === 'approve' ? 'puzzle.approve' : 'puzzle.reject',
        { type: 'puzzle', id: puzzle.id },
        { name: puzzle.name, puzzleType: puzzle.type, authorId: puzzle.UserId, ...(note ? { note } : {}) });
      // AI puzzles belong to an Admin, who reviewed them: no mail, no badge.
      if (!puzzle.aiGenerated) {
        await notifyAuthorOfReview(puzzle);
      }
      if (puzzle.status === STATUS.PUBLISHED && !puzzle.aiGenerated) {
        await awardSafely([[puzzle.UserId, ['creator']]]);
      }
      await awardSafely(carriedOver.map(userId => [userId, ['play']]));
      res.send({ id: puzzle.id, status: puzzle.status, reviewNote: puzzle.reviewNote });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'PUZZLE_UPDATE_FAILED');
    }
  },

  // GET /api/admin/reports?status=open|handled - reported profiles, open
  // ones oldest first, handled ones newest first (at most 100):
  // [{ id, reason, text, status, createdAt, handledAt, reporter, reported, handledBy }]
  async reports (req, res) {
    if (req.user.role !== ADMIN_ROLE) {
      return sendError(res, 403, 'FORBIDDEN');
    }
    try {
      const status = req.query.status === 'handled' ? 'handled' : 'open';
      const person = u => (u ? { id: u.id, username: u.username } : null);
      const rows = await UserReport.findAll({
        where: { status },
        include: [
          { model: User, as: 'Reported', attributes: ['id', 'username', 'bio'] },
          { model: User, as: 'Reporter', attributes: ['id', 'username'] },
          { model: User, as: 'HandledBy', attributes: ['id', 'username'] }
        ],
        order: status === 'open' ? [['createdAt', 'ASC'], ['id', 'ASC']] : [['handledAt', 'DESC'], ['id', 'DESC']],
        limit: 100
      });
      res.send(rows.map(r => ({
        id: r.id,
        reason: r.reason,
        text: r.text,
        status: r.status,
        createdAt: r.createdAt,
        handledAt: r.handledAt,
        reported: r.Reported ? { ...person(r.Reported), bio: r.Reported.bio || null } : null,
        reporter: person(r.Reporter),
        handledBy: person(r.HandledBy)
      })));
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'REPORT_FAILED');
    }
  },

  // POST /api/admin/reports/:reportId/handled -> { id, status, handledAt }
  async handleReport (req, res) {
    if (req.user.role !== ADMIN_ROLE) {
      return sendError(res, 403, 'FORBIDDEN');
    }
    try {
      const id = Number(req.params.reportId);
      const report = Number.isInteger(id) && id > 0 && await UserReport.findByPk(id);
      if (!report) {
        return sendError(res, 404, 'REPORT_NOT_FOUND');
      }
      if (report.status !== 'handled') {
        await report.update({ status: 'handled', handledAt: new Date(), HandledById: req.user.id });
        await logAdminAction(req.user, 'report.handle', { type: 'report', id: report.id },
          { reportedId: report.UserId, reason: report.reason });
      }
      res.send({ id: report.id, status: report.status, handledAt: report.handledAt });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'REPORT_FAILED');
    }
  },

  // GET /api/admin/logs?lines=200 - the last lines of the server log file
  // as plain text (max 2000), since the host shows no Node output.
  logs (req, res) {
    if (req.user.role !== ADMIN_ROLE) {
      return sendError(res, 403, 'FORBIDDEN');
    }
    const lines = Math.min(Math.max(parseInt(req.query.lines, 10) || 200, 1), 2000);
    res.set('Cache-Control', 'no-store');
    res.type('text/plain; charset=utf-8').send(
      logger.file ? logger.tail(lines) : '(file logging is off in this environment)');
  },

  // POST /api/admin/test-mail: sends a test e-mail to the logged-in admin's
  // own address and returns the SMTP result or the exact error.
  async testMail (req, res) {
    if (req.user.role !== ADMIN_ROLE) {
      return sendError(res, 403, 'FORBIDDEN');
    }
    const settings = mailSettings();
    if (!settings.passwordSet) {
      return res.send({ ok: false, step: 'config', error: 'SMTP_PASSWORD is not set', settings });
    }

    const transporter = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.secure,
      auth: { user: config.mail.user, pass: config.mail.password },
      connectionTimeout: 15000
    });

    try {
      await transporter.verify();
    } catch (err) {
      return res.send({ ok: false, step: 'connect/login', error: err.message, code: err.code, settings });
    }

    try {
      const info = await transporter.sendMail({
        from: config.mail.from,
        to: req.user.email,
        ...mailText('test', mailLocale(req))
      });
      res.send({ ok: true, sentTo: req.user.email, response: info.response, settings });
    } catch (err) {
      res.send({ ok: false, step: 'send', error: err.message, code: err.code, settings });
    }
  }
};
