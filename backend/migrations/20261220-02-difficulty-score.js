// Puzzles.score: the open-ended difficulty score of nonograms and linelogs
// (shared/puzzles/difficultyScore.js), the creators' high score. The server
// sets it on every save; this fills it in for the puzzles already there.
// Puzzles the solver cannot score in time stay null and get a score on
// their next save.

const { ensureColumn, ensureIndex, removeColumnIfExists } = require('./helpers');

// Per puzzle; the seed puzzles need well under a second each.
const MAX_MILLIS = 3000;

/** Scores every nonogram and linelog without one. Also used by seed/index.js and 20261224-01. */
async function backfillScores (qi) {
  const { sequelize } = qi;
  const q = name => qi.quoteIdentifier(name);
  const { puzzleScore } = await import('../../shared/puzzles/difficultyScore.js');
  const rows = await sequelize.query(
    `SELECT ${q('id')}, ${q('type')}, ${q('data')} FROM ${q('Puzzles')} WHERE ${q('type')} IN ('nonogram', 'linelog') AND ${q('score')} IS NULL`,
    { type: sequelize.QueryTypes.SELECT }
  );
  for (const row of rows) {
    const data = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
    let score = null;
    try {
      score = puzzleScore(row.type, data, { maxMillis: MAX_MILLIS });
    } catch {
      // Broken data: leave it null.
    }
    if (score !== null) {
      await sequelize.query(`UPDATE ${q('Puzzles')} SET ${q('score')} = ? WHERE ${q('id')} = ?`, { replacements: [score, row.id] });
    }
  }
}

module.exports = {
  async up (qi, Sequelize) {
    await ensureColumn(qi, 'Puzzles', 'score', { type: Sequelize.BIGINT, allowNull: true });
    await ensureIndex(qi, 'Puzzles', ['type', 'score']);
    await backfillScores(qi);
  },

  async down (qi) {
    await removeColumnIfExists(qi, 'Puzzles', 'score');
  },

  backfillScores
};
