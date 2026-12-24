// The difficulty score no longer counts grid size, colours and path lengths,
// only the work of solving (shared/puzzles/difficultyScore.js). Old and new
// scores are not comparable, so every stored score is replaced. Puzzles the
// solver cannot score in time are left without one. The difficulty 1-5 the
// creators chose stays as it is.

const { backfillScores } = require('./20261220-02-difficulty-score');

async function rescore (qi) {
  const { sequelize } = qi;
  const q = name => qi.quoteIdentifier(name);
  await sequelize.query(`UPDATE ${q('Puzzles')} SET ${q('score')} = NULL WHERE ${q('type')} IN ('nonogram', 'linelog')`);
  await backfillScores(qi);
}

module.exports = {
  up: rescore,

  // The old formula is gone: nothing to go back to.
  async down () {}
};
