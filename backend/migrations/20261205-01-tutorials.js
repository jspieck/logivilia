// Tutorials ("Lernen", audit B1): Puzzles.tutorialKey names a puzzle of a
// tutorial path (e.g. 'nonogram-03'). Those puzzles have status 'tutorial':
// everyone can open and play them, but they never appear in lists, rankings
// or the daily puzzle, and solving them records nothing (like an unpublished
// puzzle). The rows themselves come from backend/tutorials/<type>.json and are
// written by utils/tutorials.js syncTutorials() on every start, not here.

const { ensureColumn, ensureIndex, removeColumnIfExists } = require('./helpers');

module.exports = {
  async up (qi, Sequelize) {
    await ensureColumn(qi, 'Puzzles', 'tutorialKey', { type: Sequelize.STRING(40), allowNull: true });
    await ensureIndex(qi, 'Puzzles', ['tutorialKey'], { unique: true });
  },

  async down (qi) {
    await qi.bulkDelete('Puzzles', { status: 'tutorial' });
    await removeColumnIfExists(qi, 'Puzzles', 'tutorialKey');
  }
};
