// Rätselhefte (GET /api/booklets, /api/booklets/:slug; utils/booklets.js):
// sets built from published puzzles by the rules in booklets/booklets.json.

process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const createApp = require('../createApp');
const { sequelize, Puzzle } = require('../models');
const { resetDatabase } = require('../migrator');
const puzzles = require('../puzzles');
const { toPuzzleRow } = require('../utils/legacyPuzzles');
const { definitions, fits, clearBookletCache } = require('../utils/booklets');
const seed = {
  nonogram: require('../seed/nonograms.json'),
  linelog: require('../seed/linelogs.json'),
  logical: require('../seed/logicals.json')
};

const app = createApp();

before(async () => {
  await puzzles.ready;
  await resetDatabase();
  for (const [type, rows] of Object.entries(seed)) {
    for (const [i, row] of rows.slice(0, 40).entries()) {
      await Puzzle.create({ ...toPuzzleRow(type, row, i + 1), UserId: null });
    }
  }
  clearBookletCache();
});
after(() => sequelize.close());

test('booklets.json is valid', () => {
  const list = definitions();
  assert.ok(list.length >= 1);
  for (const def of list) {
    assert.ok(def.title.en, `${def.slug} has an English title`);
    const total = def.sections.reduce((sum, s) => sum + s.count, 0);
    assert.ok(total >= 8 && total <= 12, `${def.slug} plans 8-12 puzzles (${total})`);
  }
});

test('fits() checks type, difficulty, size and colours', () => {
  const section = { type: 'nonogram', count: 1, difficulty: [1, 2], maxSize: [10, 10], colors: [1, 1] };
  assert.ok(fits(section, { type: 'nonogram', difficulty: 1, width: 10, height: 5, numColor: 1 }));
  assert.ok(!fits(section, { type: 'linelog', difficulty: 1, width: 10, height: 5, numColor: 1 }));
  assert.ok(!fits(section, { type: 'nonogram', difficulty: 3, width: 10, height: 5, numColor: 1 }));
  assert.ok(!fits(section, { type: 'nonogram', difficulty: 1, width: 15, height: 5, numColor: 1 }));
  assert.ok(!fits(section, { type: 'nonogram', difficulty: 1, width: 10, height: 5, numColor: 2 }));
  const logic = { type: 'logical', count: 1, difficulty: [1, 5], maxCategories: 4, maxValues: 4 };
  const attrs = (n, m) => Array.from({ length: n }, () => ({ name: 'x', values: Array(m).fill('v') }));
  assert.ok(fits(logic, { type: 'logical', difficulty: 2, attributes: attrs(4, 4) }));
  assert.ok(!fits(logic, { type: 'logical', difficulty: 2, attributes: attrs(5, 4) }));
});

test('the list offers sets without clues or solutions, no puzzle twice', async () => {
  const res = await request(app).get('/api/booklets').expect(200);
  assert.ok(res.body.length >= 1, 'at least one set');
  const seen = new Set();
  for (const b of res.body) {
    assert.ok(b.puzzles.length >= 4 && b.puzzles.length <= 12);
    assert.equal(b.puzzleCount, b.puzzles.length);
    for (const p of b.puzzles) {
      assert.ok(!seen.has(p.id), `puzzle ${p.id} is in two sets`);
      seen.add(p.id);
    }
  }
  const text = JSON.stringify(res.body);
  for (const field of ['solution', 'rowClues', 'clues']) {
    assert.ok(!text.includes(`"${field}"`), `list must not send ${field}`);
  }
});

test('one set has its puzzles to print and their solutions', async () => {
  const [first] = (await request(app).get('/api/booklets').expect(200)).body;
  const res = await request(app).get(`/api/booklets/${first.slug}`).expect(200);
  assert.equal(res.body.slug, first.slug);
  assert.equal(res.body.puzzles.length, first.puzzles.length);
  for (const p of res.body.puzzles) {
    assert.equal(p.solution, undefined, 'the puzzle itself carries no solution');
    assert.ok(res.body.solutions[p.id], `solution of ${p.id}`);
    if (p.type === 'nonogram') {
      assert.ok(Array.isArray(p.rowClues));
      assert.equal(res.body.solutions[p.id].length, Number(p.height));
    }
  }
});

test('an unpublished puzzle never lands in a set', async () => {
  const row = toPuzzleRow('nonogram', seed.nonogram[0], 999);
  const hidden = await Puzzle.create({ ...row, UserId: null, status: 'pending', difficulty: 1 });
  clearBookletCache();
  const res = await request(app).get('/api/booklets').expect(200);
  assert.ok(!res.body.some(b => b.puzzles.some(p => p.id === hidden.id)));
});

test('an unknown set is a 404', async () => {
  const res = await request(app).get('/api/booklets/gibt-es-nicht').expect(404);
  assert.equal(res.body.code, 'BOOKLET_NOT_FOUND');
});
