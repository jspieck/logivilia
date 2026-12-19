// Story mode ("Fälle", audit B1b): the case files of Fall 1, the Kopfnuss
// checks, the API (no answers sent, answers checked on the server),
// recording progress with its unlock rules, guest upload and the XP.

process.env.NODE_ENV = 'test';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const request = require('supertest');

const createApp = require('../createApp');
const { sequelize, Puzzle, PuzzleSolve, StoryProgress } = require('../models');
const { resetDatabase } = require('../migrator');
const story = require('../utils/story');
const { checkNut, publicNut, normalizeAnswer } = require('../utils/storyNuts');

const app = createApp();
const api = () => request(app);
const CASE = 's1-01-zug';
const FILES = path.join(__dirname, '..', 'story', CASE);
const puzzles = JSON.parse(fs.readFileSync(path.join(FILES, 'puzzles.json'), 'utf8'));
const riddle = id => puzzles.find(p => p.id === id);

/** A correct answer for every riddle of Fall 1. */
function answerOf (r) {
  if (r.type === 'nonogram' || r.type === 'linelog') return r.data.solution;
  if (r.type === 'logical') return r.data.solution;
  switch (r.engine) {
    case 'answer': return { value: r.data.answer };
    case 'spot': return { points: r.data.targets.map(t => [t.rect[0] + 1, t.rect[1] + 1]) };
    case 'arrange': return Object.fromEntries(r.data.pieces.map(p => [p.id, { at: p.home, rot: 0 }]));
    case 'slide': return { moves: r.data.solution };
    case 'matches': return { sticks: [['a', 'b', 'c', 'd', 'e', 'f'], ['h', 'v'], ['b', 'c', 'f', 'g'], ['t', 'u'], ['b', 'c', 'f', 'g']] };
  }
}

// An order that meets every unlock rule (the turning point after the
// required riddles of Wartesaal and Vorplatz, the train after it).
const ORDER = ['r02', 'r03', 'r01', 'r04', 'r05', 'r06', 'r07', 'r08', 'r09', 'r10', 'r11', 'r12', 'r13', 'r14'];

before(async () => {
  await resetDatabase();
  await story.syncStory({ strict: true });
});

after(async () => {
  await sequelize.close();
});

describe('case files', () => {
  test('sync writes the four board riddles as status story, once', async () => {
    const rows = await Puzzle.findAll({ where: { status: 'story' }, order: [['tutorialKey', 'ASC']] });
    assert.deepEqual(rows.map(r => r.tutorialKey), ['r01', 'r04', 'r07', 'r13', 'r14'].map(id => `story:${CASE}:${id}`));
    assert.deepEqual(await story.syncStory({ strict: true }), { created: 0, updated: 0, skipped: [] });
  });

  test('every riddle accepts its answer and the engines reject wrong ones', () => {
    for (const r of puzzles.filter(p => p.type === 'nut')) {
      assert.equal(checkNut(r, answerOf(r)).solved, true, r.id);
    }
    assert.equal(checkNut(riddle('r02'), { value: '1' }).solved, false);
    assert.equal(checkNut(riddle('r12'), { value: '21.30' }).solved, true);
    assert.equal(checkNut(riddle('r12'), { value: '21:30 Uhr' }).solved, true);
    assert.equal(checkNut(riddle('r09'), { value: 'c' }).solved, true);
    assert.equal(normalizeAnswer(' 012 ', 'number'), '12');
  });

  test('spot reports the targets hit, misses cost nothing', () => {
    const r = riddle('r03');
    const one = checkNut(r, { points: [[1, 1], [r.data.targets[0].rect[0] + 1, r.data.targets[0].rect[1] + 1]] });
    assert.equal(one.solved, false);
    assert.deepEqual(one.hits.map(h => h.id), [r.data.targets[0].id]);
  });

  test('arrange needs every piece at home and turned right', () => {
    const r = riddle('r11');
    const right = answerOf(r);
    assert.equal(checkNut(r, { ...right, e: { at: [1, 2], rot: 90 } }).solved, false);
    assert.equal(checkNut(r, { ...right, e: { at: [1, 2], rot: 360 } }).solved, true);
    assert.equal(checkNut(r, { ...right, b: { at: [1, 1], rot: 0 } }).solved, false);
  });

  test('slide replays the moves: crates only along their length, nothing through walls', () => {
    const r = riddle('r06');
    assert.equal(checkNut(r, { moves: [['T', 3, 0]] }).solved, false);
    assert.equal(checkNut(r, { moves: [['V1', 1, 0]] }).solved, false);
    assert.equal(checkNut(r, { moves: [['V1', 0, 2], ['H3', -1, 0], ['H4', -1, 0], ['V2', 0, 2], ['T', 2, 0], ['T', 1, 0]] }).solved, true);
  });

  test('matches: exactly one stick moved, the equation must be true', () => {
    const r = riddle('r08');
    const minus = [['a', 'b', 'c', 'd', 'e', 'f', 'g'], ['h'], ['b', 'c', 'f', 'g'], ['t', 'u'], ['b', 'c', 'f', 'g']];
    assert.equal(checkNut(r, { sticks: minus }).solved, true);
    assert.equal(checkNut(r, { sticks: [['a', 'c', 'd', 'e', 'f', 'g'], ['h', 'v'], ['b', 'c', 'f', 'g'], ['t', 'u'], ['b', 'c', 'f', 'g']] }).solved, false, 'unchanged');
    assert.equal(checkNut(r, { sticks: [['b', 'c'], ['h', 'v'], ['b', 'c', 'f', 'g'], ['t', 'u'], ['a', 'b', 'c', 'd', 'g']] }).solved, false, 'several sticks');
  });

  test('public view leaves the answers out', () => {
    for (const r of puzzles.filter(p => p.type === 'nut')) {
      const data = publicNut(r);
      for (const field of ['answer', 'answers', 'explanation', 'solution', 'targets']) assert.equal(data[field], undefined, `${r.id}.${field}`);
      if (r.engine === 'arrange') assert.ok(data.pieces.every(p => p.home === undefined));
    }
  });
});

