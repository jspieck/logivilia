// The demo mosaics in seed/mosaics.json: every one is a valid mosaic whose
// tiles are each unique and have their own background colour, and migration
// 20261220-01 adds them to an existing database once (tiled, owned by the
// Admin, waiting in the review queue as AI drafts), but leaves a fresh one alone.

process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { sequelize, User } = require('../models');
const { resetDatabase } = require('../migrator');
const mosaics = require('../seed/mosaics.json');
const migration = require('../migrations/20261220-01-demo-mosaics');

const qi = sequelize.getQueryInterface();

before(() => resetDatabase());
after(() => sequelize.close());

test('every seed mosaic is valid and unique tile by tile', async () => {
  const nonogram = (await import('../../shared/puzzles/nonogram.js')).default;
  assert.equal(mosaics.length, 5);
  for (const row of mosaics) {
    const { name, difficulty, date, ...data } = row;
    assert.deepEqual(data.tiles, { width: 20, height: 20 }, name);
    // Every tile has its own background, so no tile is one solid area.
    assert.equal(data.tileBackgrounds.length, 25, name);
    const tiles = await import('../../shared/puzzles/tiles.js');
    for (const tile of tiles.tilesOf(data)) {
      const empty = tiles.sliceGrid(data.solution, tile).flat().filter(v => v === data.tileBackgrounds[tile.index]).length;
      assert.ok(empty >= 80, `${name}, tile ${tile.index + 1}: only ${empty} empty cells`);
    }
    assert.equal(nonogram.checkData(data), null, name);
    assert.equal(nonogram.checkSolvable(data), null, name);
  }
});

test('the migration adds the mosaics to an existing database once', async () => {
  const count = async () => (await sequelize.query(
    `SELECT COUNT(*) AS n FROM Puzzles WHERE type = 'nonogram' AND name IN (${migration.NAMES.map(() => '?').join(',')})`,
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
  const [row] = await sequelize.query("SELECT UserId, legacyId, tiled, width, numColor, status, publishedAt, aiGenerated, data FROM Puzzles WHERE name = 'Im Zoo'",
    { type: sequelize.QueryTypes.SELECT });
  assert.equal(row.UserId, admin.id);
  assert.equal(row.legacyId, null);
  assert.equal(Boolean(row.tiled), true);
  assert.equal(row.width, 100);
  assert.equal(row.numColor, 8);
  // Made by Claude: an Admin has to approve them first.
  assert.equal(row.status, 'pending');
  assert.equal(row.publishedAt, null);
  assert.equal(Boolean(row.aiGenerated), true);
  const data = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
  assert.deepEqual(data.tiles, { width: 20, height: 20 });
  assert.equal(data.tileBackgrounds.length, 25);

  await migration.down(qi);
  assert.equal(Number(await count()), 0);
});
