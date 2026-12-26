// Nonograms are now rated by how a person solves them
// (shared/puzzles/nonogramSolver.js), blocklogs get a score too, and the
// difficulty 1-5 of all scored puzzles follows from the score instead of the
// creator's choice. So every score is computed again and the difficulty set
// from it. Puzzles the solver cannot score in time keep their difficulty;
// logicals, tutorial and story puzzles keep theirs anyway.

const { backfillScores } = require('./20261220-02-difficulty-score');

module.exports = {
  async up (qi) {
    const q = name => qi.quoteIdentifier(name);
    await qi.sequelize.query(`UPDATE ${q('Puzzles')} SET ${q('score')} = NULL WHERE ${q('type')} IN ('nonogram', 'linelog', 'blocklog')`);
    await backfillScores(qi);
  },

  // The old formula and the creators' choices are gone: nothing to go back to.
  async down () {}
};
