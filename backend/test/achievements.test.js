// User area Phase 4 – Erfolge, XP, Level: the rules in shared/achievements.js,
// measuring and awarding (utils/achievements.js) after solve, review, rating
// and upvote, the backfill, rarity, the Vitrine / title validation, the
// Erfolge endpoint, export and account deletion (docs/USER_AREA_PLAN.md).

process.env.NODE_ENV = 'test';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const createApp = require('../createApp');
const {
  sequelize, Puzzle, PuzzleSolve, PuzzleRating, Comment, CommentUpvote, User, UserAchievement
} = require('../models');
const { resetDatabase } = require('../migrator');
const A = require('../utils/achievements');

const app = createApp();
const api = () => request(app);
const PASSWORD = 'secret123';
const DAY = 86400e3;

let ipCount = 0;
const ip = () => `10.4.${Math.floor(++ipCount / 250)}.${ipCount % 250 + 1}`;

let rules;
let nameCount = 0;

async function makeUser (role = 'Mitglied') {
  const name = `player${++nameCount}`;
  const user = await User.create({ username: name, email: `${name}@example.com`, password: PASSWORD, role, emailVerified: true });
  const res = await api().post('/api/login').set('X-Forwarded-For', ip()).send({ email: `${name}@example.com`, password: PASSWORD });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  user.auth = `Bearer ${res.body.token}`;
  return user;
}

let puzzleCount = 0;
function nonogram ({ size = 2, UserId = null, status = 'published', difficulty = 1 } = {}) {
  const solution = Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => (r === 0 && c === 0 ? 1 : 0)));
  return Puzzle.create({
    type: 'nonogram', name: `Bild ${++puzzleCount}`, difficulty, UserId, status,
    data: { width: size, height: size, numColor: 1, colors: ['#ffffff', '#000000'], solution }
  });
}
const solutionOf = puzzle => puzzle.data.solution;

const tiersOf = async user => (await UserAchievement.findAll({ where: { UserId: user.id }, raw: true }))
  .map(r => `${r.key}:${r.tier}`).sort();

before(async () => {
  rules = await A.ready;
  await resetDatabase();
});

after(() => sequelize.close());

describe('rules', () => {
  test('16 badges with three rising (or, for times, falling) goals and XP', () => {
    assert.equal(rules.ACHIEVEMENTS.length, 16);
    for (const a of rules.ACHIEVEMENTS) {
      assert.equal(a.goals.length, 3, a.key);
      assert.ok(a.lowerIsBetter ? a.goals[0] > a.goals[2] : a.goals[0] < a.goals[2], a.key);
      assert.ok(a.xp[0] < a.xp[1] && a.xp[1] < a.xp[2], a.key);
    }
    const titles = require('../../shared/userSettings.json').titles;
    assert.deepEqual([...titles].sort(), rules.ACHIEVEMENTS.map(a => a.title).sort());
  });

  test('level curve: each step costs 100 + 20·(L−1)', () => {
    assert.equal(rules.xpForLevel(1), 0);
    assert.equal(rules.xpForLevel(2), 100);
    assert.equal(rules.xpForLevel(5), 520);
    assert.equal(rules.xpForLevel(10), 1620);
    assert.equal(rules.xpForLevel(15), 3220);
    assert.deepEqual(rules.levelOf(0), { level: 1, xp: 0, levelStart: 0, nextLevel: 100 });
    assert.equal(rules.levelOf(99).level, 1);
    assert.equal(rules.levelOf(100).level, 2);
    assert.equal(rules.levelOf(3219).level, 14);
  });

  test('tiers: counts reach at the goal, times only below it', () => {
    const solved = rules.achievementByKey('solved');
    assert.equal(rules.tierFor(solved, 9), 0);
    assert.equal(rules.tierFor(solved, 10), 1);
    assert.equal(rules.tierFor(solved, 500), 3);
    const timed = { key: 'timed', goals: [180, 120, 60], lowerIsBetter: true };
    assert.equal(rules.tierFor(timed, null), 0);
    assert.equal(rules.tierFor(timed, 180), 0);
    assert.equal(rules.tierFor(timed, 179), 1);
    assert.equal(rules.tierFor(timed, 59), 3);
    assert.equal(rules.tierXp({ solved: 2, hard: 1 }), 20 + 100 + 40);
  });
});

