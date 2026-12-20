// The linelog mosaics in seed/linelogMosaics.json: every one is a valid
// mosaic whose tiles are each unique (no path crosses a tile border), and
// migration 20261220-03 adds them to an existing database once (tiled, owned
// by the Admin, waiting in the review queue as AI drafts, with a score), but
// leaves a fresh one alone.

process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { sequelize, User } = require('../models');
const { resetDatabase } = require('../migrator');
const mosaics = require('../seed/linelogMosaics.json');
const migration = require('../migrations/20261220-03-linelog-mosaics');

const qi = sequelize.getQueryInterface();

before(() => resetDatabase());
after(() => sequelize.close());

test('every seed linelog mosaic is valid and unique tile by tile', async () => {
  const linelog = (await import('../../shared/puzzles/linelog.js')).default;
  const tiles = await import('../../shared/puzzles/tiles.js');
  assert.equal(mosaics.length, 5);
  for (const row of mosaics) {
    const { name, difficulty, date, ...data } = row;
    assert.deepEqual(data.tiles, { width: 20, height: 20 }, name);
    // No tile is empty, and few cells are lone 1s (they make a tile dull).
    for (const tile of tiles.tilesOf(data)) {
      const coloured = tiles.sliceGrid(data.solution, tile).flat().filter(Boolean).length;
      assert.ok(coloured >= 13, `${name}, tile ${tile.index + 1}: only ${coloured} coloured cells`);
      const ones = tiles.sliceGrid(data.information, tile).flat().filter(n => n === 1).length;
      assert.ok(ones <= 25, `${name}, tile ${tile.index + 1}: ${ones} lone cells`);
    }
    assert.equal(linelog.checkData(data), null, name);
    assert.equal(linelog.checkSolvable(data), null, name);
  }
});

test('the migration adds the linelog mosaics to an existing database once', async () => {
  const count = async () => (await sequelize.query(
    `SELECT COUNT(*) AS n FROM Puzzles WHERE type = 'linelog' AND name IN (${migration.NAMES.map(() => '?').join(',')})`,
    { replacements: migration.NAMES, type: sequelize.QueryTypes.SELECT }))[0].n;

  // Fresh database: the seed adds them itself.
  await migration.up(qi);
  assert.equal(Number(await count()), 0);

  const now = new Date();
  await qi.bulkInsert('Puzzles', [{ type: 'nonogram', name: 'old-one', data: '{}', createdAt: now, updatedAt: now }]);
  const admin = await User.create({ username: 'boss', email: 'b@example.test', password: 'secret123A', role: 'Admin', emailVerified: true });

  await migration.up(qi);
  await migration.up(qi); // idempotent
  assert.equal(Number(await count()), 5);
  const [row] = await sequelize.query("SELECT UserId, legacyId, tiled, width, numColor, status, publishedAt, aiGenerated, score, data FROM Puzzles WHERE name = 'Disconacht'",
    { type: sequelize.QueryTypes.SELECT });
  assert.equal(row.UserId, admin.id);
  assert.equal(row.legacyId, null);
  assert.equal(Boolean(row.tiled), true);
  assert.equal(row.width, 100);
  assert.equal(row.numColor, 8);
  assert.equal(row.status, 'pending');
  assert.equal(row.publishedAt, null);
  assert.equal(Boolean(row.aiGenerated), true);
  assert.ok(Number(row.score) > 0);
  const data = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
  assert.deepEqual(data.tiles, { width: 20, height: 20 });

  await migration.down(qi);
  assert.equal(Number(await count()), 0);
});
