// User area (docs/USER_AREA_PLAN.md, Phase 1): streaks, records and the
// other calculations in utils/userStats.js, the plugins' progressPercent,
// and the dashboard / stats / solves endpoints with their privacy check.

process.env.NODE_ENV = 'test';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const S = require('../utils/userStats');
const { canSee } = require('../utils/userPrivacy');

describe('German days', () => {
  test('berlinDay uses the German calendar day, also across DST', () => {
    // 23:30 UTC on 2026-07-14 is 01:30 on the 15th in summer time (UTC+2).
    assert.equal(S.berlinDay('2026-07-14T23:30:00Z'), '2026-07-15');
    // 22:30 UTC in winter (UTC+1) is 23:30 the same day.
    assert.equal(S.berlinDay('2026-01-14T22:30:00Z'), '2026-01-14');
    assert.equal(S.berlinDay('2026-01-14T23:00:00Z'), '2026-01-15');
  });

  test('berlinStart is local midnight', () => {
    assert.equal(S.berlinStart('2026-01-15').toISOString(), '2026-01-14T23:00:00.000Z');
    assert.equal(S.berlinStart('2026-07-15').toISOString(), '2026-07-14T22:00:00.000Z');
    // The night clocks go forward (29 March 2026) still starts at 00:00 CET.
    assert.equal(S.berlinStart('2026-03-29').toISOString(), '2026-03-28T23:00:00.000Z');
  });

  test('weekday and hour are German time', () => {
    // Sunday 2026-11-29 21:15 CET
    assert.deepEqual(S.berlinWeekdayHour('2026-11-29T20:15:00Z'), { weekday: 6, hour: 21 });
    assert.equal(S.mondayOf('2026-11-29'), '2026-11-23');
    assert.equal(S.mondayOf('2026-11-23'), '2026-11-23');
  });
});

describe('streakFromDays', () => {
  test('no solves', () => {
    const s = S.streakFromDays([], '2026-11-28');
    assert.equal(s.current, 0);
    assert.equal(s.longest, 0);
    assert.equal(s.longestFrom, null);
    assert.deepEqual(s.week, [false, false, false, false, false, false, false]);
  });

  test('counts up to today, duplicates and order do not matter', () => {
    const s = S.streakFromDays(['2026-11-28', '2026-11-26', '2026-11-27', '2026-11-27'], '2026-11-28');
    assert.equal(s.current, 3);
    assert.equal(s.solvedToday, true);
  });

  test('a streak stays alive while today is still open', () => {
    const s = S.streakFromDays(['2026-11-26', '2026-11-27'], '2026-11-28');
    assert.equal(s.current, 2);
    assert.equal(s.solvedToday, false);
  });

  test('a whole day without a solve breaks it', () => {
    assert.equal(S.streakFromDays(['2026-11-25', '2026-11-26'], '2026-11-28').current, 0);
  });

  test('longest run with its first and last day, across month ends', () => {
    const days = ['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02', '2026-11-10', '2026-11-11'];
    const s = S.streakFromDays(days, '2026-11-28');
    assert.equal(s.longest, 4);
    assert.equal(s.longestFrom, '2026-10-30');
    assert.equal(s.longestTo, '2026-11-02');
  });

  test('a run over the DST change is not broken by the 23-hour day', () => {
    const s = S.streakFromDays(['2026-03-28', '2026-03-29', '2026-03-30'], '2026-03-30');
    assert.equal(s.current, 3);
  });

  test('week marks Monday to Sunday of the current week', () => {
    // 2026-11-28 is a Saturday.
    const s = S.streakFromDays(['2026-11-23', '2026-11-25', '2026-11-28', '2026-11-22'], '2026-11-28');
    assert.deepEqual(s.week, [true, false, true, false, false, true, false]);
  });
});