describe('measuring solves', () => {
  const goals = () => Object.fromEntries(rules.ACHIEVEMENTS.map(a => [a.metric, a.goals]));
  const at = (day, hour = 12) => new Date(`2026-11-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00Z`);

  test('days, streak, all three types on one day, largest nonogram, difficulties', () => {
    const solves = [];
    // 1st–8th: a nonogram each day (8 days in a row); the 3rd also linelog + logical.
    // Difficulties: the nonograms 1, 2, 3, 4, 5, 1, 2, 3.
    for (let d = 1; d <= 8; d++) solves.push({ type: 'nonogram', width: 5, height: 5, difficulty: (d - 1) % 5 + 1, solvedAt: at(d) });
    solves.push({ type: 'linelog', width: 10, height: 10, difficulty: 3, solvedAt: at(3, 13) });
    solves.push({ type: 'logical', difficulty: 5, solvedAt: at(3, 14) });
    // A gap, then a big nonogram (20×25 counts as 20) and one without a difficulty.
    solves.push({ type: 'nonogram', width: 20, height: 25, difficulty: 4, solvedAt: at(20) });
    solves.push({ type: 'nonogram', width: 10, height: 10, difficulty: null, solvedAt: at(21) });
    const m = A.playMetrics(solves, goals());
    assert.equal(m.solved.value, 12);
    assert.deepEqual(m.solved.dates, [at(8), null, null], '10th solve');
    assert.equal(m.solveDays.value, 10);
    assert.equal(m.longestStreak.value, 8);
    assert.deepEqual(m.longestStreak.dates, [at(7), null, null], 'the 7th day in a row');
    assert.equal(m.triDays.value, 1);
    assert.deepEqual(m.triDays.dates[0], at(3, 14));
    assert.equal(m.largestNonogram.value, 20);
    assert.deepEqual(m.largestNonogram.dates, [at(20), at(20), null]);
    assert.equal(m.easySolved.value, 4, '★1–2: days 1, 2, 6, 7');
    assert.equal(m.mediumSolved.value, 3, '★3: days 3, 8 and the linelog');
    assert.equal(m.hardSolved.value, 4, '★4–5: days 4, 5, the logical, the big nonogram');
    // Nonogram 1–5 (day 5 is the 5th step), linelog 3, logical 5.
    assert.equal(m.difficultySteps.value, 7);
    assert.deepEqual(m.difficultySteps.dates, [at(3, 14), null, null], 'the 5th different pair');
    assert.equal(m.logical5Solved.value, 1);
  });

  test('no solves: nothing reached', () => {
    const m = A.playMetrics([], goals());
    assert.equal(m.solved.value, 0);
    assert.equal(m.longestStreak.value, 0);
    assert.equal(m.hardSolved.value, 0);
    assert.equal(m.difficultySteps.value, 0);
    assert.equal(m.largestNonogram.value, null);
    assert.deepEqual(A.newTiers(1, m, []), []);
  });
});

