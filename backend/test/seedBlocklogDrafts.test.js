// The blocklogs in seed/blocklogDrafts.json and blocklogDrafts2.json: every one
// is valid, unique and solvable without guessing, and migrations 20261227-01
// and -02 add them to an existing database once (owned by the Admin, waiting in the review queue as
// AI drafts, with a score), but leaves a fresh one alone.

process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { sequelize, Puzzle, User } = require('../models');
const { resetDatabase } = require('../migrator');
const drafts = [...require('../seed/blocklogDrafts.json'), ...require('../seed/blocklogDrafts2.json')];
const published = require('../seed/blocklogs.json');
const migrations = [require('../migrations/20261227-01-blocklog-drafts'), require('../migrations/20261227-02-more-blocklog-drafts')];
const names = migrations.flatMap(m => m.NAMES);
const up = async () => { for (const m of migrations) await m.up(qi); };

const qi = sequelize.getQueryInterface();

before(() => resetDatabase());
after(() => sequelize.close());

test('every blocklog draft is valid, unique and solvable without guessing', async () => {
  const blocklog = (await import('../../shared/puzzles/blocklog.js')).default;
  const { solveBlocklog, cluesOf } = await import('../../shared/puzzles/blocklogSolver.js');
  assert.equal(drafts.length, 40);
  assert.equal(new Set([...drafts, ...published].map(row => row.name)).size, drafts.length + published.length);
  for (const data of drafts) {
    assert.equal(blocklog.checkData(data), null, data.name);
    assert.equal(blocklog.checkSolvable(data), null, data.name);
    assert.equal(solveBlocklog(data).logicalOnly, true, data.name);
    assert.ok(data.numColor <= 8 && data.colors.length === data.numColor + 1, data.name);
    // Lone 1s give themselves away: keep them a minority.
    const clues = cluesOf(data.information);
    assert.ok(clues.filter(c => c.n === 1).length <= clues.length / 4, data.name);
  }
});

test('the migrations add the drafts to an existing database once', async () => {
  const count = () => Puzzle.count({ where: { type: 'blocklog', name: names } });

  // Fresh database: the seed adds them itself.
  await up();
  assert.equal(await count(), 0);

  await Puzzle.create({ type: 'nonogram', name: 'old-one', difficulty: 1, data: { width: 1, height: 1, numColor: 1, colors: ['#000000', '#ffffff'], solution: [[1]] } });
  const admin = await User.create({ username: 'boss', email: 'b@example.test', password: 'secret123A', role: 'Admin', emailVerified: true });

  await up();
  await up(); // idempotent
  assert.equal(await count(), 40);
  for (const row of await Puzzle.findAll({ where: { type: 'blocklog' } })) {
    assert.equal(row.UserId, admin.id, row.name);
    assert.equal(row.status, 'pending', row.name);
    assert.equal(row.publishedAt, null, row.name);
    assert.equal(Boolean(row.aiGenerated), true, row.name);
    assert.ok(Number(row.score) > 0, row.name);
    assert.ok(row.width > 0 && row.height > 0 && row.numColor > 0, row.name);
  }

  for (const m of migrations) await m.down(qi);
  assert.equal(await count(), 0);
});
