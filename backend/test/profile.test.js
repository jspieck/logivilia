// User area Phase 5 – Öffentliches Profil: what GET /users/:id shows to
// whom (privacy flags), "Du vs. X", following and the weekly digest e-mail
// (batched through the mail queue), reports and the Admin list, export and
// account deletion (docs/USER_AREA_PLAN.md).

process.env.NODE_ENV = 'test';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const createApp = require('../createApp');
const {
  sequelize, Puzzle, PuzzleSolve, PuzzleRating, Comment, CommentUpvote, User, UserAchievement, UserFollow, UserReport
} = require('../models');
const { resetDatabase } = require('../migrator');
const { testOutbox } = require('../utils/mailer');
const mailQueue = require('../utils/mailQueue');
const followMails = require('../utils/followMails');
const A = require('../utils/achievements');

const app = createApp();
const api = () => request(app);
const PASSWORD = 'secret123';
const DAY = 86400e3;

let ipCount = 0;
const ip = () => `10.5.${Math.floor(++ipCount / 250)}.${ipCount % 250 + 1}`;

let nameCount = 0;
async function makeUser ({ role = 'Mitglied', ...fields } = {}) {
  const name = `visitor${++nameCount}`;
  const user = await User.create({
    username: name, email: `${name}@example.com`, password: PASSWORD, role, emailVerified: true, ...fields
  });
  const res = await api().post('/api/login').set('X-Forwarded-For', ip()).send({ email: `${name}@example.com`, password: PASSWORD });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  user.auth = `Bearer ${res.body.token}`;
  return user;
}

let puzzleCount = 0;
function nonogram ({ size = 10, UserId = null, status = 'published', difficulty = 1 } = {}) {
  const solution = Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => (r === 0 && c === 0 ? 1 : 0)));
  return Puzzle.create({
    type: 'nonogram', name: `Profilbild ${++puzzleCount}`, difficulty, UserId, status,
    data: { width: size, height: size, numColor: 1, colors: ['#ffffff', '#000000'], solution }
  });
}

const solve = (user, puzzle, bestSeconds, daysAgo = 0) => {
  const at = new Date(Date.now() - daysAgo * DAY);
  return PuzzleSolve.create({ UserId: user.id, PuzzleId: puzzle.id, bestSeconds, createdAt: at, updatedAt: at });
};

const get = (path, user) => {
  const req = api().get(`/api${path}`).set('X-Forwarded-For', ip());
  return user ? req.set('Authorization', user.auth) : req;
};
const post = (path, user, body = {}) => api().post(`/api${path}`).set('X-Forwarded-For', ip()).set('Authorization', user.auth).send(body);
const del = (path, user) => api().delete(`/api${path}`).set('X-Forwarded-For', ip()).set('Authorization', user.auth);

before(async () => {
  await A.ready;
  await resetDatabase();
});

after(() => sequelize.close());