describe('records', () => {
  test('categories by size, difficulty and type', () => {
    assert.equal(S.recordCategory({ type: 'nonogram', width: 10, height: 10 }), 'nonogram-small');
    assert.equal(S.recordCategory({ type: 'nonogram', width: 15, height: 10 }), 'nonogram-medium');
    assert.equal(S.recordCategory({ type: 'nonogram', width: 20, height: 25 }), 'nonogram-large');
    assert.equal(S.recordCategory({ type: 'logical', difficulty: 2 }), 'logical-easy');
    assert.equal(S.recordCategory({ type: 'logical', difficulty: 4 }), 'logical-medium');
    assert.equal(S.recordCategory({ type: 'logical', difficulty: 5 }), 'logical-hard');
    assert.equal(S.recordCategory({ type: 'logical', difficulty: null }), null);
    assert.equal(S.recordCategory({ type: 'linelog', width: 7, height: 7 }), 'linelog');
  });

  test('best, own average and everyone\'s average per category', () => {
    const own = [
      { type: 'nonogram', width: 10, height: 10, bestSeconds: 120, setAt: '2026-11-01T10:00:00Z' },
      { type: 'nonogram', width: 5, height: 5, bestSeconds: 60, setAt: '2026-11-05T10:00:00Z' },
      { type: 'nonogram', width: 10, height: 10, bestSeconds: null, setAt: '2026-11-06T10:00:00Z' },
      { type: 'linelog', width: 7, height: 7, bestSeconds: 200, setAt: '2026-11-07T10:00:00Z' },
      { type: 'logical', difficulty: null, bestSeconds: 99, setAt: '2026-11-07T10:00:00Z' }
    ];
    const everyone = [
      { type: 'nonogram', width: 10, height: 10, difficulty: null, total: '600', count: '4' },
      { type: 'nonogram', width: 5, height: 5, difficulty: null, total: 300, count: 2 },
      { type: 'linelog', width: 7, height: 7, difficulty: null, total: 200, count: 1 },
      { type: 'nonogram', width: 30, height: 30, difficulty: null, total: 9000, count: 3 }
    ];
    const records = S.computeRecords(own, everyone);
    assert.deepEqual(records.map(r => r.category), ['nonogram-small', 'linelog']);
    const small = records[0];
    assert.equal(small.type, 'nonogram');
    assert.equal(small.best, 60);
    assert.equal(small.bestAt, '2026-11-05T10:00:00.000Z');
    assert.equal(small.average, 90);
    assert.equal(small.count, 2);
    // (600 + 300) / 6 solves, untimed solves are not in the sums
    assert.equal(small.everyoneAverage, 150);
    assert.equal(records[1].everyoneAverage, 200);
  });

  test('without other players everyone\'s average is null', () => {
    const [r] = S.computeRecords([{ type: 'linelog', bestSeconds: 30, setAt: new Date() }], []);
    assert.equal(r.everyoneAverage, null);
  });
});

describe('buckets and histograms', () => {
  test('weeks for 30 days include empty weeks and only the listed types', () => {
    const solves = [
      { day: '2026-11-28', type: 'nonogram' },
      { day: '2026-11-24', type: 'logical' },
      { day: '2026-11-02', type: 'nonogram' }
    ];
    const { unit, buckets } = S.solveBuckets(solves, '30d', '2026-11-28', ['nonogram', 'logical']);
    assert.equal(unit, 'week');
    // 30 days back from Sat 28 Nov starts on 30 Oct -> week of Mon 26 Oct.
    assert.deepEqual(buckets.map(b => b.start), ['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23']);
    assert.deepEqual(buckets[4].counts, { nonogram: 1, logical: 1 });
    assert.equal(buckets[4].total, 2);
    assert.equal(buckets[1].total, 1);
  });

  test('months for "all" start at the first solve', () => {
    const { unit, buckets } = S.solveBuckets([{ day: '2026-09-15', type: 'linelog' }], 'all', '2026-11-28', ['linelog']);
    assert.equal(unit, 'month');
    assert.deepEqual(buckets.map(b => [b.start, b.total]), [['2026-09-01', 1], ['2026-10-01', 0], ['2026-11-01', 0]]);
  });

  test('weekday and hour histograms, favourite two-hour slot', () => {
    const { weekdays, hours } = S.timeHistograms(['2026-11-29T20:15:00Z', '2026-11-29T19:05:00Z', '2026-11-23T07:00:00Z']);
    assert.deepEqual(weekdays, [1, 0, 0, 0, 0, 0, 2]);
    assert.equal(hours[20], 1);
    assert.equal(hours[21], 1);
    assert.equal(S.favouriteSlot(hours), 20);
    assert.equal(S.favouriteSlot(new Array(24).fill(0)), null);
  });

  test('rankOf orders like the Bestenliste', () => {
    const counts = [{ UserId: 3, count: 5 }, { UserId: 1, count: 9 }, { UserId: 2, count: 5 }, { UserId: 4, count: 0 }];
    assert.deepEqual(S.rankOf(counts, 1), { rank: 1, solved: 9, players: 3, ahead: null });
    assert.deepEqual(S.rankOf(counts, 2), { rank: 2, solved: 5, players: 3, ahead: 4 });
    assert.deepEqual(S.rankOf(counts, 3), { rank: 3, solved: 5, players: 3, ahead: 0 });
    assert.equal(S.rankOf(counts, 4), null);
  });
});

