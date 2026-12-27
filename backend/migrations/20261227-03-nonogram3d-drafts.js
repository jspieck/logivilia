// Adds the first 3D nonograms (new puzzle type, shared/puzzles/nonogram3d.js;
// seed/nonogram3dDrafts.json, built by scripts/makeNonogram3d.mjs) to an
// existing database. Same rules as 20261227-01-blocklog-drafts.js: fresh
// databases are skipped (the seed imports the file itself), existing names are
// kept, owner = first Admin. Down removes only the ones nobody has played yet.
//
// Made by Claude, so they arrive 'pending' and aiGenerated: an Admin
// publishes them from the review queue.

const { addSeedPuzzles, removeSeedNonograms } = require('./addSeedNonograms');
const { listColumns } = require('../utils/puzzleView');
const { backfillScores } = require('./20261220-02-difficulty-score');

const ROWS = require('../seed/nonogram3dDrafts.json');
const NAMES = ROWS.map(row => row.name);

module.exports = {
  NAMES,

  async up (qi) {
    const added = await addSeedPuzzles(qi, 'nonogram3d', ROWS, puzzle => ({ ...listColumns(puzzle), status: 'pending', aiGenerated: true }));
    // Runs after the score migrations, so the new rows get their score here.
    if (added) await backfillScores(qi);
  },

  async down (qi) {
    await removeSeedNonograms(qi, NAMES, 'nonogram3d');
  }
};