describe('public profile', () => {
  let author, fan, guestView;

  before(async () => {
    author = await makeUser({ bio: 'Nonogramme zum Kaffee', city: 'Hamburg', pinnedAchievements: ['solved', 'author', 'critic'] });
    fan = await makeUser();
    const own = [await nonogram({ UserId: author.id }), await nonogram({ UserId: author.id })];
    await nonogram({ UserId: author.id, status: 'pending' });
    await solve(fan, own[0], 90);
    await PuzzleRating.create({ UserId: fan.id, PuzzleId: own[0].id, rating: 5 });
    const other = await nonogram();
    await solve(author, other, 120, 1);
    const comment = await Comment.create({ UserId: author.id, PuzzleId: other.id, replyId: -1, text: encodeURIComponent('Hinweis 7 ist der Schlüssel!'), date: new Date() });
    await CommentUpvote.create({ UserId: fan.id, CommentId: comment.id });
    await UserAchievement.create({ UserId: author.id, key: 'author', tier: 1, reachedAt: new Date() });
    await UserAchievement.create({ UserId: author.id, key: 'author', tier: 2, reachedAt: new Date() });
    guestView = (await get(`/users/${author.id}`)).body;
  });

  test('guests see created puzzles, comments, the Vitrine, recent solves and ranks', async () => {
    assert.equal(guestView.username, author.username);
    assert.equal(guestView.puzzles.total, 2, 'pending puzzles are left out');
    const rated = guestView.puzzles.items.find(p => p.solves === 1);
    assert.deepEqual(rated.rating, { average: 5, count: 1 });
    assert.equal(rated.solvedByViewer, null);
    assert.equal(guestView.puzzles.solves, 1);
    assert.equal(guestView.comments.length, 1);
    assert.equal(guestView.comments[0].text, 'Hinweis 7 ist der Schlüssel!');
    assert.equal(guestView.comments[0].upvotes, 1);
    // Only reached badges are pinned, with their highest tier.
    assert.deepEqual(guestView.vitrine.pinned.map(p => [p.key, p.tier]), [['author', 2]]);
    assert.deepEqual(guestView.vitrine.counts, [1, 1, 0]);
    assert.equal(guestView.recentSolves.length, 1);
    assert.equal(guestView.ranks.nonogram.rank, 1);
    assert.deepEqual(guestView.visible, { stats: true, solves: true, ranks: true });
    assert.equal(guestView.followers, 0);
    assert.equal(guestView.following, null);
    for (const secret of ['email', 'password', 'privacy', 'notifications', 'followDigestAt']) {
      assert.ok(!(secret in guestView), secret);
    }
  });

  test('a logged-in visitor sees which puzzles they solved', async () => {
    const res = await get(`/users/${author.id}`, fan);
    assert.equal(res.body.puzzles.solvedByViewer, 1);
    assert.equal(res.body.following, false);
  });

  test('flags off: no recent solves, ranks or comparison; the owner still sees them, the preview does not', async () => {
    const shy = await makeUser({ privacy: { stats: false, solves: false, city: false } , city: 'Köln' });
    await solve(shy, await nonogram(), 50);
    const visitor = await get(`/users/${shy.id}`, fan);
    assert.equal(visitor.body.recentSolves, null);
    assert.equal(visitor.body.ranks, null);
    assert.equal(visitor.body.city, null);
    assert.deepEqual(visitor.body.visible, { stats: false, solves: false, ranks: false });
    assert.equal((await get(`/users/${shy.id}/compare`, fan)).status, 403);
    assert.equal((await get(`/users/${shy.id}/stats`, fan)).status, 403);

    const owner = await get(`/users/${shy.id}`, shy);
    assert.equal(owner.body.recentSolves.length, 1);
    const preview = await get(`/users/${shy.id}?view=public`, shy);
    assert.equal(preview.body.recentSolves, null);
    assert.equal(preview.body.ranks, null);
  });

  test('visitors may open stats and solves while the flags are on', async () => {
    assert.equal((await get(`/users/${author.id}/stats`, fan)).status, 200);
    assert.equal((await get(`/users/${author.id}/solves`, fan)).status, 200);
    assert.equal((await get(`/users/${author.id}/achievements`, fan)).status, 403);
  });

  test('off the leaderboard: no ranks for visitors', async () => {
    const hidden = await makeUser({ privacy: { leaderboard: false } });
    await solve(hidden, await nonogram(), 70);
    const res = await get(`/users/${hidden.id}`, fan);
    assert.equal(res.body.ranks, null);
    assert.equal(res.body.recentSolves.length, 1);
  });

  test('unknown users are 404', async () => {
    assert.equal((await get('/users/999999')).status, 404);
  });
});

