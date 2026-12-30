// New pictures for four AI drafts the Admin did not like, under the same
// names: the mosaics "Ritt in den Sonnenuntergang", "Altstadt bei Nacht" and
// "Disconacht" and the blocklog "Erste Reihe". The new versions come from the
// seed files. Only AI drafts that are not published are replaced, so nobody's
// solve is touched; they go (back) into the review queue. Saved progress on
// the old picture (only an Admin can have any) no longer fits and is removed.
// Running it again changes nothing. Down does nothing: the old pictures are gone.

const { listColumns } = require('../utils/puzzleView');
const { toPuzzleRow } = require('../utils/legacyPuzzles');
const { backfillScores } = require('./20261220-02-difficulty-score');

const pick = (rows, type, name) => ({ type, row: rows.find(row => row.name === name) });
const REWORKED = [
  pick(require('../seed/mosaics.json'), 'nonogram', 'Ritt in den Sonnenuntergang'),
  pick(require('../seed/linelogMosaics.json'), 'linelog', 'Altstadt bei Nacht'),
  pick(require('../seed/linelogMosaics.json'), 'linelog', 'Disconacht'),
  pick(require('../seed/blocklogDrafts2.json'), 'blocklog', 'Erste Reihe')
];

const parse = data => (typeof data === 'string' ? JSON.parse(data) : data);

module.exports = {
  REWORKED,

  async up (qi) {
    const { sequelize } = qi;
    const q = name => qi.quoteIdentifier(name);
    let changed = 0;
    for (const { type, row } of REWORKED) {
      const puzzle = toPuzzleRow(type, row, null);
      const found = await sequelize.query(
        `SELECT ${q('id')}, ${q('aiGenerated')}, ${q('data')} FROM ${q('Puzzles')} WHERE ${q('type')} = ? AND ${q('name')} = ? AND ${q('status')} IN ('pending', 'rejected')`,
        { replacements: [type, row.name], type: sequelize.QueryTypes.SELECT }
      );
      for (const old of found) {
        if (!old.aiGenerated || JSON.stringify(parse(old.data).solution) === JSON.stringify(puzzle.data.solution)) continue;
        await sequelize.transaction(async transaction => {
          await qi.bulkDelete('PuzzleProgresses', { PuzzleId: old.id }, { transaction });
          const values = {
            ...listColumns(puzzle),
            data: JSON.stringify(puzzle.data),
            difficulty: puzzle.difficulty,
            score: null,
            status: 'pending',
            reviewNote: null,
            updatedAt: new Date()
          };
          await sequelize.query(
            `UPDATE ${q('Puzzles')} SET ${Object.keys(values).map(key => `${q(key)} = ?`).join(', ')} WHERE ${q('id')} = ?`,
            { replacements: [...Object.values(values), old.id], transaction }
          );
        });
        changed++;
      }
    }
    if (changed) await backfillScores(qi);
  },

  async down () {}
};
