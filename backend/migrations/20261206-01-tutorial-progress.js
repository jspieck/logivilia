// Tutorial progress on the account (audit B1): TutorialProgresses holds the
// lessons a user finished (lessonKey = Puzzles.tutorialKey, doneAt = first
// finish). Guests keep theirs in the browser; it is uploaded once they log in.
// The "Absolvent" badge (shared/achievements.js 'graduate') counts finished
// paths from this table.

const { ensureTable, ensureIndex, tableExists } = require('./helpers');

module.exports = {
  async up (qi, Sequelize) {
    await ensureTable(qi, 'TutorialProgresses', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      lessonKey: { type: Sequelize.STRING(40), allowNull: false },
      doneAt: { type: Sequelize.DATE, allowNull: false },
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
    await ensureIndex(qi, 'TutorialProgresses', ['UserId', 'lessonKey'], { unique: true });
  },

  async down (qi) {
    if (await tableExists(qi, 'TutorialProgresses')) {
      await qi.dropTable('TutorialProgresses');
    }
  }
};
