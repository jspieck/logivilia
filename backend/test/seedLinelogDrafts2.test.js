// The linelogs in seed/linelogDrafts2.json: every one is valid and unique, and
// migration 20270101-01 adds them to an existing database once (owned by the
// Admin, waiting in the review queue as AI drafts, with a score), but leaves
// a fresh one alone.

process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { sequelize, Puzzle, User } = require('../models');
const { resetDatabase } = require('../migrator');
const drafts = require('../seed/linelogDrafts2.json');
const motifs = require('../seed/motifPuzzles.json').linelog;
const published = [
  ...require('../seed/linelogs.json'),
  ...require('../seed/linelogDrafts.json'),
  ...require('../seed/linelogMosaics.json'),
  ...require('../seed/linelogMosaics2.json')
];
const migration = require('../migrations/20270101-01-more-linelog-drafts');

const qi = sequelize.getQueryInterface();

before(() => resetDatabase());
after(() => sequelize.close());

test('every linelog draft is valid and unique, from 12 to 45 cells a side', async () => {
  const linelog = (await import('../../shared/puzzles/linelog.js')).default;
  assert.equal(drafts.length, 100);
  const others = [...motifs, ...published];
  assert.equal(new Set([...drafts, ...others].map(row => row.name)).size, drafts.length + others.length);
  for (const data of drafts) {
    assert.ok([data.width, data.height].every(n => n >= 12 && n <= 45), data.name);
    assert.equal(linelog.checkData(data), null, data.name);
    assert.equal(linelog.checkSolvable(data), null, data.name);
    assert.ok(data.numColor <= 8 && data.colors.length === data.numColor + 1, data.name);
    // Lone 1s give themselves away: keep them a small share of the picture.
    const cells = data.solution.flat().filter(Boolean).length;
    assert.ok(data.information.flat().filter(n => n === 1).length <= cells / 10, data.name);
  }
});

test('the migration adds the drafts to an existing database once', async () => {
  const count = () => Puzzle.count({ where: { type: 'linelog', name: migration.NAMES } });

  // Fresh database: the seed adds them itself.
  await migration.up(qi);
  assert.equal(await count(), 0);

  await Puzzle.create({ type: 'nonogram', name: 'old-one', difficulty: 1, data: { width: 1, height: 1, numColor: 1, colors: ['#000000', '#ffffff'], solution: [[1]] } });
  const admin = await User.create({ username: 'boss', email: 'b@example.test', password: 'secret123A', role: 'Admin', emailVerified: true });

  await migration.up(qi);
  await migration.up(qi); // idempotent
  assert.equal(await count(), 100);
  for (const row of await Puzzle.findAll({ where: { type: 'linelog' } })) {
    assert.equal(row.UserId, admin.id, row.name);
    assert.equal(row.status, 'pending', row.name);
    assert.equal(row.publishedAt, null, row.name);
    assert.equal(Boolean(row.aiGenerated), true, row.name);
    assert.ok(Number(row.score) > 0, row.name);
    assert.ok(row.width > 0 && row.height > 0 && row.numColor > 0, row.name);
  }

  await migration.down(qi);
  assert.equal(await count(), 0);
});