test('privacy: dashboard only for the owner; stats and solves for visitors while the flag is on', () => {
  const owner = { id: 1, role: 'Mitglied' };
  const shy = { id: 4, role: 'Mitglied', privacy: { stats: false, solves: false } };
  const other = { id: 2, role: 'Mitglied' };
  const admin = { id: 3, role: 'Admin' };
  assert.equal(canSee(owner, owner, 'dashboard'), true);
  assert.equal(canSee(admin, owner, 'dashboard'), false);
  assert.equal(canSee(admin, owner, 'stats'), true);
  assert.equal(canSee(other, owner, 'stats'), true);
  assert.equal(canSee(null, owner, 'solves'), true);
  assert.equal(canSee(other, owner, 'achievements'), false);
  assert.equal(canSee(other, shy, 'stats'), false);
  assert.equal(canSee(null, shy, 'solves'), false);
  assert.equal(canSee(admin, shy, 'solves'), true);
  assert.equal(canSee(shy, shy, 'stats'), true);
  assert.equal(canSee(owner, owner, 'unknown'), false);
});

describe('progressPercent', () => {
  const puzzles = require('../puzzles');
  before(() => puzzles.ready);

  test('nonogram: decided cells', () => {
    const p = puzzles.getPlugin('nonogram');
    assert.equal(p.progressPercent({ w: 2, h: 2, cells: [-1, 0, 1, -1] }), 50);
    assert.equal(p.progressPercent(null), 0);
    assert.equal(p.progressPercent({ cells: 'x' }), 0);
  });

  test('linelog: cells covered by paths', () => {
    const p = puzzles.getPlugin('linelog');
    const state = { w: 2, h: 2, paths: [{ color: 1, length: 2, cells: [[0, 0], [1, 0]] }, { cells: [[1, 0], [1, 1]] }] };
    assert.equal(p.progressPercent(state), 75);
    assert.equal(p.progressPercent({ w: 2, h: 2 }), 0);
  });

  test('logical: answer table or helper grid, whichever is further', () => {
    const p = puzzles.getPlugin('logical');
    // n = 3 categories of m = 2 values: 4x4 grid, the staircase has 12 cells.
    const grid = new Array(16).fill(0);
    grid[0] = 2; grid[1] = 1; grid[2] = 1;
    const attrInputs = { '0_0': 'a', '0_1': null, '1_0': null, '1_1': null };
    assert.equal(p.progressPercent({ n: 3, m: 2, grid, attrInputs }), 25);
    assert.equal(p.progressPercent({ n: 3, m: 2, grid: new Array(16).fill(0), attrInputs: { a: 'x', b: 'y' } }), 100);
    assert.equal(p.progressPercent('nonsense'), 0);
  });
});

