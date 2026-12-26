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
const blocklogs = require('../seed/blocklogs.json');

const app = createApp();
const api = () => request(app);

let score;
let solver;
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
const rowOf = name => {
  const { type, name: title, difficulty, ...data } = seedNonogram(name);
  return { type, name: title, difficulty, data };
};
const grid = p => p.solution.slice(0, p.height).map(row => row.slice(0, p.width).map(Number));

let creator, admin;

before(async () => {
  score = await import('../../shared/puzzles/difficultyScore.js');
  solver = await import('../../shared/puzzles/nonogramSolver.js');
  nonogramEditor = await import('../../shared/puzzles/nonogramEditor.js');
  linelogEditor = await import('../../shared/puzzles/linelogEditor.js');
  await resetDatabase();
  creator = await register('maker');
  admin = await register('boss');
  await User.update({ role: 'Admin' }, { where: { id: admin.id } });
});

after(() => sequelize.close());

describe('formula', () => {
  // One line: masks with everything open, blocks of colour 1.
  const open = n => new Array(n).fill(3);
  const blocks = (...lengths) => lengths.map(n => [1, n]);

  test('nonogram lines: a full line is cheapest, more loose blocks cost more', () => {
    const { lineMove } = solver;
    const fill = lineMove(open(10), blocks(4, 5));
    assert.equal(fill.kind, 'fill');
    assert.deepEqual(fill.masks, [2, 2, 2, 2, 1, 2, 2, 2, 2, 2]);
    const single = lineMove(open(10), blocks(8));
    assert.equal(single.kind, 'overlap');
    const several = lineMove(open(10), blocks(3, 2, 2));
    assert.equal(several.kind, 'overlap');
    assert.ok(fill.cost < single.cost && single.cost < several.cost);
    assert.equal(lineMove(open(10), blocks(3)), null);
    assert.equal(lineMove(open(4), blocks(2, 2)), false);
    // The gap of one cell is too small for the block: pushing it to both ends
    // does not show that, comparing all placements does.
    const hard = lineMove([3, 3, 1, 3, 1, 3, 3], blocks(2));
    assert.equal(hard.kind, 'line');
    assert.deepEqual(hard.masks, [3, 3, 1, 1, 1, 3, 3]);
    assert.ok(hard.cost > single.cost);
  });

  test('nonogram: a clash at the border is cheap, one inside the picture is not', () => {
    const solve = name => solver.solveNonogram(nonogramEditor.cluesOf(grid(nonograms.find(n => n.name === name))));
    const easy = solve('Glocke');
    assert.equal(easy.work, solver.COST.fill * easy.moves.fill);
    // "Bernd" is stuck once, and a look at the border helps; "Pika" needs more.
    const border = solve('Bernd');
    assert.equal(border.moves.edge, 1);
    assert.equal(border.moves.clash, 0);
    const inside = solve('Pika');
    assert.equal(inside.moves.clash, 1);
    assert.ok(inside.moves.chain > 0);
    assert.ok(solver.COST.edge < solver.COST.clash);
  });

  test('linelog: more possible routes and more choices score higher', () => {
    const plain = score.linelogScore({ routes: [1, 1, 1] });
    assert.equal(plain, 60);
    assert.ok(score.linelogScore({ routes: [1, 8, 1] }) > plain);
    assert.ok(score.linelogScore({ routes: [1, 1, 1], guesses: 2 }) > plain);
  });

  test('logical: the node that reads off the table is no search', () => {
    assert.equal(score.logicalScore({ deductions: 10, nodes: 1 }), 200);
    assert.ok(score.logicalScore({ deductions: 10, nodes: 2 }) > 200);
    assert.ok(score.logicalScore({ deductions: 10, contradictions: 1, chain: 5, nodes: 1 }) > 200);
  });

  test('levels 1-5', () => {
    assert.deepEqual([0, 349, 350, 700, 1300, 3000, 1e9].map(score.difficultyLevel), [1, 1, 2, 3, 4, 5, 5]);
    assert.deepEqual([1, 2, 3, 4, 5].map(score.levelRange), [[0, 349], [350, 699], [700, 1299], [1300, 2999], [3000, null]]);
  });

  test('a mosaic is as hard as its hardest tile', () => {
    const easy = nonograms.find(n => n.name === 'Glocke');
    const hard = nonograms.find(n => n.name === 'Kläffer');
    const solution = grid(easy).map((row, y) => [...row, ...grid(hard)[y], ...row]);
    const mosaic = { width: 15, height: 5, numColor: 2, colors: ['#111111', '#222222', '#ffffff'], solution, tiles: { width: 5, height: 5 } };
    assert.equal(score.puzzleScore('nonogram', mosaic),
      Math.max(score.puzzleScore('nonogram', easy), score.puzzleScore('nonogram', hard)));
  });

  test('the seed puzzles: starters low, the hard ones far above', () => {
    const levelOf = (type, list, name, width) =>
      score.difficultyLevel(score.puzzleScore(type, list.find(n => n.name === name && (!width || n.width === width))));
    assert.equal(levelOf('nonogram', nonograms, 'Glocke'), 1);
    assert.equal(levelOf('nonogram', nonograms, 'Schlüssel', 25), 5);
    // 10x10 with contradictions beats 15x15 that falls line by line.
    assert.ok(levelOf('nonogram', nonograms, 'Pika') > levelOf('nonogram', nonograms, 'Bus'));
    assert.equal(levelOf('linelog', linelogs, 'Elefant'), 1);
    assert.equal(levelOf('linelog', linelogs, 'Fruchtiges Duo'), 5);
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
    assert.equal(easy.body.score, score.puzzleScore('nonogram', seedNonogram('Glocke')));

    await Puzzle.update({ score: 7 }, { where: { id: easyId } });
    const renamed = await api().put(`/api/puzzles/${easyId}`).set('Authorization', creator.auth).send({ name: 'Glöckchen' });
    assert.equal(renamed.status, 200);
    assert.equal(renamed.body.score, 7);
    // A changed picture is scored again.
    const changed = await api().put(`/api/puzzles/${easyId}`).set('Authorization', creator.auth).send({ solution: seedNonogram('Sanduhr').solution });
    assert.equal(changed.status, 200, JSON.stringify(changed.body));
    assert.equal(changed.body.score, score.puzzleScore('nonogram', seedNonogram('Sanduhr')));
  });

  test('the difficulty follows from the score, whatever is sent', async () => {
    const saved = await api().post('/api/puzzles').set('Authorization', creator.auth).send({ ...seedNonogram('Totenkopf'), difficulty: 5 });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    assert.equal(saved.body.difficulty, 1);
    const changed = await api().put(`/api/puzzles/${saved.body.id}`).set('Authorization', creator.auth).send({ difficulty: 4 });
    assert.equal(changed.body.difficulty, 1);
    await Puzzle.destroy({ where: { id: saved.body.id } });
  });

  test('blocklogs have a score, a difficulty and a board too', async () => {
    const { name, difficulty, date, ...data } = blocklogs[0];
    const res = await api().post('/api/puzzles').set('Authorization', admin.auth).send({ type: 'blocklog', name, difficulty: 5, ...data });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.score, score.puzzleScore('blocklog', data));
    assert.ok(res.body.score > 0);
    assert.equal(res.body.difficulty, score.difficultyLevel(res.body.score));
    const board = await api().get('/api/puzzles/records/blocklog');
    assert.deepEqual(board.body.top.map(e => e.id), [res.body.id]);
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

  test('the rescoring migration replaces old scores and the chosen difficulty', async () => {
    await Puzzle.update({ score: 27000, difficulty: 1 }, { where: { id: hardId } });
    const { id: storyId } = await Puzzle.create({ ...rowOf('Glocke'), status: 'story', difficulty: 3 });
    await require('../migrations/20261225-01-difficulty-from-score').up(sequelize.getQueryInterface());
    assert.equal((await Puzzle.findByPk(storyId)).difficulty, 3);
    const row = await Puzzle.findByPk(hardId);
    assert.equal(Number(row.score), score.puzzleScore('nonogram', seedNonogram('Fredi')));
    assert.equal(row.difficulty, score.difficultyLevel(Number(row.score)));
  });
});