describe('awarding', () => {
  test('the 10th solve gives Rätselfreund and Fingerübung Bronze; tiers stay when solves go', async () => {
    const anna = await makeUser();
    const puzzles = [];
    for (let i = 0; i < 10; i++) puzzles.push(await nonogram());
    const old = Date.now() - 30 * DAY;
    await PuzzleSolve.bulkCreate(puzzles.slice(0, 9).map((p, i) => ({
      UserId: anna.id, PuzzleId: p.id, createdAt: new Date(old + i * 1000), updatedAt: new Date(old + i * 1000)
    })));
    assert.deepEqual(await tiersOf(anna), []);

    const res = await api().post(`/api/puzzles/${puzzles[9].id}/solve`).set('Authorization', anna.auth)
      .send({ answer: solutionOf(puzzles[9]) });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.firstSolve, true);
    assert.deepEqual(await tiersOf(anna), ['easy:1', 'solved:1']);
    const row = await UserAchievement.findOne({ where: { UserId: anna.id } });
    assert.ok(Date.now() - row.reachedAt < 60e3, 'reached now, with the 10th solve');

    await PuzzleSolve.destroy({ where: { UserId: anna.id } });
    await A.award(anna.id);
    assert.deepEqual(await tiersOf(anna), ['easy:1', 'solved:1'], 'a reached tier is kept');
  });

  test('the 5th hard puzzle gives Harte Nuss Bronze, the 5th difficulty Stufenleiter Bronze', async () => {
    const ben = await makeUser();
    const hard = [];
    for (let i = 0; i < 5; i++) hard.push(await nonogram({ difficulty: 4 + (i % 2) }));
    await PuzzleSolve.bulkCreate(hard.slice(0, 4).map(p => ({ UserId: ben.id, PuzzleId: p.id })));
    await api().post(`/api/puzzles/${hard[4].id}/solve`).set('Authorization', ben.auth)
      .send({ answer: solutionOf(hard[4]) }).expect(200);
    assert.deepEqual(await tiersOf(ben), ['hard:1']);

    // Nonogram ★4 and ★5 so far; ★1, ★2 and ★3 make five steps.
    for (const difficulty of [1, 2, 3]) {
      const puzzle = await nonogram({ difficulty });
      await api().post(`/api/puzzles/${puzzle.id}/solve`).set('Authorization', ben.auth)
        .send({ answer: solutionOf(puzzle) }).expect(200);
    }
    assert.deepEqual(await tiersOf(ben), ['hard:1', 'ladder:1']);
  });

  test('publishing after the review gives Rätselautor; own solves do not count for the author', async () => {
    const author = await makeUser();
    const admin = await makeUser('Admin');
    const puzzle = await nonogram({ UserId: author.id, status: 'pending' });
    await api().post(`/api/admin/puzzles/${puzzle.id}/review`).set('Authorization', admin.auth)
      .send({ decision: 'approve' }).expect(200);
    assert.deepEqual(await tiersOf(author), ['author:1']);

    // 99 solves by others + the author's own: no Publikumsliebling yet.
    const players = await User.bulkCreate(Array.from({ length: 99 }, (_, i) => ({ username: `fan${i}`, email: `fan${i}@example.com` })));
    await PuzzleSolve.bulkCreate(players.map(p => ({ UserId: p.id, PuzzleId: puzzle.id })));
    await api().post(`/api/puzzles/${puzzle.id}/solve`).set('Authorization', author.auth).send({ answer: solutionOf(puzzle) }).expect(200);
    assert.deepEqual(await tiersOf(author), ['author:1']);
    // The 100th other player's first solve does it.
    const fan = await makeUser();
    await api().post(`/api/puzzles/${puzzle.id}/solve`).set('Authorization', fan.auth).send({ answer: solutionOf(puzzle) }).expect(200);
    assert.deepEqual(await tiersOf(author), ['audience:1', 'author:1']);
  });

  test('ratings: Kritiker for the rater, Sternekoch after 5 good ratings by others', async () => {
    const author = await makeUser();
    const puzzle = await nonogram({ UserId: author.id });
    const raters = await User.bulkCreate(Array.from({ length: 4 }, (_, i) => ({ username: `critic${i}`, email: `critic${i}@example.com` })));
    await PuzzleRating.bulkCreate(raters.map(r => ({ UserId: r.id, PuzzleId: puzzle.id, rating: 5 })));
    // The author's own rating does not count.
    await PuzzleRating.create({ UserId: author.id, PuzzleId: puzzle.id, rating: 5 });
    await A.award(author.id, ['creator']);
    assert.deepEqual(await tiersOf(author), ['author:1']);

    const rater = await makeUser();
    const others = await Promise.all(Array.from({ length: 9 }, () => nonogram()));
    await PuzzleRating.bulkCreate(others.map(p => ({ UserId: rater.id, PuzzleId: p.id, rating: 4 })));
    await api().put(`/api/puzzles/${puzzle.id}/rating`).set('Authorization', rater.auth).send({ rating: 4 }).expect(200);
    // 5, 5, 5, 5, 4 → 4.8 from five other players.
    assert.deepEqual(await tiersOf(author), ['author:1', 'chef:1']);
    assert.deepEqual(await tiersOf(rater), ['critic:1']);
  });

  test('upvotes by others give Guter Tipp to the comment author', async () => {
    const writer = await makeUser();
    const puzzle = await nonogram();
    const comment = await Comment.create({ text: 'Tipp', UserId: writer.id, PuzzleId: puzzle.id, replyId: -1, date: new Date() });
    const voters = await User.bulkCreate(Array.from({ length: 4 }, (_, i) => ({ username: `voter${i}`, email: `voter${i}@example.com` })));
    await CommentUpvote.bulkCreate([...voters.map(v => ({ UserId: v.id, CommentId: comment.id })), { UserId: writer.id, CommentId: comment.id }]);
    await A.award(writer.id);
    assert.deepEqual(await tiersOf(writer), [], 'own upvote does not count');
    const fifth = await makeUser();
    await api().post(`/api/commentupvote/${comment.id}`).set('Authorization', fifth.auth).expect(200);
    assert.deepEqual(await tiersOf(writer), ['tip:1']);
  });

  test('backfill gives existing users their tiers with the dates from their data', async () => {
    const old = await User.create({ username: 'veteran', email: 'veteran@example.com' });
    const start = Date.parse('2026-01-01T10:00:00Z');
    const puzzles = await Promise.all(Array.from({ length: 30 }, () => nonogram()));
    await PuzzleSolve.bulkCreate(puzzles.map((p, i) => ({
      UserId: old.id, PuzzleId: p.id, createdAt: new Date(start + i * DAY), updatedAt: new Date(start + i * DAY)
    })));
    const added = await A.backfill();
    assert.ok(added >= 4);
    assert.deepEqual(await tiersOf(old), ['days:1', 'easy:1', 'solved:1', 'streak:1', 'streak:2']);
    const rows = await UserAchievement.findAll({ where: { UserId: old.id }, raw: true });
    const dateOf = key => new Date(rows.find(r => r.key === key).reachedAt).getTime();
    assert.equal(dateOf('solved'), start + 9 * DAY, '10th solve');
    const streak = rows.filter(r => r.key === 'streak').sort((a, b) => a.tier - b.tier).map(r => new Date(r.reachedAt).getTime());
    assert.deepEqual(streak, [start + 6 * DAY, start + 29 * DAY], '7th and 30th day in a row');
    assert.equal(dateOf('days'), start + 29 * DAY, '30th day');
    assert.equal(await A.backfill(), 0, 'running it again adds nothing');
  });

  test('rarity: share of players with at least the tier', async () => {
    const { players, shares } = await A.rarity({ fresh: true });
    const holders = await UserAchievement.count({ where: { key: 'hard', tier: 1 } });
    assert.ok(players > 0 && holders > 0);
    assert.equal(shares.hard[0], (holders / players) * 100);
    assert.equal(shares.hard[2], 0);
  });
});

