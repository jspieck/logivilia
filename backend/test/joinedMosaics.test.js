// The mosaics put together from old numbered nonograms (seed/joinedMosaics.json):
// each tile is exactly one of the old parts, migration 20261230-01 adds them
// to the review queue once, and approving one marks it as solved for the
// users who solved every part (utils/mosaicSolves.js).

process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const createApp = require('../createApp');
const { sequelize, User, Puzzle, PuzzleSolve } = require('../models');
const { resetDatabase } = require('../migrator');
const { testOutbox } = require('../controllers/AuthenticationController');
const { toPuzzleRow } = require('../utils/legacyPuzzles');
const joined = require('../seed/joinedMosaics.json');
const nonograms = require('../seed/nonograms.json');
const migration = require('../migrations/20261230-01-joined-mosaics');

const PARTS = {
  'Mag Karotten': [0, 1, 2, 3],
  Frosch: [0, 1, 2, 3],
  'Känguru der Eiche': [0, 1, 2, 3],
  Flamingo: [1, 2]
};
const qi = sequelize.getQueryInterface();
const api = () => request(createApp());
const day = n => new Date(Date.UTC(2026, 0, n));

before(() => resetDatabase());
after(() => sequelize.close());

test('every joined mosaic is valid and its tiles are the old parts', async () => {
  const nonogram = (await import('../../shared/puzzles/nonogram.js')).default;
  const { tilesOf, sliceGrid } = await import('../../shared/puzzles/tiles.js');
  assert.deepEqual(joined.map(r => r.name), Object.keys(PARTS));
  for (const { name, difficulty, date, ...data } of joined) {
    assert.equal(nonogram.checkData(data), null, name);
    assert.equal(nonogram.checkSolvable(data), null, name);
    const tiles = tilesOf(data);
    assert.equal(tiles.length, PARTS[name].length, name);
    tiles.forEach((tile, i) => {
      const part = nonograms.find(p => p.name === `${name}-${PARTS[name][i]}`);
      assert.deepEqual(sliceGrid(data.solution, tile), part.solution, part.name);
      assert.deepEqual(data.colors, part.colors, part.name);
    });
  }
});

test('approving a joined mosaic keeps the solves of its parts', async () => {
  // Fresh database: the seed adds them itself.
  await migration.up(qi);
  assert.equal(await Puzzle.count({ where: { name: migration.NAMES } }), 0);

  const user = {};
  for (const name of ['boss', 'all', 'some']) {
    const res = await api().post('/api/register').send({ username: name, email: `${name}@example.com`, password: 'secret123' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const mail = testOutbox.findLast(m => m.to === `${name}@example.com`);
    await api().post(`/api/verify/${mail.text.match(/\/verify\/([a-f0-9]+)/)[1]}`);
    user[name] = { id: res.body.user.id, auth: `Bearer ${res.body.token}` };
  }
  await User.update({ role: 'Admin' }, { where: { id: user.boss.id } });

  const parts = [];
  for (const row of nonograms.filter(p => /^Mag Karotten-\d$/.test(p.name))) {
    parts.push(await Puzzle.create(toPuzzleRow('nonogram', row, null)));
  }
  assert.equal(parts.length, 4);
  // Renamed on the site: still found.
  await parts[0].update({ name: 'Hase oben links' });

  await migration.up(qi);
  await migration.up(qi); // idempotent
  assert.equal(await Puzzle.count({ where: { name: migration.NAMES } }), 4);
  const mosaic = await Puzzle.findOne({ where: { name: 'Mag Karotten' } });
  assert.equal(mosaic.status, 'pending');
  assert.equal(mosaic.publishedAt, null);
  assert.equal(Boolean(mosaic.aiGenerated), false);
  assert.equal(Boolean(mosaic.tiled), true);
  assert.equal(mosaic.width, 20);
  assert.equal(mosaic.UserId, user.boss.id);
  assert.ok(Number(mosaic.score) > 0);

  // Solved after the migration, before the approval.
  const solve = (who, i) => ({ UserId: user[who].id, PuzzleId: parts[i].id, bestSeconds: 30, createdAt: day(i + 1), updatedAt: day(i + 1) });
  await PuzzleSolve.bulkCreate([0, 1, 2, 3].map(i => solve('all', i)));
  await PuzzleSolve.bulkCreate([0, 1, 2].map(i => solve('some', i)));

  const approve = p => api().post(`/api/admin/puzzles/${p.id}/review`).set('Authorization', user.boss.auth).send({ decision: 'approve' });
  const res = await approve(mosaic);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.status, 'published');

  const carried = await PuzzleSolve.findAll({ where: { PuzzleId: mosaic.id }, raw: true });
  assert.deepEqual(carried.map(s => s.UserId), [user.all.id]);
  // On the day of the last part, without a time.
  assert.equal(new Date(carried[0].createdAt).getTime(), day(4).getTime());
  assert.equal(carried[0].bestSeconds, null);
  // The parts and their solves are untouched.
  assert.equal(await PuzzleSolve.count({ where: { PuzzleId: parts.map(p => p.id) } }), 7);

  // A mosaic whose parts are not on the site: nobody gets it.
  const frog = await Puzzle.findOne({ where: { name: 'Frosch' } });
  assert.equal((await approve(frog)).status, 200);
  assert.equal(await PuzzleSolve.count({ where: { PuzzleId: frog.id } }), 0);

  // Down keeps the solved one.
  await migration.down(qi);
  assert.deepEqual((await Puzzle.findAll({ where: { name: migration.NAMES } })).map(p => p.name), ['Mag Karotten']);
});
