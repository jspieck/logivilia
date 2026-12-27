// Adds 20 more blocklogs (seed/blocklogDrafts2.json, built by
// scripts/makeBlocklogs.mjs --drafts2) to an existing database. Same rules as
// 20261220-03-linelog-mosaics.js: fresh databases are skipped (the seed
// imports the file itself), existing names are kept, owner = first Admin.
// Down removes only the ones nobody has played yet.
//
// Made by Claude, so they arrive 'pending' and aiGenerated: an Admin
// publishes them from the review queue.

const { addSeedPuzzles, removeSeedNonograms } = require('./addSeedNonograms');
const { listColumns } = require('../utils/puzzleView');
const { backfillScores } = require('./20261220-02-difficulty-score');

const ROWS = require('../seed/blocklogDrafts2.json');
const NAMES = ROWS.map(row => row.name);

module.exports = {
  NAMES,

  async up (qi) {
    const added = await addSeedPuzzles(qi, 'blocklog', ROWS, puzzle => ({ ...listColumns(puzzle), status: 'pending', aiGenerated: true }));
    // Runs after the score migrations, so the new rows get their score here.
    if (added) await backfillScores(qi);
  },

  async down (qi) {
    await removeSeedNonograms(qi, NAMES, 'blocklog');
  }
};
