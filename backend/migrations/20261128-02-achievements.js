// User area Phase 4 – Erfolge, XP, Level (docs/USER_AREA_PLAN.md).
//
// UserAchievements: one row per reached tier (key from shared/achievements.js,
//   tier 1 = Bronze … 3 = Gold). Rows are only added, never removed, except
//   with the account. Rarity counts rows per key and tier.
// Users.pinnedAchievements: the Vitrine, a JSON array of up to 3 badge keys.
//
// Then every existing user gets the tiers their solves, puzzles, ratings and
// upvotes already reach (utils/achievements.js backfill; also
// scripts/backfillAchievements.js). The backfill only reads columns that
// exist at this point, so later migrations do not break it.

const { ensureTable, ensureColumn, ensureIndex, removeColumnIfExists, tableExists } = require('./helpers');

module.exports = {
  async up (qi, Sequelize) {
    await ensureTable(qi, 'UserAchievements', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      key: { type: Sequelize.STRING(20), allowNull: false },
      tier: { type: Sequelize.INTEGER, allowNull: false },
      reachedAt: { type: Sequelize.DATE, allowNull: false },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
      UserId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'Users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      }
    });
    await ensureIndex(qi, 'UserAchievements', ['UserId', 'key', 'tier'], { unique: true });
    await ensureIndex(qi, 'UserAchievements', ['key', 'tier']);
    await ensureColumn(qi, 'Users', 'pinnedAchievements', { type: Sequelize.JSON, allowNull: true });

    await require('../utils/achievements').backfill({ logger: console });
  },

  async down (qi) {
    if (await tableExists(qi, 'UserAchievements')) {
      await qi.dropTable('UserAchievements');
    }
    await removeColumnIfExists(qi, 'Users', 'pinnedAchievements');
  }
};
