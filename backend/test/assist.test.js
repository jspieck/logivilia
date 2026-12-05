// "Tipp" and "Prüfen" for linelogs and logicals (audit B-2), and the
// best-time boards per puzzle and for the puzzle of the day (audit B-4/B-5).
//
// The hint tests play every seed puzzle by following only the hints: each
// must end solved, with no false mistakes along the way.

process.env.NODE_ENV = 'test';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const createApp = require('../createApp');
const { sequelize, Puzzle, PuzzleSolve, User } = require('../models');
const { resetDatabase } = require('../migrator');
const puzzles = require('../puzzles');
const { toPuzzleRow } = require('../utils/legacyPuzzles');
const { formalize } = require('../seed/logicalRules');
const { pickDaily, dateKey } = require('../utils/dailyPuzzle');
const { todayStart } = require('../utils/bestTimes');

const seedLogicals = require('../seed/logicals.json').map(l => (formalize(l.name, l) || { data: l }).data);
const seedLinelogs = require('../seed/linelogs.json');

const app = createApp();
const api = () => request(app);
const PASSWORD = 'secret123';

let ipCount = 0;
const ip = () => `10.9.${Math.floor(++ipCount / 250)}.${ipCount % 250 + 1}`;

let logical;
let linelog;
let grid;
before(async () => {
  await puzzles.ready;
  logical = puzzles.getPlugin('logical');
  linelog = puzzles.getPlugin('linelog');
  grid = await import('../../shared/puzzles/logicalGrid.js');
  await resetDatabase();
});
after(() => sequelize.close());

let nameCount = 0;
async function makeUser (fields = {}) {
  const name = `timer${++nameCount}`;
  const user = await User.create({
    username: name, email: `${name}@example.com`, password: PASSWORD, role: 'Mitglied', emailVerified: true, ...fields
  });
  const res = await api().post('/api/login').set('X-Forwarded-For', ip()).send({ email: `${name}@example.com`, password: PASSWORD });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  user.auth = `Bearer ${res.body.token}`;
  return user;
}

const emptyLogicalState = data => {
  const n = data.attributes.length;
  const m = data.attributes[0].values.length;
  const geo = grid.gridGeometry(n, m);
  return { geo, grid: grid.emptyGrid(geo), table: Array.from({ length: m }, () => Array(n - 1).fill(null)) };
};

describe('logical hints', () => {
  test('following only the hints solves every seed logical', () => {
    for (const data of seedLogicals) {
      const { geo, grid: cells, table } = emptyLogicalState(data);
      let result;
      for (let step = 0; step < 2000; step++) {
        result = logical.assist(data, 'hint', { grid: cells, table });
        assert.ok(result, data.name);
        assert.notEqual(result.kind, 'error', `${data.name}: a hint led to a mistake`);
        if (result.kind === 'solved') break;
        assert.ok(result.cells.length, `${data.name}: ${result.kind} without cells`);
        for (const c of result.cells) cells[geo.idx(c.x, c.y)] = c.value;
      }
      assert.equal(result.kind, 'solved', data.name);
      assert.deepEqual(logical.assist(data, 'check', { grid: cells, table }), { kind: 'check', cells: [], answers: [] }, data.name);
    }
  });

  test('a clue hint names the clue; a formal puzzle starts from a clue, not a reveal', () => {
    const data = seedLogicals.find(d => d.name === 'Ostereier') || seedLogicals[0];
    const { grid: cells, table } = emptyLogicalState(data);
    const first = logical.assist(data, 'hint', { grid: cells, table });
    assert.equal(first.kind, 'clue');
    assert.ok(Number.isInteger(first.clue) && first.clue >= 0 && first.clue < data.clues.length);
  });

  test('without formal rules the hint reveals one pair of the solution', () => {
    const { rules, ...data } = seedLogicals[0];
    const { geo, grid: cells, table } = emptyLogicalState(data);
    const result = logical.assist(data, 'hint', { grid: cells, table });
    assert.equal(result.kind, 'reveal');
    assert.equal(result.cells.length, 1);
    assert.equal(result.cells[0].value, grid.YES);
    assert.ok(result.cells[0].y < geo.m, 'first-category block first');
  });

  test('check finds a wrong mark and a wrong answer; a hint points at the mark first', () => {
    const data = seedLogicals[0];
    const { geo, grid: cells, table } = emptyLogicalState(data);
    // Row 0 of the first category with a value that is not its own.
    const own = String(data.solution.find(r => String(r[0]) === String(data.attributes[0].values[0]))[1]);
    const v = data.attributes[1].values.findIndex(x => String(x) !== own);
    cells[geo.idx(v, 0)] = grid.YES;
    table[0][0] = String(data.attributes[1].values[v]);
    const check = logical.assist(data, 'check', { grid: cells, table });
    assert.deepEqual(check.cells, [{ x: v, y: 0 }]);
    assert.deepEqual(check.answers, ['0_0']);
    assert.deepEqual(logical.assist(data, 'hint', { grid: cells, table }), { kind: 'error', cells: [{ x: v, y: 0 }] });
  });

  test('a state that does not fit the puzzle is refused', () => {
    const data = seedLogicals[0];
    const { grid: cells, table } = emptyLogicalState(data);
    assert.equal(logical.assist(data, 'hint', { grid: cells.slice(1), table }), null);
    assert.equal(logical.assist(data, 'hint', { grid: cells, table: table.slice(1) }), null);
    assert.equal(logical.assist(data, 'check', null), null);
  });
});

