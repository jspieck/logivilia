// Blocklog editor (shared/puzzles/blocklogEditor.js): numbers for a painted
// picture, the blocks of saved numbers, and that what the editor sends is
// accepted by the server and waits for review.

process.env.NODE_ENV = 'test';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const createApp = require('../createApp');
const { sequelize, User } = require('../models');
const { resetDatabase } = require('../migrator');
const { testOutbox } = require('../controllers/AuthenticationController');

let ed;
let plugin;
before(async () => {
  ed = await import('../../shared/puzzles/blocklogEditor.js');
  plugin = (await import('../../shared/puzzles/blocklog.js')).default;
});

// 10x8: a two-colour house on white.
const house = () => [
  [0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
  [0, 0, 0, 1, 1, 1, 1, 0, 0, 0],
  [0, 0, 1, 1, 1, 1, 1, 1, 0, 0],
  [0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
  [0, 0, 2, 2, 2, 2, 2, 2, 0, 0],
  [0, 0, 2, 0, 0, 2, 2, 2, 0, 0],
  [0, 0, 2, 0, 0, 2, 2, 2, 0, 0],
  [0, 0, 2, 2, 2, 2, 2, 2, 0, 0]
];

// The picture with one cell inside a block of two or more painted over.
const spoiled = (picture, rects) => {
  const r = rects.find(b => b.w * b.h > 1);
  const [x, y] = r.cx === r.x && r.cy === r.y ? [r.x + r.w - 1, r.y + r.h - 1] : [r.x, r.y];
  return picture.map((row, yy) => row.map((v, xx) => (xx === x && yy === y ? (v === 1 ? 2 : 1) : v)));
};

const asPuzzle = (picture, information) => ({
  width: picture[0].length,
  height: picture.length,
  numColor: 2,
  colors: ['#b91c1c', '#78716c', '#ffffff'],
  information,
  solution: picture
});

describe('blocklog editor logic', () => {
  test('generated numbers are valid, unique and paint the picture', () => {
    const picture = house();
    for (const seed of [1, 2, 3]) {
      const { information, rects } = ed.generateNumbers(picture, { seed });
      const data = asPuzzle(picture, information);
      assert.equal(plugin.checkData(data), null);
      assert.equal(plugin.checkSolvable(data), null);
      // One block per number, together covering the grid once.
      assert.equal(rects.length, ed.statsOf(information).blocks);
      assert.equal(rects.reduce((sum, r) => sum + r.w * r.h, 0), 80);
      rects.forEach(r => assert.equal(information[r.cy][r.cx], r.w * r.h));
    }
  });

  test('another seed gives another cut; the largest block is respected', () => {
    const picture = house();
    const a = ed.generateNumbers(picture, { seed: 1 });
    const b = ed.generateNumbers(picture, { seed: 7 });
    assert.notDeepEqual(a.information, b.information);
    const small = ed.generateNumbers(picture, { seed: 1, maxArea: 4 });
    assert.ok(ed.statsOf(small.information).max <= 4);
    // Out-of-range values are clamped, not passed on.
    assert.ok(ed.statsOf(ed.generateNumbers(picture, { maxArea: 1000 }).information).max <= ed.MAX_MAX_AREA);
  });

  test('layoutFor finds the blocks of saved numbers, and only for their picture', () => {
    const picture = house();
    const { information, rects } = ed.generateNumbers(picture, { seed: 4 });
    const sort = list => [...list].sort((p, q) => p.cy - q.cy || p.cx - q.cx);
    assert.deepEqual(sort(ed.layoutFor(picture, information)), sort(rects));
    assert.equal(ed.layoutFor(spoiled(picture, rects), information), null);
  });

  test('numbersFit checks size and total', () => {
    const picture = house();
    const { information } = ed.generateNumbers(picture);
    assert.equal(ed.numbersFit(picture, information), true);
    assert.equal(ed.numbersFit(picture.slice(1), information), false);
    assert.equal(ed.numbersFit(picture, information.map(row => row.map(() => 0))), false);
    assert.equal(ed.numbersFit(picture, null), false);
  });

  test('suggested difficulty follows the solving steps, not the size', () => {
    const easy = ed.generateNumbers(house()).information;
    assert.equal(ed.suggestDifficulty(easy), 1);
    // One 900-cell block: huge, but a single step.
    const one = Array.from({ length: 30 }, () => new Array(30).fill(0));
    one[3][4] = 900;
    assert.equal(ed.suggestDifficulty(one), 1);
    // 2x2 with two dominoes that fit both ways: not unique, no suggestion.
    assert.equal(ed.suggestDifficulty([[2, 0], [0, 2]]), null);
  });
});

describe('saving from the editor', () => {
  const app = createApp();
  const api = () => request(app);
  let creator;

  before(async () => {
    await resetDatabase();
    const res = await api().post('/api/register').send({ username: 'blockmaker', email: 'blockmaker@example.com', password: 'secret123' });
    const token = testOutbox.findLast(m => m.to === 'blockmaker@example.com').text.match(/\/verify\/([a-f0-9]+)/)[1];
    await api().post(`/api/verify/${token}`);
    await User.update({ role: 'User' }, { where: { id: res.body.user.id } });
    creator = `Bearer ${res.body.token}`;
  });

  after(() => sequelize.close());

  test('a blocklog draft is kept, and the submitted puzzle waits for review', async () => {
    const picture = house();
    const { information, rects } = ed.generateNumbers(picture, { seed: 2 });
    const state = { name: 'Häuschen', fills: ['#b91c1c', '#78716c'], background: '#ffffff', picture, information, rects };
    const draft = await api().post('/api/drafts').set('Authorization', creator).send({ type: 'blocklog', name: 'Häuschen', state });
    assert.equal(draft.status, 200, JSON.stringify(draft.body));

    const created = await api().post('/api/puzzles').set('Authorization', creator).send({
      type: 'blocklog', name: 'Häuschen', difficulty: 1, draftId: draft.body.id, ...asPuzzle(picture, information)
    });
    assert.equal(created.status, 200, JSON.stringify(created.body));
    assert.equal(created.body.status, 'pending');
    assert.equal((await api().get(`/api/drafts/${draft.body.id}`).set('Authorization', creator)).status, 404);

    // The editor reopens it from its source.
    const source = await api().get(`/api/puzzles/${created.body.id}/source`).set('Authorization', creator);
    assert.equal(source.status, 200, JSON.stringify(source.body));
    assert.ok(ed.layoutFor(source.body.solution.map(r => r.map(Number)), source.body.information));
  });

  test('numbers for another picture are refused', async () => {
    const picture = house();
    const { information, rects } = ed.generateNumbers(picture, { seed: 2 });
    const other = spoiled(picture, rects);
    const created = await api().post('/api/puzzles').set('Authorization', creator).send({
      type: 'blocklog', name: 'Falsch', difficulty: 1, ...asPuzzle(other, information)
    });
    assert.equal(created.status, 400);
  });
});
