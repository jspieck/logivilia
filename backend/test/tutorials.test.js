// Tutorial paths ("Lernen", audit B1): puzzles from backend/tutorials/*.json
// are synced as status 'tutorial', open to everyone but never listed, and
// solving them records nothing. Also checks the real tutorial files.

process.env.NODE_ENV = 'test';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');

const createApp = require('../createApp');
const { sequelize, Puzzle, PuzzleSolve, TutorialProgress } = require('../models');
const { resetDatabase } = require('../migrator');
const tutorials = require('../utils/tutorials');
const { testOutbox } = require('../controllers/AuthenticationController');

const app = createApp();
const api = () => request(app);
const REAL_DIR = path.join(__dirname, '..', 'tutorials');

const entry = (key, extra = {}) => ({
  key,
  name: `Lektion ${key}`,
  difficulty: 1,
  data: { width: 2, height: 1, numColor: 1, colors: ['#ffffff', '#000000'], solution: [[1, 0]] },
  ...extra
});

let dir;
const writeFiles = (nonogram) => {
  fs.writeFileSync(path.join(dir, 'nonogram.json'), JSON.stringify(nonogram));
};

before(async () => {
  await resetDatabase();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lv-tutorials-'));
  tutorials.setTutorialDir(dir);
});

after(async () => {
  tutorials.setTutorialDir(REAL_DIR);
  fs.rmSync(dir, { recursive: true, force: true });
  await sequelize.close();
});

describe('sync', () => {
  test('creates, then updates only what changed', async () => {
    writeFiles([entry('nonogram-01'), entry('nonogram-02', { difficulty: 2 })]);
    assert.deepEqual(await tutorials.syncTutorials({ strict: true }), { created: 2, updated: 0, skipped: [] });
    assert.deepEqual(await tutorials.syncTutorials({ strict: true }), { created: 0, updated: 0, skipped: [] });
    writeFiles([entry('nonogram-01', { name: 'Neu' }), entry('nonogram-02', { difficulty: 2 })]);
    assert.deepEqual(await tutorials.syncTutorials({ strict: true }), { created: 0, updated: 1, skipped: [] });
    const row = await Puzzle.findOne({ where: { tutorialKey: 'nonogram-01' } });
    assert.equal(row.name, 'Neu');
    assert.equal(row.status, 'tutorial');
  });

  test('skips broken entries (strict: throws)', async () => {
    writeFiles([entry('nonogram-01'), entry('nonogram-03', { data: { width: 2 } }), entry('linelog-04')]);
    const report = await tutorials.syncTutorials();
    assert.deepEqual(report.skipped, ['nonogram-03', 'linelog-04']);
    await assert.rejects(tutorials.syncTutorials({ strict: true }), /nonogram-03/);
  });
});

describe('API', () => {
  let id;
  before(async () => {
    writeFiles([entry('nonogram-01'), entry('nonogram-02', { difficulty: 2 })]);
    await tutorials.syncTutorials({ strict: true });
    id = (await Puzzle.findOne({ where: { tutorialKey: 'nonogram-01' } })).id;
  });

  test('GET /tutorials/:type lists the path in file order', async () => {
    const res = await api().get('/api/tutorials/nonogram');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.lessons.map(l => l.key), ['nonogram-01', 'nonogram-02']);
    assert.equal(res.body.lessons[0].id, id);
    assert.deepEqual((await api().get('/api/tutorials/linelog')).body.lessons, []);
    assert.equal((await api().get('/api/tutorials/sudoku')).status, 404);
  });

  test('guests can open and check a tutorial puzzle, but it is never listed', async () => {
    const shown = await api().get(`/api/puzzles/${id}`);
    assert.equal(shown.status, 200);
    assert.equal(shown.body.solution, undefined);
    assert.equal((await api().post(`/api/puzzles/${id}/check`).send({ answer: [[1, 0]] })).body.solved, true);
    const list = await api().get('/api/puzzles').query({ type: 'nonogram', page: 1, perPage: 100 });
    assert.ok(!list.body.items.some(p => p.id === id));
  });

  test('solving records nothing', async () => {
    const res = await api().post('/api/register').send({ username: 'learner', email: 'learner@example.com', password: 'secret123' });
    const token = testOutbox.findLast(m => m.to === 'learner@example.com').text.match(/\/verify\/([a-f0-9]+)/)[1];
    await api().post(`/api/verify/${token}`);
    const solve = await api().post(`/api/puzzles/${id}/solve`).set('Authorization', `Bearer ${res.body.token}`).send({ answer: [[1, 0]], seconds: 5 });
    assert.equal(solve.status, 200);
    assert.equal(solve.body.recorded, false);
    assert.equal(await PuzzleSolve.count({ where: { PuzzleId: id } }), 0);
  });
});