describe('linelog hints', () => {
  const answerOf = (data, paths) => {
    const answer = Array.from({ length: Number(data.height) }, () => Array(Number(data.width)).fill(0));
    linelog.computeClues(data).informationColors.forEach((row, y) => row.forEach((c, x) => { if (c) answer[y][x] = c; }));
    for (const path of paths) for (const [x, y] of path.cells) answer[y][x] = path.color;
    return answer;
  };

  test('following only the hints solves the seed linelogs', () => {
    for (const data of seedLinelogs.slice(0, 40)) {
      const paths = [];
      let result;
      for (let step = 0; step < 2000; step++) {
        result = linelog.assist(data, 'hint', { paths });
        assert.ok(result && result.kind !== 'unavailable' && result.kind !== 'error', `${data.name}: ${result && result.kind}`);
        if (result.kind === 'solved') break;
        paths.push({ color: result.color, cells: result.cells });
      }
      assert.equal(result.kind, 'solved', data.name);
      assert.ok(linelog.validate(data, answerOf(data, paths)), data.name);
      assert.deepEqual(linelog.assist(data, 'check', { paths }), { kind: 'check', wrong: [] });
    }
  });

  test('a path of the wrong colour is reported by check and by the hint', () => {
    const data = seedLinelogs[0];
    const hint = linelog.assist(data, 'hint', { paths: [] });
    const wrongColour = hint.color === 1 ? 2 : 1;
    const paths = [{ color: hint.color, cells: hint.cells }, { color: wrongColour, cells: hint.cells }];
    assert.deepEqual(linelog.assist(data, 'check', { paths }), { kind: 'check', wrong: [1] });
    assert.deepEqual(linelog.assist(data, 'hint', { paths }), { kind: 'error', paths: [1] });
  });

  test('paths outside the board are refused', () => {
    const data = seedLinelogs[0];
    assert.equal(linelog.assist(data, 'check', { paths: [{ color: 1, cells: [[Number(data.width), 0]] }] }), null);
    assert.equal(linelog.assist(data, 'hint', {}), null);
  });
});

describe('POST /puzzles/:id/assist', () => {
  let logicalPuzzle;
  let linelogPuzzle;
  let nonogramPuzzle;
  before(async () => {
    logicalPuzzle = await Puzzle.create({ ...toPuzzleRow('logical', seedLogicals[0], null), UserId: null });
    linelogPuzzle = await Puzzle.create({ ...toPuzzleRow('linelog', seedLinelogs[0], null), UserId: null });
    nonogramPuzzle = await Puzzle.create({ ...toPuzzleRow('nonogram', require('../seed/nonograms.json')[0], null), UserId: null });
  });
  const assist = (puzzle, body) => api().post(`/api/puzzles/${puzzle.id}/assist`).set('X-Forwarded-For', ip()).send(body);

  test('gives hints and checks for guests, through the solver workers', async () => {
    const { grid: cells, table } = emptyLogicalState(seedLogicals[0]);
    const hint = await assist(logicalPuzzle, { kind: 'hint', state: { grid: cells, table } }).expect(200);
    assert.ok(['clue', 'grid', 'combined', 'contradiction', 'reveal'].includes(hint.body.kind));
    const check = await assist(logicalPuzzle, { kind: 'check', state: { grid: cells, table } }).expect(200);
    assert.deepEqual(check.body, { kind: 'check', cells: [], answers: [] });

    const path = await assist(linelogPuzzle, { kind: 'hint', state: { paths: [] } }).expect(200);
    assert.equal(path.body.kind, 'path');
    const text = JSON.stringify([hint.body, check.body, path.body]);
    assert.ok(!text.includes('"solution"'));
  });

  test('refuses unknown kinds, bad states and types without server help', async () => {
    assert.equal((await assist(logicalPuzzle, { kind: 'solve', state: {} }).expect(400)).body.code, 'ASSIST_INVALID');
    assert.equal((await assist(linelogPuzzle, { kind: 'check', state: { paths: 'x' } }).expect(400)).body.code, 'ASSIST_INVALID');
    assert.equal((await assist(nonogramPuzzle, { kind: 'hint', state: {} }).expect(400)).body.code, 'ASSIST_UNAVAILABLE');
  });

  test('an unpublished puzzle is not found for others', async () => {
    const pending = await Puzzle.create({ ...toPuzzleRow('linelog', seedLinelogs[1], null), UserId: null, status: 'pending' });
    assert.equal((await assist(pending, { kind: 'hint', state: { paths: [] } }).expect(404)).body.code, 'PUZZLE_NOT_FOUND');
  });

  test('is rate-limited per IP', async () => {
    const send = () => api().post(`/api/puzzles/${linelogPuzzle.id}/assist`).set('X-Forwarded-For', '10.99.0.1')
      .send({ kind: 'check', state: { paths: [] } });
    for (let i = 0; i < 20; i++) await send().expect(200);
    await send().expect(429);
  });
});

