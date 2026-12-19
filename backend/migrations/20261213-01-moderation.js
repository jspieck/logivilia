// Moderation toolkit (audit B10).
//
// AdminActions: the audit log. Every Admin action (review, edit of someone
//   else's or a published puzzle, report handled, comment released or
//   deleted, user muted/blocked/locked, filter word changed) with who
//   (AdminId), what (action, targetType, targetId) and details (JSON).
// CommentReports: a logged-in user (ReporterId) reports a comment
//   (CommentId) with a reason and an optional text. The comment's text and
//   author (UserId) are copied, so the report still makes sense after the
//   comment is gone. Admins handle it ('keep' or 'delete').
// FilterWords: words that hold a new comment for review (utils/wordFilter.js).
// Comments.held: true while a comment waits for an Admin; nobody else sees it.
// Users: mutedUntil/muteReason (no comments until then), publishBlocked/
//   publishBlockReason (no new or resubmitted puzzles), lockedAt/lockReason
//   (no login). The user sees the reason.

const { ensureTable, ensureColumn, ensureIndex, removeColumnIfExists, tableExists } = require('./helpers');

const ref = (Sequelize, model, allowNull, onDelete) => ({
  type: Sequelize.INTEGER,
  allowNull,
  references: { model, key: 'id' },
  onUpdate: 'CASCADE',
  onDelete
});

const USER_COLUMNS = {
  mutedUntil: S => ({ type: S.DATE, allowNull: true }),
  muteReason: S => ({ type: S.TEXT, allowNull: true }),
  publishBlocked: S => ({ type: S.BOOLEAN, allowNull: false, defaultValue: false }),
  publishBlockReason: S => ({ type: S.TEXT, allowNull: true }),
  lockedAt: S => ({ type: S.DATE, allowNull: true }),
  lockReason: S => ({ type: S.TEXT, allowNull: true })
};

module.exports = {
  async up (qi, Sequelize) {
    await ensureTable(qi, 'AdminActions', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      action: { type: Sequelize.STRING(40), allowNull: false },
      targetType: { type: Sequelize.STRING(20), allowNull: true },
      targetId: { type: Sequelize.INTEGER, allowNull: true },
      details: { type: Sequelize.JSON, allowNull: true },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
      AdminId: ref(Sequelize, 'Users', true, 'SET NULL')
    });
    await ensureIndex(qi, 'AdminActions', ['createdAt']);
    await ensureIndex(qi, 'AdminActions', ['targetType', 'targetId']);

    await ensureTable(qi, 'CommentReports', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      reason: { type: Sequelize.STRING(20), allowNull: false },
      text: { type: Sequelize.TEXT, allowNull: true },
      commentText: { type: Sequelize.TEXT, allowNull: true },
      status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'open' },
      resolution: { type: Sequelize.STRING(20), allowNull: true },
      handledAt: { type: Sequelize.DATE, allowNull: true },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
      CommentId: ref(Sequelize, 'Comments', true, 'SET NULL'),
      PuzzleId: ref(Sequelize, 'Puzzles', true, 'SET NULL'),
      UserId: ref(Sequelize, 'Users', true, 'SET NULL'),
      ReporterId: ref(Sequelize, 'Users', true, 'SET NULL'),
      HandledById: ref(Sequelize, 'Users', true, 'SET NULL')
    });
    await ensureIndex(qi, 'CommentReports', ['status', 'createdAt']);
    await ensureIndex(qi, 'CommentReports', ['CommentId']);

    await ensureTable(qi, 'FilterWords', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      word: { type: Sequelize.STRING(60), allowNull: false },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false }
    });
    await ensureIndex(qi, 'FilterWords', ['word'], { unique: true });

    await ensureColumn(qi, 'Comments', 'held', { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false });
    for (const [column, attribute] of Object.entries(USER_COLUMNS)) {
      await ensureColumn(qi, 'Users', column, attribute(Sequelize));
    }
  },

  async down (qi) {
    for (const table of ['CommentReports', 'AdminActions', 'FilterWords']) {
      if (await tableExists(qi, table)) await qi.dropTable(table);
    }
    await removeColumnIfExists(qi, 'Comments', 'held');
    for (const column of Object.keys(USER_COLUMNS)) {
      await removeColumnIfExists(qi, 'Users', column);
    }
  }
};
