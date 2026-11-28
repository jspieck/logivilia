// Who may see which part of a user's area. Every user-area endpoint asks
// here, so Phase 3 of docs/USER_AREA_PLAN.md (privacy settings on User) only
// has to change this file.
//
// Sections:
//   'dashboard' – saved games, activity, recommendations: the owner only.
//   'stats'     – statistics tab (records, charts, ranks).
//   'solves'    – the list of solved puzzles with times.
// Until the privacy flags exist, statistics and solves are private too
// (owner and Admins); the public profile only shows counts (GET /users/:id).

const { isAdmin } = require('./puzzleStatus');

const SECTIONS = ['dashboard', 'stats', 'solves'];

/**
 * May `viewer` (a User, or null for guests) see `section` of `owner`'s area?
 * @param {{ id: number, role?: string } | null} viewer
 * @param {{ id: number }} owner
 * @param {'dashboard'|'stats'|'solves'} section
 */
function canSee (viewer, owner, section) {
  if (!SECTIONS.includes(section)) return false;
  if (!viewer || !owner) return false;
  if (viewer.id === owner.id) return true;
  if (section === 'dashboard') return false;
  return isAdmin(viewer);
}

module.exports = { canSee, SECTIONS };
