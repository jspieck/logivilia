// Migration 20261230-03 puts the redrawn pictures into existing databases:
// only over unpublished AI drafts, which return to the review queue.

process.env.NODE_ENV = 'test';

const { test, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');

const { sequelize, Puzzle, PuzzleProgress, User } = require('../models');
const { resetDatabase } = require('../migrator');
const { REWORKED, up } = require('../migrations/20261230-03-reworked-pictures');

const qi = sequelize.getQueryInterface();
const oldData = { width: 2, height: 1, numColor: 1, colors: ['#000000', '#ffffff'], information: [[2, 2]], solution: [[1, 1]] };

beforeEach(() => resetDatabase());
after(() => sequelize.close());

const addOld = (extra = {}) => Promise.all(REWORKED.map(({ type, row }) =>
  Puzzle.create({ type, name: row.name, difficulty: 1, data: oldData, status: 'pending', aiGenerated: true, score: 5, ...extra })));

test('unpublished drafts get the new picture and wait for review', async () => {
  const [first] = await addOld({ status: 'rejected', reviewNote: 'Bitte neu zeichnen' });
  const user = await User.create({ username: 'boss', email: 'b@example.test', password: 'secret123A', role: 'Admin', emailVerified: true });
  await PuzzleProgress.create({ UserId: user.id, PuzzleId: first.id, state: {} });

  await up(qi);
  await up(qi); // idempotent
  assert.equal(await Puzzle.count(), 4);
  assert.equal(await PuzzleProgress.count(), 0);
  for (const { type, row } of REWORKED) {
    const puzzle = await Puzzle.findOne({ where: { type, name: row.name } });
    assert.deepEqual(puzzle.data.solution, row.solution, row.name);
    assert.equal(puzzle.status, 'pending', row.name);
    assert.equal(puzzle.reviewNote, null, row.name);
    assert.equal(puzzle.publishedAt, null, row.name);
    assert.equal(puzzle.width, row.width, row.name);
    assert.equal(puzzle.height, row.height, row.name);
    assert.equal(Boolean(puzzle.tiled), Boolean(row.tiles), row.name);
    assert.ok(Number(puzzle.score) > 5, row.name);
  }
});

test('published puzzles and puzzles by people are left alone', async () => {
  await addOld({ status: 'published' });
  await addOld({ aiGenerated: false });
  await up(qi);
  for (const puzzle of await Puzzle.findAll()) assert.deepEqual(puzzle.data, oldData, puzzle.name);
});
