// Puzzles.tiled: true for a mosaic (data.tiles, shared/puzzles/tiles.js), a
// copy kept in step by the Puzzle model (listColumns in utils/puzzleView.js),
// so lists can tell mosaics apart without loading `data`. Rätselhefte leave
// them out: the print view draws one grid.

const { ensureColumn, removeColumnIfExists } = require('./helpers');
const { isTiled } = require('../utils/puzzleView');

async function backfill (qi) {
  const { sequelize } = qi;
  const q = name => qi.quoteIdentifier(name);
  const rows = await sequelize.query(
    `SELECT ${q('id')}, ${q('type')}, ${q('data')} FROM ${q('Puzzles')} WHERE ${q('type')} IN ('nonogram', 'linelog')`,
    { type: sequelize.QueryTypes.SELECT }
  );
  const ids = rows.filter(isTiled).map(row => row.id);
  if (ids.length) {
    await sequelize.query(`UPDATE ${q('Puzzles')} SET ${q('tiled')} = ? WHERE ${q('id')} IN (?)`, { replacements: [true, ids] });
  }
}

module.exports = {
  async up (qi, Sequelize) {
    await ensureColumn(qi, 'Puzzles', 'tiled', { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false });
    await backfill(qi);
  },

  async down (qi) {
    await removeColumnIfExists(qi, 'Puzzles', 'tiled');
  }
};
