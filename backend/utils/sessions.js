// Server-side sessions for "Angemeldete Geräte" (docs/USER_AREA_PLAN.md,
// Phase 3). Each login creates a UserSession row; its id travels in the JWT
// as `sid`. passport.js accepts a token only while its row exists and has
// not expired, so deleting the row signs the device out at once.
//
// Tokens from before sessions existed carry no `sid`. They stay valid until
// they expire (one week), unless the user signs out everywhere, which sets
// User.sessionsRevokedAt and rejects every token issued before it.

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const config = require('../config/config');
const { UserSession } = require('../models');

const ONE_WEEK_S = 60 * 60 * 24 * 7;
// lastSeenAt is written at most this often per session, not on every request.
const SEEN_EVERY_MS = 5 * 60 * 1000;

const BROWSERS = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari']
];
const SYSTEMS = [
  [/iPad/, 'iPadOS'],
  [/iPhone|iPod/, 'iOS'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/CrOS/, 'ChromeOS'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/Linux/, 'Linux']
];

const firstMatch = (list, text) => (list.find(([pattern]) => pattern.test(text)) || [null, null])[1];

/** { browser, os, device } from a User-Agent header; null parts if unknown. */
function describeAgent (userAgent) {
  const ua = String(userAgent || '').slice(0, 500);
  const os = firstMatch(SYSTEMS, ua);
  let device = 'desktop';
  if (/iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua))) device = 'tablet';
  else if (/Mobi|iPhone|iPod/.test(ua)) device = 'phone';
  return { browser: firstMatch(BROWSERS, ua), os, device };
}

/** Creates the session row for a new login and returns the signed token. */
async function startSession (user, req) {
  const now = new Date();
  // Expired rows of this user are no use any more.
  await UserSession.destroy({ where: { UserId: user.id, expiresAt: { [Op.lt]: now } } });
  const session = await UserSession.create({
    id: crypto.randomUUID(),
    UserId: user.id,
    ...describeAgent(req && req.get ? req.get('user-agent') : ''),
    lastSeenAt: now,
    expiresAt: new Date(now.getTime() + ONE_WEEK_S * 1000)
  });
  return jwt.sign({ id: user.id, sid: session.id }, config.authentication.jwtSecret, { expiresIn: ONE_WEEK_S });
}

/**
 * Is the token still valid for `user`? Returns the session (or null for a
 * valid old token without sid), or false when it was revoked.
 */
async function checkToken (payload, user) {
  if (!payload.sid) {
    const revokedAt = user.sessionsRevokedAt ? new Date(user.sessionsRevokedAt).getTime() : 0;
    return (payload.iat || 0) * 1000 >= revokedAt ? null : false;
  }
  const session = await UserSession.findOne({
    where: { id: String(payload.sid), UserId: user.id, expiresAt: { [Op.gt]: new Date() } }
  });
  if (!session) return false;
  const lastSeen = new Date(session.lastSeenAt).getTime();
  if (Date.now() - lastSeen > SEEN_EVERY_MS) {
    session.update({ lastSeenAt: new Date() }).catch(err => console.error('Session update failed:', err.message));
  }
  return session;
}

/** The user's active sessions, most recent first. */
function listSessions (userId) {
  return UserSession.findAll({
    where: { UserId: userId, expiresAt: { [Op.gt]: new Date() } },
    order: [['lastSeenAt', 'DESC']]
  });
}

/**
 * Signs out every device of the user except the session `keepId` (if any).
 * Also rejects old tokens without sid issued until now.
 */
async function revokeAll (user, keepId = null) {
  const where = { UserId: user.id };
  if (keepId) where.id = { [Op.ne]: keepId };
  await UserSession.destroy({ where });
  // Rounded up to the next second, as JWT iat has whole seconds: an old
  // token issued in this very second is rejected too.
  user.sessionsRevokedAt = new Date(Math.floor(Date.now() / 1000) * 1000 + 1000);
  await user.save();
}

module.exports = { describeAgent, startSession, checkToken, listSessions, revokeAll, ONE_WEEK_S };