describe('endpoints', () => {
  const createApp = require('../createApp');
  const { sequelize, Puzzle, PuzzleSolve, PuzzleProgress, PuzzleRating, User } = require('../models');
  const { resetDatabase } = require('../migrator');
  const puzzles = require('../puzzles');
  const { toPuzzleRow } = require('../utils/legacyPuzzles');
  const seed = {
    nonogram: require('../seed/nonograms.json'),
    linelog: require('../seed/linelogs.json'),
    logical: require('../seed/logicals.json')
  };
  const app = createApp();
  const api = () => request(app);
  let anna, ben, annaAuth, benAuth, rows;

  const login = async name => {
    const res = await api().post('/api/login').send({ email: `${name}@example.com`, password: 'secret123' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return `Bearer ${res.body.token}`;
  };

  before(async () => {
    await puzzles.ready;
    await resetDatabase();
    for (const [type, list] of Object.entries(seed)) {
      for (const [i, row] of list.slice(0, 3).entries()) {
        await Puzzle.create({ ...toPuzzleRow(type, row, i + 1), UserId: null });
      }
    }
    [anna, ben] = await Promise.all(['anna', 'ben'].map(name =>
      User.create({ username: name, email: `${name}@example.com`, password: 'secret123', role: 'Mitglied' })));
    annaAuth = await login('anna');
    benAuth = await login('ben');
    rows = await Puzzle.findAll({ order: [['id', 'ASC']] });
    const nonograms = rows.filter(p => p.type === 'nonogram');
    const now = Date.now();
    await PuzzleSolve.bulkCreate([
      { UserId: anna.id, PuzzleId: nonograms[0].id, bestSeconds: 100, createdAt: new Date(now - 3600e3), updatedAt: new Date(now - 3600e3) },
      { UserId: anna.id, PuzzleId: nonograms[1].id, bestSeconds: 300, createdAt: new Date(now - 86400e3), updatedAt: new Date(now - 86400e3) },
      { UserId: ben.id, PuzzleId: nonograms[0].id, bestSeconds: 200 }
    ]);
    await PuzzleRating.create({ UserId: anna.id, PuzzleId: nonograms[0].id, rating: 4 });
    const n = nonograms[2];
    await PuzzleProgress.create({
      UserId: anna.id, PuzzleId: n.id, state: { w: n.width, h: n.height, cells: new Array(n.width * n.height).fill(-1), elapsed: 42 }
    });
  });
  after(() => sequelize.close());

  test('dashboard needs a login', async () => {
    await api().get('/api/users/me/dashboard').expect(403);
  });

  test('dashboard: saved games, KPIs, streak, feed, catalogue, recommendations', async () => {
    const res = await api().get('/api/users/me/dashboard').set('Authorization', annaAuth).expect(200);
    const body = res.body;
    assert.equal(body.savedGames.length, 1);
    assert.equal(body.savedGames[0].percent, 0);
    assert.equal(body.savedGames[0].elapsed, 42);
    assert.ok(body.savedGames[0].preview, 'first nonogram game has a preview');
    assert.equal(body.kpis.solved, 2);
    assert.equal(body.kpis.averageSeconds, 200);
    assert.deepEqual(body.kpis.bestRank, { rank: 1, type: 'nonogram' });
    assert.ok(body.streak.current >= 1);
    assert.ok(body.activity.items.some(i => i.kind === 'rating' && i.rating === 4));
    assert.ok(body.activity.items.some(i => i.kind === 'solve'));
    const nonogram = body.catalogue.find(c => c.type === 'nonogram');
    assert.equal(nonogram.solved, 2);
    assert.equal(nonogram.total, 3);
    const recIds = body.recommendations.items.map(r => r.puzzle.id);
    assert.ok(recIds.length > 0 && recIds.length <= 4);
    // Neither solved nor saved puzzles are recommended.
    for (const id of [rows.find(p => p.type === 'nonogram').id, body.savedGames[0].puzzle.id]) {
      assert.ok(!recIds.includes(id));
    }
    assert.ok(!JSON.stringify(body).includes('"solution"'), 'no solutions');
  });

  test('stats: summary, records with everyone\'s average, ranks', async () => {
    const res = await api().get(`/api/users/${anna.id}/stats?range=30d`).set('Authorization', annaAuth).expect(200);
    assert.equal(res.body.range, '30d');
    assert.equal(res.body.summary.solved, 2);
    assert.equal(res.body.summary.fastest.seconds, 100);
    assert.equal(res.body.perPeriod.unit, 'week');
    assert.equal(res.body.perPeriod.buckets.reduce((n, b) => n + b.total, 0), 2);
    assert.equal(res.body.weekdays.reduce((a, b) => a + b, 0), 2);
    assert.equal(res.body.ranks.nonogram.rank, 1);
    assert.equal(res.body.ranks.logical, null);
    const total = res.body.records.reduce((n, r) => n + r.count, 0);
    assert.equal(total, 2);
    for (const r of res.body.records) assert.ok(r.everyoneAverage > 0);
  });

  test('stats and solves are open to logged-in visitors while the flags are on (Phase 5)', async () => {
    await api().get(`/api/users/${anna.id}/stats`).set('Authorization', benAuth).expect(200);
    await api().get(`/api/users/${anna.id}/solves`).set('Authorization', benAuth).expect(200);
    await api().get(`/api/users/${anna.id}/stats`).expect(403);
    await api().get('/api/users/99999/stats').set('Authorization', benAuth).expect(404);
  });

  test('solves: paging, sorting, search, record flag, rating', async () => {
    const byTime = await api().get(`/api/users/${anna.id}/solves?sort=time`).set('Authorization', annaAuth).expect(200);
    assert.equal(byTime.body.total, 2);
    assert.deepEqual(byTime.body.items.map(i => i.bestSeconds), [100, 300]);
    const first = byTime.body.items[0];
    assert.equal(first.everyoneAverage, 150);
    assert.equal(first.rating, 4);
    const name = first.puzzle.name;
    const search = await api().get(`/api/users/${anna.id}/solves`).query({ q: name.slice(0, 4).toUpperCase() })
      .set('Authorization', annaAuth).expect(200);
    assert.ok(search.body.items.some(i => i.puzzle.name === name));
    const none = await api().get(`/api/users/${anna.id}/solves?type=logical`).set('Authorization', annaAuth).expect(200);
    assert.equal(none.body.total, 0);
    const page2 = await api().get(`/api/users/${anna.id}/solves?page=2`).set('Authorization', annaAuth).expect(200);
    assert.equal(page2.body.items.length, 0);
    assert.equal(page2.body.page, 2);
  });
});
