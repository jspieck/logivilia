// Adds the first blocklogs (new puzzle type, shared/puzzles/blocklog.js; all
// in seed/blocklogs.json, built by scripts/makeBlocklogs.mjs) to an existing
// database. Same rules as addSeedNonograms.js: fresh databases are skipped
// (the seed imports the file itself), existing names are kept, owner = first
// Admin. Down removes only the ones nobody has played yet.

const { addSeedPuzzles, removeSeedNonograms } = require('./addSeedNonograms');
const { listColumns } = require('../utils/puzzleView');

const ROWS = require('../seed/blocklogs.json');
const NAMES = ROWS.map(row => row.name);

module.exports = {
  NAMES,

  async up (qi) {
    // List columns and publishedAt: the model hook would set them, bulk inserts skip it.
    await addSeedPuzzles(qi, 'blocklog', ROWS, puzzle => ({ ...listColumns(puzzle), publishedAt: new Date() }));
  },

  async down (qi) {
    await removeSeedNonograms(qi, NAMES, 'blocklog');
  }
};
