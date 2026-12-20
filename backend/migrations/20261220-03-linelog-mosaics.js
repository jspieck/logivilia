// Adds the first mosaic linelogs (100x100, tiles of 20x20, 8 colours; in
// seed/linelogMosaics.json) to an existing database. Same rules as
// 20261220-01-demo-mosaics.js: fresh databases are skipped (the seed imports
// the file itself), existing names are kept, owner = first Admin. Down
// removes only the ones nobody has played yet.
//
// Made by Claude, so they arrive 'pending' and aiGenerated: an Admin
// publishes them from the review queue.

const { addSeedPuzzles, removeSeedNonograms } = require('./addSeedNonograms');
const { listColumns } = require('../utils/puzzleView');
const { backfillScores } = require('./20261220-02-difficulty-score');

const ROWS = require('../seed/linelogMosaics.json');
const NAMES = ROWS.map(row => row.name);

module.exports = {
  NAMES,

  async up (qi) {
    const added = await addSeedPuzzles(qi, 'linelog', ROWS, puzzle => ({ ...listColumns(puzzle), status: 'pending', aiGenerated: true }));
    // Runs after the score migration, so the new rows get their score here.
    if (added) await backfillScores(qi);
  },

  async down (qi) {
    await removeSeedNonograms(qi, NAMES, 'linelog');
  }
};
