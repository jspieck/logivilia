// Erfolge: the three best-time badges (blitz, clock, sprint) are replaced by
// badges for solved puzzles by difficulty (easy, medium, hard) and for the
// different type × difficulty pairs solved (ladder); see
// shared/achievements.js. Owner decision 2026-11-29.
//
// The old tiers are removed, so they no longer count for XP or rarity; their
// titles (lightningMind, clockmaker, lineAce) are taken off the users who
// chose them, and the badges leave every Vitrine. Then every user gets the
// tiers their solves already reach for the new badges (backfill).
//
// down cannot bring the removed tiers back (the best times are still in
// PuzzleSolves; the 20261128-02 backfill would award them again with the old
// rules); it only removes the new badges' tiers.

const OLD_KEYS = ['blitz', 'clock', 'sprint'];
const OLD_TITLES = ['lightningMind', 'clockmaker', 'lineAce'];
const NEW_KEYS = ['easy', 'medium', 'hard', 'ladder'];

function pinnedList (value) {
  let list = value;
  if (typeof list === 'string') {
    try { list = JSON.parse(list); } catch { return null; }
  }
  return Array.isArray(list) ? list : null;
}

module.exports = {
  async up (qi, Sequelize) {
    const { Op } = Sequelize;
    await qi.bulkDelete('UserAchievements', { key: { [Op.in]: OLD_KEYS } });
    await qi.bulkUpdate('Users', { titleKey: null }, { titleKey: { [Op.in]: OLD_TITLES } });

    const users = await qi.sequelize.query(
      'SELECT id, pinnedAchievements FROM Users WHERE pinnedAchievements IS NOT NULL',
      { type: qi.sequelize.QueryTypes.SELECT }
    );
    for (const user of users) {
      const list = pinnedList(user.pinnedAchievements);
      if (!list || !list.some(key => OLD_KEYS.includes(key))) continue;
      const kept = list.filter(key => !OLD_KEYS.includes(key));
      await qi.bulkUpdate('Users', { pinnedAchievements: JSON.stringify(kept) }, { id: user.id });
    }

    await require('../utils/achievements').backfill({ logger: console });
  },

  async down (qi, Sequelize) {
    const { Op } = Sequelize;
    await qi.bulkDelete('UserAchievements', { key: { [Op.in]: NEW_KEYS } });
  }
};