describe('endpoints and settings', () => {
  let owner, other;

  before(async () => {
    owner = await makeUser();
    other = await makeUser();
    // Five hard puzzles: Harte Nuss Bronze.
    for (let i = 0; i < 5; i++) {
      const puzzle = await nonogram({ difficulty: 5 });
      await api().post(`/api/puzzles/${puzzle.id}/solve`).set('Authorization', owner.auth)
        .send({ answer: solutionOf(puzzle), seconds: 100 }).expect(200);
    }
  });

  test('GET achievements: owner only, with level, badges, rarity', async () => {
    const res = await api().get(`/api/users/${owner.id}/achievements`).set('Authorization', owner.auth).expect(200);
    assert.equal(res.body.badges.length, 16);
    const hard = res.body.badges.find(b => b.key === 'hard');
    assert.equal(hard.tier, 1);
    assert.equal(hard.value, 5);
    assert.ok(hard.reachedAt[0] && !hard.reachedAt[1] && !hard.reachedAt[2]);
    assert.equal(res.body.earned, 1);
    assert.equal(res.body.total, 48);
    // 40 XP from Harte Nuss and 5 × 5 for the solves.
    assert.equal(res.body.level.xp, 65);
    assert.equal(res.body.level.fromSolves, 25);
    assert.equal(res.body.level.level, 1);
    assert.deepEqual(res.body.pinned, []);
    assert.equal(res.body.rarity.shares.hard.length, 3);
    await api().get(`/api/users/${owner.id}/achievements`).set('Authorization', other.auth).expect(403);
    await api().get(`/api/users/${owner.id}/achievements`).expect(403);
  });

  test('public profile shows the level', async () => {
    const res = await api().get(`/api/users/${owner.id}`).expect(200);
    assert.equal(res.body.level, 1);
  });

  test('dashboard feed has the new tiers', async () => {
    const res = await api().get('/api/users/me/dashboard').set('Authorization', owner.auth).expect(200);
    const tiers = res.body.activity.items.filter(i => i.kind === 'achievement');
    assert.deepEqual(tiers.map(i => `${i.key}:${i.tier}:${i.xp}`).sort(), ['hard:1:40']);
  });

  test('Vitrine: up to 3 different reached badges', async () => {
    const patch = body => api().patch(`/api/users/${owner.id}`).set('Authorization', owner.auth).send(body);
    const bad = async (body, why) => {
      const res = await patch(body);
      assert.equal(res.status, 400, why);
      assert.equal(res.body.code, 'VALIDATION_SETTING');
      assert.equal(res.body.params.field, 'pinnedAchievements');
    };
    await bad({ pinnedAchievements: ['solved'] }, 'not reached');
    await bad({ pinnedAchievements: ['dragon'] }, 'unknown badge');
    await bad({ pinnedAchievements: ['hard', 'hard'] }, 'twice');
    await bad({ pinnedAchievements: 'hard' }, 'not a list');
    await UserAchievement.bulkCreate(['solved', 'days', 'tri'].map(key => ({ UserId: owner.id, key, tier: 1, reachedAt: new Date() })));
    await bad({ pinnedAchievements: ['hard', 'solved', 'days', 'tri'] }, 'more than 3');
    const ok = await patch({ pinnedAchievements: ['days', 'hard'] }).expect(200);
    assert.deepEqual(ok.body.user.pinnedAchievements, ['days', 'hard']);
    const read = await api().get(`/api/users/${owner.id}/achievements`).set('Authorization', owner.auth).expect(200);
    assert.deepEqual(read.body.pinned, ['days', 'hard']);
    await patch({ pinnedAchievements: [] }).expect(200);
  });

  test('titles: only those unlocked by a Gold tier', async () => {
    const patch = body => api().patch(`/api/users/${owner.id}`).set('Authorization', owner.auth).send(body);
    const locked = await patch({ titleKey: 'toughNut' });
    assert.equal(locked.status, 400);
    assert.equal(locked.body.params.field, 'titleKey');
    assert.equal((await patch({ titleKey: 'emperor' })).status, 400);
    await UserAchievement.create({ UserId: owner.id, key: 'hard', tier: 3, reachedAt: new Date() });
    const ok = await patch({ titleKey: 'toughNut' }).expect(200);
    assert.equal(ok.body.user.titleKey, 'toughNut');
    assert.equal((await api().get(`/api/users/${owner.id}`)).body.titleKey, 'toughNut');
    await patch({ titleKey: null }).expect(200);
  });

  test('export lists the tiers and the level; deleting the account removes them', async () => {
    const exp = await api().get(`/api/users/${owner.id}/export`).set('Authorization', owner.auth).expect(200);
    assert.ok(exp.body.achievements.some(a => a.key === 'hard' && a.tier === 3));
    assert.equal(typeof exp.body.level.xp, 'number');
    assert.ok(Array.isArray(exp.body.account.pinnedAchievements));
    await api().delete(`/api/users/${owner.id}`).set('Authorization', owner.auth).set('X-Forwarded-For', ip())
      .send({ password: PASSWORD }).expect(200);
    assert.equal(await UserAchievement.count({ where: { UserId: owner.id } }), 0);
  });
});
