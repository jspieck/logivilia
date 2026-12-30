// Adds four mosaics (seed/joinedMosaics.json) to an existing database: old
// nonograms that were published in numbered parts ("Mag Karotten-0" to "-3",
// ...), put back together. Each part is one tile, unchanged. The single parts
// stay as they are, with their solves, ratings and comments. Same rules as
// 20261220-01-demo-mosaics.js: fresh databases are skipped (the seed imports
// the file itself), existing names are kept, owner = first Admin. Down
// removes only the ones nobody has played yet.
//
// They wait in the review queue, but are not aiGenerated: the pictures are
// the site's own. When an Admin approves one, whoever solved all its parts
// gets it as solved (utils/mosaicSolves.js).

const { addSeedPuzzles, removeSeedNonograms } = require('./addSeedNonograms');
const { listColumns } = require('../utils/puzzleView');
const { backfillScores } = require('./20261220-02-difficulty-score');

const ROWS = require('../seed/joinedMosaics.json');
const NAMES = ROWS.map(row => row.name);

module.exports = {
  NAMES,

  async up (qi) {
    const added = await addSeedPuzzles(qi, 'nonogram', ROWS, puzzle => ({ ...listColumns(puzzle), status: 'pending' }));
    // Runs after the score migrations, so the new rows get their score here.
    if (added) await backfillScores(qi);
  },

  async down (qi) {
    await removeSeedNonograms(qi, NAMES, 'nonogram');
  }
};
