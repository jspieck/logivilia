// "Meine Rätsel" and the per-puzzle statistics (docs/USER_AREA_PLAN.md,
// Phase 2): the calculations in utils/creatorStats.js and the endpoints
// GET /my/puzzles, /my/feedback and /my/puzzles/:id/stats.

process.env.NODE_ENV = 'test';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const C = require('../utils/creatorStats');

describe('weeklyCounts', () => {
  test('buckets by German week, oldest first, current week last', () => {
    // Saturday 2026-11-28; the week starts on Monday 2026-11-23.
    const weeks = C.weeklyCounts([
      '2026-11-23T08:00:00Z', // this week
      '2026-11-22T23:30:00Z', // Sunday 23:30 UTC = Monday 00:30 in Germany: this week
      '2026-11-22T12:00:00Z', // last week
      '2026-10-01T12:00:00Z' // too old for four weeks
    ], 4, '2026-11-28');
    assert.deepEqual(weeks.map(w => w.start), ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23']);
    assert.deepEqual(weeks.map(w => w.count), [0, 0, 1, 2]);
  });
});

describe('unansweredComments', () => {
  const owner = 1;
  test('top-level comments of others wait until the author replies', () => {
    const open = C.unansweredComments([
      { id: 1, UserId: 2, replyId: -1 },
      { id: 2, UserId: 3, replyId: -1 },
      { id: 3, UserId: owner, replyId: 1 }
    ], owner);
    assert.deepEqual([...open], [2]);
  });

  test('replies to the author count, talk between others does not', () => {
    const open = C.unansweredComments([
      { id: 1, UserId: owner, replyId: -1 }, // the author's own note
      { id: 2, UserId: 2, replyId: 1 }, // answers the author: needs a reply
      { id: 3, UserId: 3, replyId: -1 },
      { id: 4, UserId: owner, replyId: 3 },
      { id: 5, UserId: 4, replyId: 3 } // replies to another player
    ], owner);
    assert.deepEqual([...open], [2]);
  });

  test('null replyId counts as top level; deleted users are others', () => {
    const open = C.unansweredComments([{ id: 1, UserId: null, replyId: null }], owner);
    assert.deepEqual([...open], [1]);
  });
});

describe('giveUpPoint', () => {
  test('bins of ten percent and the fullest one', () => {
    const g = C.giveUpPoint([62, 65, 68, 10, 100, 95]);
    assert.equal(g.open, 6);
    assert.equal(g.bins[6], 3);
    assert.equal(g.bins[9], 2, '100 % is in the last bin');
    assert.equal(g.mostFrom, 60);
    assert.equal(g.median, 67);
  });

  test('no open saves', () => {
    const g = C.giveUpPoint([]);
    assert.equal(g.open, 0);
    assert.equal(g.mostFrom, null);
    assert.equal(g.median, null);
  });
});

describe('timeHistogram', () => {
  test('round bin width, last bin open, peak and median', () => {
    const h = C.timeHistogram([100, 130, 150, 170, 200, 250, 330, 340, 900, 0, -5]);
    assert.equal(h.step, 60);
    assert.deepEqual(h.edges, [60, 120, 180, 240, 300, 360]);
    assert.equal(h.counts.length, h.edges.length + 1);
    assert.equal(h.counts.reduce((a, b) => a + b, 0), 9, 'zero and negative times are ignored');
    assert.deepEqual(h.counts, [0, 1, 3, 1, 1, 2, 1]);
    assert.equal(h.peak, 2);
    assert.equal(h.median, 200);
  });

  test('short times get short bins; none gives null', () => {
    const h = C.timeHistogram([5, 8, 12, 20]);
    assert.ok(h.step <= 10);
    assert.equal(C.timeHistogram([]), null);
  });
});

describe('ratingBreakdown', () => {
  test('single and grouped rows', () => {
    assert.deepEqual(C.ratingBreakdown([{ rating: 5 }, { rating: 4 }, { rating: 4 }]), { average: 4.3, count: 3, counts: [0, 0, 0, 2, 1] });
    assert.deepEqual(C.ratingBreakdown([{ rating: 5, count: '3' }, { rating: 1, count: 1 }]), { average: 4, count: 4, counts: [1, 0, 0, 0, 3] });
    assert.deepEqual(C.ratingBreakdown([]), { average: null, count: 0, counts: [0, 0, 0, 0, 0] });
  });
});

describe('creator endpoints', () => {
  const createApp = require('../createApp');
  const { sequelize, Puzzle, PuzzleSolve, PuzzleProgress, PuzzleRating, Comment, CommentUpvote, User } = require('../models');
  const { resetDatabase } = require('../migrator');
  const puzzles = require('../puzzles');
  const { toPuzzleRow } = require('../utils/legacyPuzzles');
  const nonograms = require('../seed/nonograms.json');
  const app = createApp();
  const api = () => request(app);
  let creator, players, admin, auth, own, pending;

  const login = async name => {
    const res = await api().post('/api/login').send({ email: `${name}@example.com`, password: 'secret123' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return `Bearer ${res.body.token}`;
  };

  before(async () => {
    await puzzles.ready;
    await resetDatabase();
    const users = await Promise.all(['cara', 'p1', 'p2', 'p3', 'boss'].map(name =>
      User.create({ username: name, email: `${name}@example.com`, password: 'secret123', role: name === 'boss' ? 'Admin' : 'Mitglied' })));
    [creator, ...players] = users;
    admin = players.pop();
    auth = {
      creator: await login('cara'),
      player: await login('p1'),
      admin: await login('boss')
    };
    own = await Puzzle.create({ ...toPuzzleRow('nonogram', nonograms[0], 1), UserId: creator.id, status: 'published' });
    pending = await Puzzle.create({ ...toPuzzleRow('nonogram', nonograms[1], 2), UserId: creator.id, status: 'pending' });
    const other = await Puzzle.create({ ...toPuzzleRow('nonogram', nonograms[2], 3), UserId: null, status: 'published' });

    const now = Date.now();
    const daysAgo = d => new Date(now - d * 86400e3);
    await PuzzleSolve.bulkCreate([
      { UserId: players[0].id, PuzzleId: own.id, bestSeconds: 100, createdAt: daysAgo(0), updatedAt: daysAgo(0) },
      { UserId: players[1].id, PuzzleId: own.id, bestSeconds: 300, createdAt: daysAgo(20), updatedAt: daysAgo(20) },
      // The author's own solve does not count.
      { UserId: creator.id, PuzzleId: own.id, bestSeconds: 5 },
      // Another puzzle of the same size class, for the category average.
      { UserId: players[0].id, PuzzleId: other.id, bestSeconds: 400 }
    ]);
    const w = own.width;
    const h = own.height;
    await PuzzleProgress.bulkCreate([
      // An open game, half decided.
      { UserId: players[2].id, PuzzleId: own.id, state: { w, h, cells: Array.from({ length: w * h }, (_, i) => (i < (w * h) / 2 ? 0 : -1)) } },
      // A replay of a solver is not an open game.
      { UserId: players[0].id, PuzzleId: own.id, state: { w, h, cells: new Array(w * h).fill(-1) } }
    ]);
    await PuzzleRating.bulkCreate([
      { UserId: players[0].id, PuzzleId: own.id, rating: 5 },
      { UserId: players[1].id, PuzzleId: own.id, rating: 4 },
      { UserId: creator.id, PuzzleId: own.id, rating: 1 }
    ]);
    const c1 = await Comment.create({ UserId: players[0].id, PuzzleId: own.id, replyId: -1, text: 'Schön!', date: daysAgo(2) });
    await Comment.create({ UserId: players[1].id, PuzzleId: own.id, replyId: -1, text: 'Spalte 9 war schwer.', date: daysAgo(1) });
    await Comment.create({ UserId: creator.id, PuzzleId: own.id, replyId: c1.id, text: 'Danke!', date: daysAgo(1) });
    await CommentUpvote.create({ UserId: players[1].id, CommentId: c1.id });
  });
  after(() => sequelize.close());

  test('GET /my/puzzles adds the numbers of other players', async () => {
    const res = await api().get('/api/my/puzzles').set('Authorization', auth.creator).expect(200);
    const row = res.body.find(p => p.id === own.id);
    assert.equal(row.status, 'published');
    assert.equal(row.stats.solves, 2);
    assert.equal(row.stats.solvesThisWeek >= 1, true);
    assert.equal(row.stats.trend.length, 8);
    assert.equal(row.stats.trend.reduce((a, b) => a + b, 0), 2);
    assert.equal(row.stats.averageSeconds, 200);
    assert.deepEqual(row.stats.rating, { average: 4.5, count: 2, counts: [0, 0, 0, 1, 1] });
    assert.equal(row.stats.comments, 2);
    assert.equal(row.stats.unanswered, 1);
    const empty = res.body.find(p => p.id === pending.id);
    assert.equal(empty.stats.solves, 0);
    assert.equal(empty.stats.averageSeconds, null);
  });

  test('GET /my/feedback lists comments of others, newest first', async () => {
    const res = await api().get('/api/my/feedback').set('Authorization', auth.creator).expect(200);
    assert.equal(res.body.total, 2);
    assert.equal(res.body.unanswered, 1);
    assert.equal(res.body.items[0].text, 'Spalte 9 war schwer.');
    assert.equal(res.body.items[0].open, true);
    assert.equal(res.body.items[0].user, 'p2');
    assert.equal(res.body.items[0].puzzle.id, own.id);
    assert.equal(res.body.items[1].open, false);
    await api().get('/api/my/feedback').expect(403);
  });

  test('GET /my/puzzles/:id/stats for the author', async () => {
    const res = await api().get(`/api/my/puzzles/${own.id}/stats`).set('Authorization', auth.creator).expect(200);
    const b = res.body;
    assert.equal(b.puzzle.id, own.id);
    assert.ok(b.preview && b.preview.cells.length === own.width * own.height, 'solution picture for the author');
    assert.equal(b.kpis.solves, 2);
    assert.equal(b.kpis.averageSeconds, 200);
    assert.equal(b.kpis.fastestSeconds, 100);
    assert.deepEqual(b.funnel, { started: 3, solved: 2, open: 1 });
    assert.equal(b.kpis.solveRate, 67);
    assert.equal(b.giveUp.open, 1);
    assert.equal(b.giveUp.mostFrom, 50);
    assert.equal(b.weeks.length, 16);
    assert.equal(b.weeks.reduce((n, w) => n + w.count, 0), 2);
    assert.equal(b.times.counts.reduce((a, c) => a + c, 0), 2);
    assert.equal(b.categoryAverage.seconds, 400);
    assert.deepEqual(b.rating.counts, [0, 0, 0, 1, 1]);
    assert.equal(b.comments.total, 2);
    assert.equal(b.comments.unanswered, 1);
    const praised = b.comments.items.find(c => c.text === 'Schön!');
    assert.equal(praised.upvotes, 1);
    assert.equal(praised.open, false);
    assert.deepEqual(b.fastest.map(f => [f.rank, f.user, f.seconds]), [[1, 'p1', 100], [2, 'p2', 300]]);
  });

  test('stats: Admins may look, other players and guests not', async () => {
    await api().get(`/api/my/puzzles/${own.id}/stats`).set('Authorization', auth.admin).expect(200);
    await api().get(`/api/my/puzzles/${own.id}/stats`).set('Authorization', auth.player).expect(403);
    await api().get(`/api/my/puzzles/${own.id}/stats`).expect(403);
    await api().get('/api/my/puzzles/999999/stats').set('Authorization', auth.creator).expect(404);
    await api().get('/api/my/puzzles/abc/stats').set('Authorization', auth.creator).expect(404);
  });

  test('stats of a puzzle without any activity', async () => {
    const res = await api().get(`/api/my/puzzles/${pending.id}/stats`).set('Authorization', auth.creator).expect(200);
    assert.equal(res.body.kpis.solves, 0);
    assert.equal(res.body.kpis.solveRate, null);
    assert.equal(res.body.times, null);
    assert.equal(res.body.lastSolvedAt, null);
    assert.deepEqual(res.body.fastest, []);
  });
});
