// Open-ended difficulty score (shared/puzzles/difficultyScore.js): the
// formula, the editor analysis, the score the server stores on save and the
// all-time board (GET /puzzles/records/:type).

process.env.NODE_ENV = 'test';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const createApp = require('../createApp');
const { sequelize, User, Puzzle } = require('../models');
const { resetDatabase } = require('../migrator');
const { testOutbox } = require('../controllers/AuthenticationController');
const nonograms = require('../seed/nonograms.json');
const linelogs = require('../seed/linelogs.json');

const app = createApp();
const api = () => request(app);

let score;
let nonogramEditor;
let linelogEditor;

async function register (name) {
  const res = await api().post('/api/register').send({ username: name, email: `${name}@example.com`, password: 'secret123' });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const mail = testOutbox.findLast(m => m.to === `${name}@example.com`);
  const token = mail.text.match(/\/verify\/([a-f0-9]+)/)[1];
  assert.equal((await api().post(`/api/verify/${token}`)).status, 200);
  return { id: res.body.user.id, auth: `Bearer ${res.body.token}` };
}

const seedNonogram = name => {
  const p = nonograms.find(n => n.name === name);
  return { type: 'nonogram', name: p.name, difficulty: p.difficulty, width: p.width, height: p.height, numColor: p.numColor, colors: p.colors, solution: p.solution };
};
const grid = p => p.solution.slice(0, p.height).map(row => row.slice(0, p.width).map(Number));

let creator, admin;

before(async () => {
  score = await import('../../shared/puzzles/difficultyScore.js');
  nonogramEditor = await import('../../shared/puzzles/nonogramEditor.js');
  linelogEditor = await import('../../shared/puzzles/linelogEditor.js');
  await resetDatabase();
  creator = await register('maker');
  admin = await register('boss');
  await User.update({ role: 'Admin' }, { where: { id: admin.id } });
});

after(() => sequelize.close());

describe('formula', () => {
  test('grows with size, rounds, probes and search, with no upper limit', () => {
    const base = { width: 10, height: 10, colours: 1, rounds: 4 };
    const plain = score.nonogramScore(base);
    assert.equal(plain, 400);
    assert.ok(score.nonogramScore({ ...base, width: 20, height: 20 }) > plain);
    assert.ok(score.nonogramScore({ ...base, colours: 3 }) > plain);
    assert.ok(score.nonogramScore({ ...base, rounds: 9 }) > plain);
    assert.ok(score.nonogramScore({ ...base, probes: 3 }) > plain);
    assert.ok(score.nonogramScore({ ...base, nodes: 100 }) > score.nonogramScore({ ...base, probes: 3 }));
    // Big and hard: far past millions.
    assert.ok(score.nonogramScore({ width: 100, height: 100, colours: 8, rounds: 500, probes: 2000, nodes: 1e5 }) > 1e12);
  });

  test('linelog: longer paths and more guessing score higher', () => {
    const plain = score.linelogScore({ lengths: [3, 3, 1], colours: 1 });
    assert.ok(score.linelogScore({ lengths: [6, 1], colours: 1 }) > score.linelogScore({ lengths: [3, 3, 1], colours: 1 }) - 1);
    assert.ok(score.linelogScore({ lengths: [3, 3, 1], colours: 1, guesses: 2 }) === plain * 3);
    assert.deepEqual(score.pathLengths([[3, 0, 3], [1, 0, 0], [2, 2, 0]]).sort(), [1, 2, 3]);
  });

  test('the seed puzzles: starters low, the hard ones in the millions', () => {
    const scoreOf = (name, width) => score.puzzleScore('nonogram', nonograms.find(n => n.name === name && (!width || n.width === width)));
    assert.equal(scoreOf('Glocke'), 50);
    assert.ok(scoreOf('Schlüssel', 25) > 1e7);
    assert.ok(scoreOf('Fredi') > scoreOf('Glocke'));
    const linelog = score.puzzleScore('linelog', linelogs.find(l => l.name === 'Fruchtiges Duo'));
    assert.ok(linelog > 1e6, String(linelog));
    assert.equal(score.puzzleScore('logical', {}), null);
  });

  test('the editor analysis gives the same number as the server', () => {
    const p = nonograms.find(n => n.name === 'Fredi');
    const analysis = nonogramEditor.analyze(grid(p), { colourCount: p.numColor });
    assert.equal(analysis.status, 'unique');
    assert.equal(analysis.score, score.puzzleScore('nonogram', p));

    const l = linelogs.find(n => n.name === 'Papierquelle');
    const picture = grid(l);
    const information = l.information.slice(0, l.height).map(row => row.slice(0, l.width).map(Number));
    const paths = linelogEditor.layoutFor(picture, information);
    const result = linelogEditor.analyze(picture, paths);
    assert.equal(result.status, 'unique');
    assert.equal(result.score, score.puzzleScore('linelog', l));
  });
});

describe('server', () => {
  let hardId, easyId;

  test('a save stores the score; a rename keeps it', async () => {
    const hard = await api().post('/api/puzzles').set('Authorization', admin.auth).send(seedNonogram('Fredi'));
    assert.equal(hard.status, 200, JSON.stringify(hard.body));
    hardId = hard.body.id;
    assert.equal(hard.body.score, score.puzzleScore('nonogram', seedNonogram('Fredi')));

    const easy = await api().post('/api/puzzles').set('Authorization', creator.auth).send(seedNonogram('Glocke'));
    easyId = easy.body.id;
    assert.equal(easy.body.score, 50);

    await Puzzle.update({ score: 7 }, { where: { id: easyId } });
    const renamed = await api().put(`/api/puzzles/${easyId}`).set('Authorization', creator.auth).send({ name: 'Glöckchen' });
    assert.equal(renamed.status, 200);
    assert.equal(renamed.body.score, 7);
    // A changed picture is scored again.
    const changed = await api().put(`/api/puzzles/${easyId}`).set('Authorization', creator.auth).send({ solution: seedNonogram('Sanduhr').solution });
    assert.equal(changed.status, 200, JSON.stringify(changed.body));
    assert.equal(changed.body.score, score.puzzleScore('nonogram', seedNonogram('Sanduhr')));
  });

  test('the board lists published puzzles; "mine" includes pending ones', async () => {
    const guest = await api().get('/api/puzzles/records/nonogram');
    assert.equal(guest.status, 200);
    assert.deepEqual(guest.body.top.map(e => e.id), [hardId]);
    assert.equal(guest.body.mine, null);
    assert.equal(guest.body.top[0].status, undefined);

    const mine = await api().get('/api/puzzles/records/nonogram').set('Authorization', creator.auth);
    assert.equal(mine.body.mine.id, easyId);
    assert.equal(mine.body.mine.status, 'pending');

    assert.equal((await api().get('/api/puzzles/records/logical')).status, 400);
  });

  test('the migration scores puzzles that have none', async () => {
    await Puzzle.update({ score: null }, { where: { id: hardId } });
    const { backfillScores } = require('../migrations/20261220-02-difficulty-score');
    await backfillScores(sequelize.getQueryInterface());
    const row = await Puzzle.findByPk(hardId);
    assert.equal(Number(row.score), score.puzzleScore('nonogram', seedNonogram('Fredi')));
  });
});
