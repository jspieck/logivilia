// Puzzles.aiGenerated: true for puzzles that an AI (Claude) made and a
// migration or the seed added. They start as 'pending', so they wait in the
// Admin review queue ("Freigabe") like puzzles by creators: an Admin tests
// them, adjusts them in the editor if needed and publishes them. Never
// publish AI content directly. Runs before 20261220-01, which adds the first
// such puzzles.

const { ensureColumn, removeColumnIfExists } = require('./helpers');

module.exports = {
  async up (qi, Sequelize) {
    await ensureColumn(qi, 'Puzzles', 'aiGenerated', { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false });
  },

  async down (qi) {
    await removeColumnIfExists(qi, 'Puzzles', 'aiGenerated');
  }
};