describe('Du vs. X', () => {
  test('solves per type, a shared best time, streak, Gold tiers and who was faster', async () => {
    const me = await makeUser();
    const them = await makeUser();
    const shared = [await nonogram({ size: 15 }), await nonogram({ size: 15 }), await nonogram({ size: 15 })];
    await solve(me, shared[0], 200, 2);
    await solve(me, shared[1], 300, 1);
    await solve(me, shared[2], 100, 0);
    await solve(them, shared[0], 221, 5);
    await solve(them, shared[1], 250, 5);
    await solve(them, await nonogram({ size: 5 }), 30, 5);
    await UserAchievement.create({ UserId: them.id, key: 'blitz', tier: 3, reachedAt: new Date() });

    const res = await get(`/users/${them.id}/compare`, me);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.solved.me.nonogram, 3);
    assert.equal(res.body.solved.them.nonogram, 3);
    assert.deepEqual(res.body.bestTime, { category: 'nonogram-medium', me: 100, them: 221 });
    assert.deepEqual(res.body.longestStreak, { me: 3, them: 1 });
    assert.deepEqual(res.body.gold, { me: 0, them: 1 });
    assert.deepEqual(res.body.shared, { count: 2, meFaster: 1, themFaster: 1 });
    assert.equal(res.body.them.username, them.username);

    assert.equal((await get(`/users/${me.id}/compare`, me)).body.code, 'COMPARE_SELF');
    assert.equal((await get(`/users/${them.id}/compare`)).status, 403, 'guests cannot compare');
  });

  test('without the solves flag the shared solves stay hidden', async () => {
    const me = await makeUser();
    const them = await makeUser({ privacy: { solves: false } });
    const res = await get(`/users/${them.id}/compare`, me);
    assert.equal(res.status, 200);
    assert.equal(res.body.shared, null);
    assert.equal(res.body.bestTime, null);
  });
});

describe('follow', () => {
  test('follow, count, unfollow; nobody follows themself', async () => {
    const star = await makeUser();
    const fan = await makeUser();
    let res = await post(`/users/${star.id}/follow`, fan);
    assert.deepEqual(res.body, { following: true, followers: 1 });
    res = await post(`/users/${star.id}/follow`, fan);
    assert.equal(res.body.followers, 1, 'following twice is one follow');
    assert.equal((await get(`/users/${star.id}`, fan)).body.following, true);
    assert.equal((await get(`/users/${star.id}`)).body.followers, 1);
    assert.equal((await post(`/users/${star.id}/follow`, star)).body.code, 'FOLLOW_SELF');
    assert.equal((await api().post(`/api/users/${star.id}/follow`).set('X-Forwarded-For', ip())).status, 403);

    const following = await get('/users/me/following', fan);
    assert.deepEqual(following.body.map(u => u.username), [star.username]);

    res = await del(`/users/${star.id}/follow`, fan);
    assert.deepEqual(res.body, { following: false, followers: 0 });
  });

  test('only the user and Admins see who follows them', async () => {
    const star = await makeUser();
    const fan = await makeUser();
    const admin = await makeUser({ role: 'Admin' });
    await post(`/users/${star.id}/follow`, fan);
    assert.deepEqual((await get(`/users/${star.id}/followers`, star)).body.map(u => u.username), [fan.username]);
    assert.equal((await get(`/users/${star.id}/followers`, admin)).status, 200);
    assert.equal((await get(`/users/${star.id}/followers`, fan)).status, 403);
  });
});

