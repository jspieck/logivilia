// The 25x25 linelog mosaics in seed/linelogMosaics2.json: every part is
// unique, and migration 20261230-04 adds them to an existing database once
// (in the review queue as AI drafts, with a score), but leaves a fresh one alone.

process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { sequelize, Puzzle, User } = require('../models');
const { resetDatabase } = require('../migrator');
const mosaics = require('../seed/linelogMosaics2.json');
const migration = require('../migrations/20261230-04-more-linelog-mosaics');

const qi = sequelize.getQueryInterface();

before(() => resetDatabase());
after(() => sequelize.close());

test('every mosaic is valid and unique part by part', async () => {
  const linelog = (await import('../../shared/puzzles/linelog.js')).default;
  const tiles = await import('../../shared/puzzles/tiles.js');
  assert.equal(mosaics.length, 10);
  for (const data of mosaics) {
    assert.deepEqual(data.tiles, { width: 25, height: 25 }, data.name);
    const parts = tiles.tilesOf(data);
    assert.equal(parts.length, 16, data.name);
    // No part is empty, and few cells are lone 1s (they make a part dull).
    for (const part of parts) {
      const coloured = tiles.sliceGrid(data.solution, part).flat().filter(Boolean).length;
      assert.ok(coloured >= 20, `${data.name}, part ${part.index + 1}: only ${coloured} coloured cells`);
      const ones = tiles.sliceGrid(data.information, part).flat().filter(n => n === 1).length;
      assert.ok(ones <= 25, `${data.name}, part ${part.index + 1}: ${ones} lone cells`);
    }
    assert.equal(linelog.checkData(data), null, data.name);
    assert.equal(linelog.checkSolvable(data), null, data.name);
  }
});

test('the migration adds the mosaics to an existing database once', async () => {
  const count = () => Puzzle.count({ where: { type: 'linelog', name: migration.NAMES } });

  // Fresh database: the seed adds them itself.
  await migration.up(qi);
  assert.equal(await count(), 0);

  await Puzzle.create({ type: 'nonogram', name: 'old-one', difficulty: 1, data: { width: 1, height: 1, numColor: 1, colors: ['#000000', '#ffffff'], solution: [[1]] } });
  const admin = await User.create({ username: 'boss', email: 'b@example.test', password: 'secret123A', role: 'Admin', emailVerified: true });

  await migration.up(qi);
  await migration.up(qi); // idempotent
  assert.equal(await count(), 10);
  for (const row of await Puzzle.findAll({ where: { type: 'linelog' } })) {
    assert.equal(row.UserId, admin.id, row.name);
    assert.equal(row.status, 'pending', row.name);
    assert.equal(row.publishedAt, null, row.name);
    assert.equal(Boolean(row.aiGenerated), true, row.name);
    assert.equal(Boolean(row.tiled), true, row.name);
    assert.ok(Number(row.score) > 0, row.name);
  }

  await migration.down(qi);
  assert.equal(await count(), 0);
});
