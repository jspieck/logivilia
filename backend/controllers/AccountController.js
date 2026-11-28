// Settings › Konto & Sicherheit (docs/USER_AREA_PLAN.md, Phase 3): the own
// account, changing password and e-mail address, and the signed-in devices.
// All routes are /users/me/... and need a login.

const crypto = require('crypto');
const Joi = require('joi');
const { Op } = require('sequelize');
const config = require('../config/config');
const { User, UserSession, PuzzleSolve, PuzzleProgress, PuzzleRating, Comment, Puzzle, PuzzleDraft } = require('../models');
const { ownUser } = require('../utils/userView');
const { sendError } = require('../utils/apiError');
const { mailLocale, mailText } = require('../utils/mails');
const { sendMail } = require('../utils/mailer');
const { localeOf } = require('../utils/userSettings');
const { listSessions, revokeAll } = require('../utils/sessions');
const { PASSWORD_REGEX } = require('../policies/AuthenticationControllerPolicy');

const hashToken = token => crypto.createHash('sha256').update(token).digest('hex');
const emailSchema = Joi.string().email({ minDomainSegments: 2 }).max(255).required();

function sessionView (session, currentId) {
  return {
    id: session.id,
    browser: session.browser,
    os: session.os,
    device: session.device || 'desktop',
    createdAt: session.createdAt,
    lastSeenAt: session.lastSeenAt,
    current: session.id === currentId
  };
}

module.exports = {
  // GET /users/me - the own account with every setting (fresh from the
  // database, unlike the copy the frontend keeps since login).
  me (req, res) {
    res.send({ ...ownUser(req.user), sessionId: req.user.sessionId || null });
  },

  // GET /users/me/data - how much is stored, for Settings › Meine Daten.
  async dataSummary (req, res) {
    try {
      const where = { UserId: req.user.id };
      const [solves, savedGames, ratings, comments, puzzles, drafts] = await Promise.all(
        [PuzzleSolve, PuzzleProgress, PuzzleRating, Comment, Puzzle, PuzzleDraft].map(model => model.count({ where }))
      );
      res.send({ solves, savedGames, ratings, comments, puzzles, drafts });
    } catch (err) {
      console.error('Data summary failed:', err.message);
      sendError(res, 500, 'INTERNAL_ERROR');
    }
  },

  // POST /users/me/password { currentPassword, newPassword }. Signs out every
  // other device; this one stays signed in.
  async changePassword (req, res) {
    try {
      const { currentPassword, newPassword } = req.body || {};
      if (typeof currentPassword !== 'string' || !await req.user.comparePassword(currentPassword)) {
        return sendError(res, 403, 'AUTH_WRONG_PASSWORD');
      }
      if (typeof newPassword !== 'string' || !PASSWORD_REGEX.test(newPassword)) {
        return sendError(res, 400, 'VALIDATION_PASSWORD');
      }
      const user = req.user;
      user.password = newPassword;
      user.passwordChangedAt = new Date();
      await user.save();
      await revokeAll(user, user.sessionId);
      if (user.email) {
        sendMail({ to: user.email, ...mailText('resetDone', localeOf(user, mailLocale(req))) });
      }
      res.send({ user: ownUser(user) });
    } catch (err) {
      console.error('Password change failed:', err.message);
      sendError(res, 500, 'USER_UPDATE_FAILED');
    }
  },

  // POST /users/me/email { email, password }. The new address gets a link
  // (the same /verify/:token as after registration); until it is opened the
  // old address stays in use. The old address is told about the change.
  async changeEmail (req, res) {
    try {
      const { email, password } = req.body || {};
      if (typeof password !== 'string' || !await req.user.comparePassword(password)) {
        return sendError(res, 403, 'AUTH_WRONG_PASSWORD');
      }
      const { error, value } = emailSchema.validate(typeof email === 'string' ? email.trim() : email);
      if (error) {
        return sendError(res, 400, 'VALIDATION_EMAIL');
      }
      const user = req.user;
      if (value.toLowerCase() === String(user.email || '').toLowerCase()) {
        return sendError(res, 400, 'AUTH_EMAIL_UNCHANGED');
      }
      const taken = await User.findOne({
        where: { id: { [Op.ne]: user.id }, [Op.or]: [{ email: value }, { pendingEmail: value }] }
      });
      if (taken) {
        return sendError(res, 400, 'AUTH_EMAIL_TAKEN');
      }
      const token = crypto.randomBytes(32).toString('hex');
      user.pendingEmail = value;
      user.emailVerificationToken = hashToken(token);
      await user.save();
      const locale = localeOf(user, mailLocale(req));
      sendMail({ to: value, ...mailText('emailChange', locale, { link: `${config.mail.appUrl}/verify/${token}` }) });
      if (user.email) {
        sendMail({ to: user.email, ...mailText('emailChangeNotice', locale, { email: value }) });
      }
      res.send({ user: ownUser(user) });
    } catch (err) {
      console.error('E-mail change failed:', err.message);
      sendError(res, 500, 'USER_UPDATE_FAILED');
    }
  },

  // DELETE /users/me/email - drops a pending change; the link stops working.
  async cancelEmailChange (req, res) {
    try {
      const user = req.user;
      if (user.pendingEmail) {
        user.pendingEmail = null;
        user.emailVerificationToken = null;
        await user.save();
      }
      res.send({ user: ownUser(user) });
    } catch (err) {
      console.error('Cancelling the e-mail change failed:', err.message);
      sendError(res, 500, 'USER_UPDATE_FAILED');
    }
  },

  // GET /users/me/sessions - signed-in devices, this one marked `current`.
  async sessions (req, res) {
    try {
      const rows = await listSessions(req.user.id);
      res.send(rows.map(row => sessionView(row, req.user.sessionId)));
    } catch (err) {
      console.error('Listing sessions failed:', err.message);
      sendError(res, 500, 'INTERNAL_ERROR');
    }
  },

  // DELETE /users/me/sessions/:sessionId - signs one device out.
  async revokeSession (req, res) {
    try {
      const removed = await UserSession.destroy({
        where: { id: String(req.params.sessionId), UserId: req.user.id }
      });
      if (!removed) {
        return sendError(res, 404, 'SESSION_NOT_FOUND');
      }
      res.send({ revoked: true, current: req.params.sessionId === req.user.sessionId });
    } catch (err) {
      console.error('Revoking a session failed:', err.message);
      sendError(res, 500, 'INTERNAL_ERROR');
    }
  },

  // DELETE /users/me/sessions - "Überall abmelden": every device, this one
  // included (also tokens from before sessions existed).
  async revokeAllSessions (req, res) {
    try {
      await revokeAll(req.user);
      res.send({ revoked: true });
    } catch (err) {
      console.error('Revoking all sessions failed:', err.message);
      sendError(res, 500, 'INTERNAL_ERROR');
    }
  }
};