describe('best times', () => {
  let puzzle;
  let users;
  before(async () => {
    puzzle = await Puzzle.create({ ...toPuzzleRow('nonogram', require('../seed/nonograms.json')[1], null), UserId: null });
    users = [];
    for (let i = 0; i < 5; i++) users.push(await makeUser());
    users.push(await makeUser({ privacy: { leaderboard: false } }));
    const longAgo = new Date(Date.now() - 10 * 86400e3);
    const solves = [
      { user: users[0], seconds: 90, at: longAgo },
      { user: users[1], seconds: 60, at: new Date() },
      { user: users[2], seconds: 90, at: new Date() },
      { user: users[3], seconds: null, at: new Date() }, // solved with help: no time
      { user: users[5], seconds: 30, at: new Date() } // hidden from boards
    ];
    for (const s of solves) {
      await PuzzleSolve.create({ UserId: s.user.id, PuzzleId: puzzle.id, bestSeconds: s.seconds, createdAt: s.at });
    }
  });
  const times = (query = '', user) => {
    const req = api().get(`/api/puzzles/${puzzle.id}/times${query}`);
    return user ? req.set('Authorization', user.auth) : req;
  };

  test('lists the fastest times, equal times share a place, helped solves and hidden users stay off', async () => {
    const res = await times().expect(200);
    assert.equal(res.body.period, 'all');
    assert.deepEqual(res.body.entries.map(e => [e.username, e.seconds, e.rank]),
      [[users[1].username, 60, 1], [users[0].username, 90, 2], [users[2].username, 90, 2]]);
    assert.equal(res.body.total, 3);
    assert.equal(res.body.me, null);
    assert.ok(!('email' in res.body.entries[0]));
  });

  test('a logged-in viewer gets their place, also when hidden from the board', async () => {
    assert.deepEqual((await times('', users[2]).expect(200)).body.me, { rank: 2, seconds: 90, hidden: false });
    const hidden = (await times('', users[5]).expect(200)).body;
    assert.deepEqual(hidden.me, { rank: 1, seconds: 30, hidden: true });
    assert.equal(hidden.entries[0].username, users[1].username);
    assert.equal(hidden.total, 4);
    assert.equal((await times('', users[4]).expect(200)).body.me, null);
  });

  test('"today" counts only solves first made today', async () => {
    const res = await times('?period=today').expect(200);
    assert.equal(res.body.period, 'today');
    assert.deepEqual(res.body.entries.map(e => e.username), [users[1].username, users[2].username]);
  });

  test('todayStart is midnight in Germany', () => {
    const start = todayStart(new Date('2026-07-01T10:00:00Z'));
    assert.equal(start.toISOString(), '2026-06-30T22:00:00.000Z');
  });

  test('the puzzle of the day says so, and the start page shows its fastest solvers today', async () => {
    const published = await Puzzle.findAll({ attributes: ['id', 'type', 'difficulty'], where: { status: 'published' }, raw: true });
    const dailyId = pickDaily(published, dateKey()).id;
    const res = await api().get(`/api/puzzles/${dailyId}/times`).expect(200);
    assert.equal(res.body.daily, true);
    assert.equal((await times().expect(200)).body.daily, dailyId === puzzle.id);

    await PuzzleSolve.create({ UserId: users[4].id, PuzzleId: dailyId, bestSeconds: 42 });
    const home = await api().get('/api/home').expect(200);
    assert.equal(home.body.daily.id, dailyId);
    assert.ok(home.body.daily.leaders.some(l => l.username === users[4].username && l.seconds === 42));
    assert.ok(home.body.daily.leaders.length <= 3);
  });

  test('unknown puzzles are not found', async () => {
    assert.equal((await api().get('/api/puzzles/999999/times').expect(404)).body.code, 'PUZZLE_NOT_FOUND');
  });
});
