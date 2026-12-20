// Adds the first mosaic nonograms (100x100, tiles of 20x20, 8 colours; in
// seed/mosaics.json) to an existing database. Same rules as
// addSeedNonograms.js: fresh databases are skipped (the seed imports the file
// itself), existing names are kept, owner = first Admin. Down removes only
// the ones nobody has played yet.
//
// The mosaics were made by Claude, so they arrive 'pending' and aiGenerated
// (20261220-00): an Admin publishes them from the review queue.

const { addSeedPuzzles, removeSeedNonograms } = require('./addSeedNonograms');
const { listColumns } = require('../utils/puzzleView');

const ROWS = require('../seed/mosaics.json');
const NAMES = ROWS.map(row => row.name);

module.exports = {
  NAMES,

  async up (qi) {
    // List columns (incl. tiled): the model hook would set them, bulk inserts
    // skip it. publishedAt stays empty until an Admin approves them.
    await addSeedPuzzles(qi, 'nonogram', ROWS, puzzle => ({ ...listColumns(puzzle), status: 'pending', aiGenerated: true }));
  },

  async down (qi) {
    await removeSeedNonograms(qi, NAMES, 'nonogram');
  }
};
