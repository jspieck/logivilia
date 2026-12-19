// Story mode ("Fälle", audit B1b): StoryProgresses holds a user's progress in
// a case (caseKey = folder name in backend/story, state = JSON, solvedAt and
// stars once the case is solved). Guests keep theirs in the browser; it is
// uploaded once they log in. Board riddles of the cases are Puzzles with
// status 'story' (written by utils/story.js syncStory() on start, not here).

const { ensureTable, ensureIndex, tableExists } = require('./helpers');

module.exports = {
  async up (qi, Sequelize) {
    await ensureTable(qi, 'StoryProgresses', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      caseKey: { type: Sequelize.STRING(40), allowNull: false },
      state: { type: Sequelize.JSON, allowNull: false },
      solvedAt: { type: Sequelize.DATE, allowNull: true },
      stars: { type: Sequelize.JSON, allowNull: true },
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
    await ensureIndex(qi, 'StoryProgresses', ['UserId', 'caseKey'], { unique: true });
  },

  async down (qi) {
    if (await tableExists(qi, 'StoryProgresses')) {
      await qi.dropTable('StoryProgresses');
    }
  }
};