describe('progress on the account and the "Absolvent" badge', () => {
  const answer = [[1, 0]];
  let auth, userId;
  before(async () => {
    writeFiles([entry('nonogram-01'), entry('nonogram-02', { difficulty: 2 })]);
    await tutorials.syncTutorials({ strict: true });
    const res = await api().post('/api/register').send({ username: 'pupil', email: 'pupil@example.com', password: 'secret123' });
    auth = `Bearer ${res.body.token}`;
    userId = res.body.user.id;
  });

  test('guests get the check only; wrong answers record nothing', async () => {
    const guest = await api().post('/api/tutorials/nonogram-01/solve').send({ answer });
    assert.deepEqual(guest.body, { solved: true, recorded: false, newTiers: [] });
    const wrong = await api().post('/api/tutorials/nonogram-01/solve').set('Authorization', auth).send({ answer: [[0, 1]] });
    assert.equal(wrong.body.solved, false);
    assert.equal(wrong.body.recorded, false);
    assert.equal((await api().post('/api/tutorials/nonogram-99/solve').send({ answer })).status, 404);
    assert.deepEqual((await api().get('/api/users/me/tutorials').set('Authorization', auth)).body, { done: {} });
  });

  test('a solve finishes the lesson; the whole path reaches Bronze once', async () => {
    const first = await api().post('/api/tutorials/nonogram-01/solve').set('Authorization', auth).send({ answer });
    assert.equal(first.body.recorded, true);
    assert.deepEqual(first.body.newTiers, []);
    const last = await api().post('/api/tutorials/nonogram-02/solve').set('Authorization', auth).send({ answer });
    assert.deepEqual(last.body.newTiers.map(t => [t.key, t.tier]), [['graduate', 1]]);
    const again = await api().post('/api/tutorials/nonogram-02/solve').set('Authorization', auth).send({ answer });
    assert.deepEqual(again.body.newTiers, []);
    const done = (await api().get('/api/users/me/tutorials').set('Authorization', auth)).body.done;
    assert.deepEqual(Object.keys(done).sort(), ['nonogram-01', 'nonogram-02']);
    const badges = (await api().get(`/api/users/${userId}/achievements`).set('Authorization', auth)).body.badges;
    assert.deepEqual(badges.find(b => b.key === 'graduate').tier, 1);
  });

  test('guest progress is imported: unknown keys are ignored, dates kept', async () => {
    const before = (await api().get('/api/users/me/tutorials').set('Authorization', auth)).body.done['nonogram-01'];
    const res = await api().post('/api/users/me/tutorials').set('Authorization', auth)
      .send({ keys: ['nonogram-01', 'linelog-01', 'nonsense', 42] });
    assert.equal(res.status, 200);
    assert.deepEqual(Object.keys(res.body.done).sort(), ['nonogram-01', 'nonogram-02']);
    assert.equal(res.body.done['nonogram-01'], before);
    assert.equal((await api().post('/api/users/me/tutorials').set('Authorization', auth).send({ keys: 'x' })).status, 400);
    assert.equal((await api().post('/api/users/me/tutorials').send({ keys: [] })).status, 403);
  });

  test('export lists the lessons; deleting the account removes them', async () => {
    const exported = await api().get(`/api/users/${userId}/export`).set('Authorization', auth);
    assert.deepEqual(exported.body.tutorialLessons.map(l => l.lesson).sort(), ['nonogram-01', 'nonogram-02']);
    const deleted = await api().delete(`/api/users/${userId}`).set('Authorization', auth).send({ password: 'secret123' });
    assert.ok(deleted.status < 300, JSON.stringify(deleted.body));
    assert.equal(await TutorialProgress.count({ where: { UserId: userId } }), 0);
  });

  test('learnMetrics counts a path when all its lessons are done, dated by the last', () => {
    const { learnMetrics } = require('../utils/achievements');
    const done = [
      { lessonKey: 'a-01', doneAt: new Date('2026-12-01') },
      { lessonKey: 'a-02', doneAt: new Date('2026-12-03') },
      { lessonKey: 'b-01', doneAt: new Date('2026-12-02') }
    ];
    const result = learnMetrics(done, { a: ['a-01', 'a-02'], b: ['b-01', 'b-02'], c: [] }, { tutorialPaths: [1, 2, 3] });
    assert.equal(result.tutorialPaths.value, 1);
    assert.deepEqual(result.tutorialPaths.dates, [new Date('2026-12-03'), null, null]);
  });
});

test('the real tutorial files are valid and unique', async () => {
  tutorials.setTutorialDir(REAL_DIR);
  try {
    const report = await tutorials.syncTutorials({ strict: true });
    assert.deepEqual(report.skipped, []);
  } finally {
    tutorials.setTutorialDir(dir);
  }
});