describe('API', () => {
  let auth;
  let userId;
  const solve = (id, body, withAuth = true) => {
    const req = api().post(`/api/story/cases/${CASE}/riddles/${id}/solve`);
    if (withAuth) req.set('Authorization', auth);
    return req.send(body);
  };

  before(async () => {
    const res = await api().post('/api/register').send({ username: 'lehrling', email: 'lehrling@example.com', password: 'secret123' });
    auth = `Bearer ${res.body.token}`;
    userId = res.body.user.id;
  });

  test('lists the case and sends it without answers', async () => {
    const list = await api().get('/api/story/cases');
    assert.equal(list.status, 200);
    assert.deepEqual(list.body.cases.map(c => c.id), [CASE]);
    assert.equal(list.body.cases[0].riddles, 14);
    const res = await api().get(`/api/story/cases/${CASE}`);
    assert.equal(res.status, 200);
    const text = JSON.stringify(res.body);
    assert.ok(!text.includes('"solution"'), 'no solutions');
    assert.ok(!text.includes('"answer":'), 'no answers');
    assert.ok(!text.includes('"answers"') && !text.includes('"targets"') && !text.includes('"home"'), 'no answer fields');
    const board = res.body.puzzles.find(p => p.id === 'r14');
    assert.ok(board.puzzleId);
    const shown = await api().get(`/api/puzzles/${board.puzzleId}`);
    assert.equal(shown.status, 200);
    assert.equal(shown.body.solution, undefined);
    assert.equal((await api().get('/api/story/cases/s1-99-nix')).status, 404);
  });

  test('story puzzles are not listed and solving them records no PuzzleSolve', async () => {
    const list = await api().get('/api/puzzles?type=nonogram');
    assert.ok(!JSON.stringify(list.body).includes('Die Anzeigetafel'));
  });

  test('guests get the check, nothing is recorded', async () => {
    const wrong = await solve('r02', { answer: { value: 3 } }, false);
    assert.deepEqual([wrong.status, wrong.body.solved, wrong.body.recorded], [200, false, false]);
    const right = await solve('r02', { answer: { value: '0' } }, false);
    assert.equal(right.body.solved, true);
    assert.equal(right.body.recorded, false);
    assert.match(right.body.explanation, /Endstation/);
    assert.equal(await StoryProgress.count(), 0);
  });

  test('unlock rules: riddles behind a locked exit or the turning point are not recorded', async () => {
    const early = await solve('r04', { answer: answerOf(riddle('r04')) });
    assert.equal(early.body.solved, true);
    assert.equal(early.body.recorded, false, 'Wartesaal is closed before r02 and r03');
    const turn = await solve('r11', { answer: answerOf(riddle('r11')) });
    assert.equal(turn.body.recorded, false, 'turning point needs the six riddles');
    const final = await solve('r14', { answer: answerOf(riddle('r14')) });
    assert.equal(final.body.recorded, false);
    assert.equal(final.body.caseSolved, false);
  });

  test('saving the state never adds solved riddles', async () => {
    const res = await api().put(`/api/users/me/story/${CASE}`).set('Authorization', auth)
      .send({ state: { solved: ['r02', 'r03'], cards: ['F2', 'XX'], lupen: 99, scene: 'wartesaal', found: ['gleis/lupe'] } });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.progress.state.solved, []);
    assert.deepEqual(res.body.progress.state.cards, ['F2']);
    assert.equal(res.body.progress.state.lupen, 20);
    assert.equal(res.body.progress.state.scene, 'wartesaal');
    assert.equal((await api().put(`/api/users/me/story/${CASE}`).send({ state: {} })).status, 403);
  });

  test('playing through records every riddle, solves the case and gives XP', async () => {
    const before = (await api().get(`/api/users/${userId}`).set('Authorization', auth)).body.level;
    for (const id of ORDER) {
      const res = await solve(id, { answer: answerOf(riddle(id)), assisted: false });
      assert.equal(res.body.solved, true, id);
      assert.equal(res.body.recorded, true, id);
    }
    const mine = (await api().get('/api/users/me/story').set('Authorization', auth)).body.progress[CASE];
    assert.equal(mine.state.solved.length, 14);
    assert.ok(mine.solvedAt);
    // Stars: no help on the final; the hidden Lupen and Kiki were not found
    // (only gleis/lupe was saved above).
    assert.deepEqual(mine.stars, { ohneTipp: true, lupen: false, kiki: false });
    assert.equal(mine.xp, 14 * 5 + 100 + 20);
    const level = (await api().get(`/api/users/${userId}`).set('Authorization', auth)).body.level;
    assert.ok(level);
    assert.equal(await PuzzleSolve.count({ where: { UserId: userId } }), 0);
    const summary = (await api().get(`/api/users/${userId}/achievements`).set('Authorization', auth)).body.level;
    assert.equal(summary.fromStory, 190);
    void before;
  });

  test('solving again changes nothing', async () => {
    const res = await solve('r14', { answer: answerOf(riddle('r14')), assisted: true });
    assert.equal(res.body.progress.xp, 190);
    assert.equal(res.body.progress.stars.ohneTipp, true);
  });

  test('guest upload merges and solves a case the guest finished', async () => {
    const res2 = await api().post('/api/register').send({ username: 'gast', email: 'gast@example.com', password: 'secret123' });
    const auth2 = `Bearer ${res2.body.token}`;
    const guest = {
      solved: ORDER,
      cards: ['F2', 'N2'],
      found: ['gleis/lupe', 'wartesaal/lupe', 'vorplatz/lupe', 'zug/lupe'],
      kiki: true,
      lupen: 2,
      finalAssisted: false
    };
    const up = await api().post('/api/users/me/story').set('Authorization', auth2).send({ cases: { [CASE]: guest, 's1-99-nix': {} } });
    assert.equal(up.status, 200);
    const p = up.body.progress[CASE];
    assert.equal(p.state.solved.length, 14);
    assert.deepEqual(p.stars, { ohneTipp: true, lupen: true, kiki: true });
    assert.equal(p.xp, 14 * 5 + 100 + 60);
    assert.equal((await api().post('/api/users/me/story').set('Authorization', auth2).send({ cases: [] })).status, 400);
  });

  test('the data export lists the story progress', async () => {
    const before = await StoryProgress.count({ where: { UserId: userId } });
    assert.equal(before, 1);
    const exported = await api().get(`/api/users/${userId}/export`).set('Authorization', auth);
    assert.equal(exported.body.storyCases[0].case, CASE);
  });
});
