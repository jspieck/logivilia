// User area Phase 5 – Öffentliches Profil (docs/USER_AREA_PLAN.md).
//
// UserFollows: FollowerId follows FollowedId (one row per pair). The count
//   is public; only the followed user (and Admins) see who follows them.
// UserReports: a logged-in user (ReporterId) reports a profile (UserId) with
//   a reason ('username' | 'bio' | 'other') and an optional text. Admins see
//   the reporter and mark the report handled (HandledById, handledAt).
// Users.followDigestAt: when the user last got the weekly "new puzzles of
//   people you follow" e-mail (utils/followMails.js).
// Puzzles.publishedAt: when the puzzle became public (set by the Puzzle
//   model). Existing published puzzles get their date or createdAt.

const { ensureTable, ensureColumn, ensureIndex, removeColumnIfExists, tableExists } = require('./helpers');

const userRef = (Sequelize, allowNull, onDelete) => ({
  type: Sequelize.INTEGER,
  allowNull,
  references: { model: 'Users', key: 'id' },
  onUpdate: 'CASCADE',
  onDelete
});

module.exports = {
  async up (qi, Sequelize) {
    await ensureTable(qi, 'UserFollows', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
      FollowerId: userRef(Sequelize, false, 'CASCADE'),
      FollowedId: userRef(Sequelize, false, 'CASCADE')
    });
    await ensureIndex(qi, 'UserFollows', ['FollowerId', 'FollowedId'], { unique: true });
    await ensureIndex(qi, 'UserFollows', ['FollowedId']);

    await ensureTable(qi, 'UserReports', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      reason: { type: Sequelize.STRING(20), allowNull: false },
      text: { type: Sequelize.TEXT, allowNull: true },
      status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'open' },
      handledAt: { type: Sequelize.DATE, allowNull: true },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
      UserId: userRef(Sequelize, false, 'CASCADE'),
      ReporterId: userRef(Sequelize, true, 'SET NULL'),
      HandledById: userRef(Sequelize, true, 'SET NULL')
    });
    await ensureIndex(qi, 'UserReports', ['status', 'createdAt']);
    await ensureIndex(qi, 'UserReports', ['UserId']);

    await ensureColumn(qi, 'Users', 'followDigestAt', { type: Sequelize.DATE, allowNull: true });
    const hadColumn = Boolean((await qi.describeTable('Puzzles')).publishedAt);
    await ensureColumn(qi, 'Puzzles', 'publishedAt', { type: Sequelize.DATE, allowNull: true });
    if (!hadColumn) {
      const q = name => qi.quoteIdentifier(name);
      await qi.sequelize.query(
        `UPDATE ${q('Puzzles')} SET ${q('publishedAt')} = COALESCE(${q('date')}, ${q('createdAt')}) ` +
        `WHERE ${q('status')} = 'published' AND ${q('publishedAt')} IS NULL`
      );
    }
    await ensureIndex(qi, 'Puzzles', ['UserId', 'publishedAt']);
  },

  async down (qi) {
    for (const table of ['UserReports', 'UserFollows']) {
      if (await tableExists(qi, table)) await qi.dropTable(table);
    }
    await removeColumnIfExists(qi, 'Users', 'followDigestAt');
    await removeColumnIfExists(qi, 'Puzzles', 'publishedAt');
  }
};
