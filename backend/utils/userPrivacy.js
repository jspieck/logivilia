// Who may see which part of a user's area. Every user-area endpoint asks
// here; the privacy flags (Settings › Privatsphäre, User.privacy, defaults in
// shared/userSettings.json) are read here and in utils/userView.js (city,
// gender, age on the public profile).
//
// Sections:
//   'dashboard' – saved games, activity, recommendations: the owner only.
//   'stats'     – statistics tab (records, charts, ranks); flag `stats`.
//   'solves'    – the list of solved puzzles with times; flag `solves`.
//   'achievements' – the Erfolge tab with progress numbers (owner and Admins
//                 only; the public profile shows the Vitrine instead, see
//                 controllers/ProfileController.js).
// The owner and Admins always see everything but the dashboard. Other
// players – and guests, on the public profile – see a section only when it
// is listed in OPEN_TO_VISITORS and the owner's flag for it is on:
//   stats  → ranks, "Du vs. …" (GET /users/:id/compare), the stats endpoint
//   solves → "Zuletzt gelöst", shared solves in the comparison, the list.
//
// Leaderboards: a user whose `leaderboard` flag is off is left out of the
// public lists (GET /rankings, the start page); only they see their own rank.

const { isAdmin } = require('./puzzleStatus');
const { settingsOf } = require('./userSettings');

const SECTIONS = ['dashboard', 'stats', 'solves', 'achievements'];
const FLAG_OF = { stats: 'stats', solves: 'solves' };
const OPEN_TO_VISITORS = ['stats', 'solves'];

/**
 * May `viewer` (a User, or null for guests) see `section` of `owner`'s area?
 * The endpoints behind stats and solves still need a login (routes.js);
 * guests only get what the public profile shows.
 * `owner` needs `privacy` loaded for the flags to count.
 * @param {{ id: number, role?: string } | null} viewer
 * @param {{ id: number, privacy?: unknown }} owner
 * @param {'dashboard'|'stats'|'solves'|'achievements'} section
 */
function canSee (viewer, owner, section) {
  if (!SECTIONS.includes(section)) return false;
  if (!owner) return false;
  if (viewer && viewer.id === owner.id) return true;
  if (section === 'dashboard') return false;
  if (viewer && isAdmin(viewer)) return true;
  return OPEN_TO_VISITORS.includes(section) && (!FLAG_OF[section] || settingsOf(owner).privacy[FLAG_OF[section]]);
}

/** Does the user (with `privacy` loaded) appear in public leaderboards? */
const onLeaderboard = user => settingsOf(user).privacy.leaderboard;

module.exports = { canSee, onLeaderboard, SECTIONS };
