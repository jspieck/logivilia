// Puzzles.score: the open-ended difficulty score of nonograms and linelogs
// (shared/puzzles/difficultyScore.js), the creators' high score. The server
// sets it on every save; this fills it in for the puzzles already there.
// Puzzles the solver cannot score in time stay null and get a score on
// their next save. Since 20261225-01 also blocklogs, and the difficulty 1-5
// follows from the score.

const { ensureColumn, ensureIndex, removeColumnIfExists } = require('./helpers');

// Per puzzle; all but a few seed puzzles need well under a second.
const MAX_MILLIS = 10000;

/**
 * Scores every puzzle that has no score yet and sets its difficulty 1-5 from
 * it (tutorial and story puzzles keep the one from their files). Also used by
 * seed/index.js and the later rescoring migrations.
 */
async function backfillScores (qi) {
  const { sequelize } = qi;
  const q = name => qi.quoteIdentifier(name);
  const { puzzleScore, difficultyLevel } = await import('../../shared/puzzles/difficultyScore.js');
  const rows = await sequelize.query(
    `SELECT ${q('id')}, ${q('type')}, ${q('status')}, ${q('data')} FROM ${q('Puzzles')} WHERE ${q('type')} IN ('nonogram', 'linelog', 'blocklog', 'nonogram3d') AND ${q('score')} IS NULL`,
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
    if (score === null) continue;
    const own = row.status === 'tutorial' || row.status === 'story';
    await sequelize.query(
      `UPDATE ${q('Puzzles')} SET ${q('score')} = ?${own ? '' : `, ${q('difficulty')} = ?`} WHERE ${q('id')} = ?`,
      { replacements: own ? [score, row.id] : [score, difficultyLevel(score), row.id] }
    );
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
