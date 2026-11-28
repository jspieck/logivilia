// User area Phase 3 – Einstellungen (docs/USER_AREA_PLAN.md).
//
// Users:
//   avatar, headerColor, titleKey, favoriteType – profile look; keys from
//     shared/userSettings.json. Null means the default there.
//   privacy, preferences, notifications – JSON objects. Null or missing keys
//     mean the defaults in shared/userSettings.json (utils/userSettings.js
//     merges them), so changing a default later needs no migration.
//   pendingEmail – a new address waiting for its confirmation link (the
//     link token is emailVerificationToken, as for the first verification).
//   passwordChangedAt – shown as "zuletzt geändert" in the settings.
//   sessionsRevokedAt – "Überall abmelden": tokens issued before this are
//     rejected, also old tokens without a session id.
// UserSessions: one row per login (the JWT carries its id as `sid`).
//   Deleting the row signs that device out.
// Puzzles.commentMailAt: when the author last got a "new comment" e-mail
//   for the puzzle (at most one a day).

const { ensureTable, ensureColumn, ensureIndex, removeColumnIfExists, tableExists } = require('./helpers');

const USER_COLUMNS = ['avatar', 'headerColor', 'titleKey', 'favoriteType', 'privacy', 'preferences',
  'notifications', 'pendingEmail', 'passwordChangedAt', 'sessionsRevokedAt'];

module.exports = {
  async up (qi, Sequelize) {
    const str = n => ({ type: Sequelize.STRING(n), allowNull: true });
    await ensureColumn(qi, 'Users', 'avatar', str(20));
    await ensureColumn(qi, 'Users', 'headerColor', str(20));
    await ensureColumn(qi, 'Users', 'titleKey', str(40));
    await ensureColumn(qi, 'Users', 'favoriteType', str(20));
    await ensureColumn(qi, 'Users', 'privacy', { type: Sequelize.JSON, allowNull: true });
    await ensureColumn(qi, 'Users', 'preferences', { type: Sequelize.JSON, allowNull: true });
    await ensureColumn(qi, 'Users', 'notifications', { type: Sequelize.JSON, allowNull: true });
    await ensureColumn(qi, 'Users', 'pendingEmail', str(255));
    await ensureColumn(qi, 'Users', 'passwordChangedAt', { type: Sequelize.DATE, allowNull: true });
    await ensureColumn(qi, 'Users', 'sessionsRevokedAt', { type: Sequelize.DATE, allowNull: true });

    // Comments showed bear / chicken / cat by userImageId % 3; keep that look.
    const legacy = (await qi.describeTable('Users')).userImageId ? [['bear', 0], ['chicken', 1], ['cat', 2]] : [];
    for (const [avatar, rest] of legacy) {
      await qi.sequelize.query(
        'UPDATE Users SET avatar = ? WHERE avatar IS NULL AND userImageId IS NOT NULL AND userImageId % 3 = ?',
        { replacements: [avatar, rest] }
      );
    }

    await ensureTable(qi, 'UserSessions', {
      id: { type: Sequelize.STRING(36), primaryKey: true, allowNull: false },
      browser: { type: Sequelize.STRING(40), allowNull: true },
      os: { type: Sequelize.STRING(40), allowNull: true },
      device: { type: Sequelize.STRING(20), allowNull: true },
      lastSeenAt: { type: Sequelize.DATE, allowNull: false },
      expiresAt: { type: Sequelize.DATE, allowNull: false },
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
    await ensureIndex(qi, 'UserSessions', ['UserId']);

    await ensureColumn(qi, 'Puzzles', 'commentMailAt', { type: Sequelize.DATE, allowNull: true });
  },

  async down (qi) {
    if (await tableExists(qi, 'UserSessions')) {
      await qi.dropTable('UserSessions');
    }
    for (const column of USER_COLUMNS) {
      await removeColumnIfExists(qi, 'Users', column);
    }
    await removeColumnIfExists(qi, 'Puzzles', 'commentMailAt');
  }
};