describe('weekly follow digest', () => {
  // A Wednesday; the digest of that week went out on Monday 08:00.
  const NOW = new Date('2026-11-25T12:00:00Z');
  const MONDAY = new Date('2026-11-23T07:00:00Z'); // 08:00 in Berlin (CET)
  const before = ms => new Date(MONDAY.getTime() - ms);

  test('the digest starts on Monday 08:00 German time', () => {
    assert.equal(followMails.digestStart(NOW).toISOString(), MONDAY.toISOString());
    assert.equal(followMails.digestStart(new Date('2026-11-23T06:59:00Z')).toISOString(), '2026-11-16T07:00:00.000Z');
    // Summer time: 08:00 is 06:00 UTC.
    assert.equal(followMails.digestStart(new Date('2026-06-24T12:00:00Z')).toISOString(), '2026-06-22T06:00:00.000Z');
  });

  test('one e-mail per follower with last week\'s puzzles, queued and sent one by one, once', async () => {
    await UserFollow.destroy({ where: {} });
    const authorA = await makeUser();
    const authorB = await makeUser();
    const fans = [
      await makeUser(),
      await makeUser(),
      await makeUser({ notifications: { follow: false } }),
      await makeUser({ emailVerified: false }),
      await makeUser({ preferences: { locale: 'en' } })
    ];
    for (const fan of fans) {
      await UserFollow.create({ FollowerId: fan.id, FollowedId: authorA.id, createdAt: before(30 * DAY), updatedAt: before(30 * DAY) });
    }
    await UserFollow.create({ FollowerId: fans[0].id, FollowedId: authorB.id, createdAt: before(30 * DAY), updatedAt: before(30 * DAY) });
    // Followed only after the puzzle came out: not listed for that fan.
    await UserFollow.create({ FollowerId: fans[1].id, FollowedId: authorB.id, createdAt: before(DAY), updatedAt: before(DAY) });

    const lastWeek = await nonogram({ UserId: authorA.id });
    await lastWeek.update({ publishedAt: before(3 * DAY) });
    const byB = await nonogram({ UserId: authorB.id });
    await byB.update({ publishedAt: before(2 * DAY) });
    const tooOld = await nonogram({ UserId: authorA.id });
    await tooOld.update({ publishedAt: before(10 * DAY) });
    const thisWeek = await nonogram({ UserId: authorA.id });
    await thisWeek.update({ publishedAt: new Date(MONDAY.getTime() + DAY) });
    await nonogram({ UserId: authorA.id, status: 'pending' });

    testOutbox.length = 0;
    const queued = await followMails.run(NOW);
    assert.equal(queued, 3);
    assert.equal(testOutbox.length, 0, 'mails wait in the queue');
    assert.equal(mailQueue.pending(), 3);
    mailQueue.flush();
    assert.equal(testOutbox.length, 3);

    const mailTo = fan => testOutbox.find(m => m.to === fan.email);
    assert.match(mailTo(fans[0]).subject, /2 neue Rätsel/);
    assert.ok(mailTo(fans[0]).text.includes(`/puzzle/${lastWeek.id}`));
    assert.ok(mailTo(fans[0]).text.includes(`/puzzle/${byB.id}`));
    assert.ok(!mailTo(fans[0]).text.includes(`/puzzle/${tooOld.id}`));
    assert.ok(!mailTo(fans[0]).text.includes(`/puzzle/${thisWeek.id}`));
    assert.match(mailTo(fans[1]).subject, new RegExp(`Neues Rätsel von ${authorA.username}`));
    assert.ok(!mailTo(fans[1]).text.includes(`/puzzle/${byB.id}`));
    assert.ok(!mailTo(fans[2]), 'switched off');
    assert.ok(!mailTo(fans[3]), 'unverified');
    assert.match(mailTo(fans[4]).subject, /New puzzle by/);
    assert.ok(mailTo(fans[4]).text.includes('/einstellungen/benachrichtigungen'));

    // Again in the same week: nothing new.
    assert.equal(await followMails.run(new Date(NOW.getTime() + 3600e3)), 0);
    // Next Monday: only what came out since.
    testOutbox.length = 0;
    assert.equal(await followMails.run(new Date(NOW.getTime() + 7 * DAY)), 3);
    mailQueue.flush();
    assert.ok(testOutbox.every(m => m.text.includes(`/puzzle/${thisWeek.id}`) && !m.text.includes(`/puzzle/${lastWeek.id}`)));
  });

  test('the queue sends on its own, one e-mail per interval', async () => {
    testOutbox.length = 0;
    mailQueue.enqueue({ to: 'a@example.com', subject: 'a', text: 'a' });
    mailQueue.enqueue({ to: 'b@example.com', subject: 'b', text: 'b' });
    assert.equal(testOutbox.length, 0);
    await new Promise(resolve => setTimeout(resolve, mailQueue.INTERVAL_MS + 200));
    assert.equal(testOutbox.length, 1);
    mailQueue.flush();
    assert.equal(testOutbox.length, 2);
  });

  test('publishing sets publishedAt (review approval and Admin puzzles)', async () => {
    const author = await makeUser();
    const admin = await makeUser({ role: 'Admin' });
    const pending = await nonogram({ UserId: author.id, status: 'pending' });
    assert.equal(pending.publishedAt ?? null, null);
    const res = await post(`/admin/puzzles/${pending.id}/review`, admin, { decision: 'approve' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    await pending.reload();
    assert.ok(pending.publishedAt instanceof Date);
  });
});

describe('report', () => {
  test('logged-in users report a profile once; Admins list it with the reporter and mark it handled', async () => {
    const troll = await makeUser({ bio: 'Werbung' });
    const reporter = await makeUser();
    const admin = await makeUser({ role: 'Admin' });

    assert.equal((await post(`/users/${troll.id}/report`, reporter, { reason: 'spam' })).body.code, 'REPORT_INVALID');
    assert.equal((await post(`/users/${troll.id}/report`, reporter, { reason: 'other', text: 'x'.repeat(501) })).body.code, 'REPORT_INVALID');
    assert.equal((await post(`/users/${reporter.id}/report`, reporter, { reason: 'bio' })).body.code, 'REPORT_SELF');
    assert.equal((await api().post(`/api/users/${troll.id}/report`).set('X-Forwarded-For', ip()).send({ reason: 'bio' })).status, 403);

    const res = await post(`/users/${troll.id}/report`, reporter, { reason: 'bio', text: '  Nur Werbung  ' });
    assert.equal(res.status, 201);
    assert.equal((await post(`/users/${troll.id}/report`, reporter, { reason: 'username' })).body.code, 'REPORT_EXISTS');

    assert.equal((await get('/admin/reports', reporter)).status, 403);
    const list = await get('/admin/reports', admin);
    const item = list.body.find(r => r.reported.id === troll.id);
    assert.equal(item.reason, 'bio');
    assert.equal(item.text, 'Nur Werbung');
    assert.equal(item.reported.bio, 'Werbung');
    assert.equal(item.reporter.username, reporter.username);

    assert.equal((await post(`/admin/reports/${item.id}/handled`, reporter)).status, 403);
    const handled = await post(`/admin/reports/${item.id}/handled`, admin);
    assert.equal(handled.body.status, 'handled');
    assert.ok(!(await get('/admin/reports', admin)).body.some(r => r.id === item.id));
    const done = await get('/admin/reports?status=handled', admin);
    assert.equal(done.body.find(r => r.id === item.id).handledBy.username, admin.username);
    assert.equal((await post('/admin/reports/999999/handled', admin)).status, 404);
    // Handled: the same user may report again.
    assert.equal((await post(`/users/${troll.id}/report`, reporter, { reason: 'username' })).status, 201);
  });
});

describe('export and deletion', () => {
  test('the export lists follows both ways and own reports', async () => {
    const me = await makeUser();
    const star = await makeUser();
    const fan = await makeUser();
    await post(`/users/${star.id}/follow`, me);
    await post(`/users/${me.id}/follow`, fan);
    await post(`/users/${star.id}/report`, me, { reason: 'username' });
    await post(`/users/${me.id}/report`, fan, { reason: 'bio' });
    const res = await get(`/users/${me.id}/export`, me);
    assert.deepEqual(res.body.following.map(f => f.user.username), [star.username]);
    assert.deepEqual(res.body.followers.map(f => f.user.username), [fan.username]);
    assert.equal(res.body.reports.length, 1, 'reports about the user are not in the export');
    assert.equal(res.body.reports[0].reportedUserId, star.id);
  });

  test('deleting the account removes its follows and reports', async () => {
    const me = await makeUser();
    const star = await makeUser();
    const fan = await makeUser();
    await post(`/users/${star.id}/follow`, me);
    await post(`/users/${me.id}/follow`, fan);
    await post(`/users/${star.id}/report`, me, { reason: 'username' });
    await post(`/users/${me.id}/report`, fan, { reason: 'bio' });
    const res = await api().delete(`/api/users/${me.id}`).set('Authorization', me.auth).set('X-Forwarded-For', ip()).send({ password: PASSWORD });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const { Op } = require('sequelize');
    assert.equal(await UserFollow.count({ where: { [Op.or]: [{ FollowerId: me.id }, { FollowedId: me.id }] } }), 0);
    assert.equal(await UserReport.count({ where: { [Op.or]: [{ ReporterId: me.id }, { UserId: me.id }] } }), 0);
    assert.equal((await get(`/users/${star.id}`)).body.followers, 0);
  });
});
