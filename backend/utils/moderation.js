// What a user may currently do, after Admin sanctions (audit B10). Each
// sanction carries a reason the user sees: in the error of the blocked
// action and in their own account data (moderationOf → ownUser).
//
// - mute:         no comments until mutedUntil (it ends by itself)
// - blockPublish: no new puzzles and no resubmissions until lifted
// - lock:         no login, and existing sessions stop working

const SANCTIONS = Object.freeze(['mute', 'blockPublish', 'lock']);
const MAX_MUTE_DAYS = 365;
const MAX_REASON_LENGTH = 500;

const isMuted = (user, now = new Date()) => !!(user && user.mutedUntil && new Date(user.mutedUntil) > now);
const isPublishBlocked = user => !!(user && user.publishBlocked);
const isLocked = user => !!(user && user.lockedAt);

/** The sanctions in force, as the user (and Admins) see them. */
function moderationOf (user, now = new Date()) {
  return {
    mutedUntil: isMuted(user, now) ? new Date(user.mutedUntil).toISOString() : null,
    muteReason: isMuted(user, now) ? user.muteReason || null : null,
    publishBlocked: isPublishBlocked(user),
    publishBlockReason: isPublishBlocked(user) ? user.publishBlockReason || null : null,
    locked: isLocked(user),
    lockReason: isLocked(user) ? user.lockReason || null : null
  };
}

module.exports = { SANCTIONS, MAX_MUTE_DAYS, MAX_REASON_LENGTH, isMuted, isPublishBlocked, isLocked, moderationOf };
