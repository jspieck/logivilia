// User area Phase 3 – Einstellungen: PATCH /users/:id validation, privacy
// flags, password and e-mail changes, devices (UserSession), notification
// e-mails and the data export (docs/USER_AREA_PLAN.md).

process.env.NODE_ENV = 'test';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const createApp = require('../createApp');
const config = require('../config/config');
const { sequelize, Puzzle, PuzzleSolve, User, UserSession } = require('../models');
const { resetDatabase } = require('../migrator');
const { testOutbox } = require('../controllers/AuthenticationController');
const { settingsOf, validatePatch, DEFAULTS } = require('../utils/userSettings');
const { describeAgent } = require('../utils/sessions');
const { publicUser } = require('../utils/userView');
const { notifyAuthorOfReview } = require('../utils/reviewMails');

const app = createApp();
const api = () => request(app);
const PASSWORD = 'secret123';
const FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

const auth = token => `Bearer ${token}`;
// Register and login are rate-limited per IP; each call gets its own.
let ipCount = 0;
const ip = () => `10.0.${Math.floor(++ipCount / 250)}.${ipCount % 250 + 1}`;
const mailsTo = address => testOutbox.filter(m => m.to === address);

async function register (name) {
  const res = await api().post('/api/register').set('User-Agent', FIREFOX).set('X-Forwarded-For', ip())
    .send({ username: name, email: `${name}@example.com`, password: PASSWORD });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const mail = testOutbox.findLast(m => m.to === `${name}@example.com`);
  const token = mail.text.match(/\/verify\/([a-f0-9]+)/)[1];
  assert.equal((await api().post(`/api/verify/${token}`).set('X-Forwarded-For', ip())).status, 200);
  return { ...res.body, auth: auth(res.body.token) };
}

async function login (name, userAgent = FIREFOX, password = PASSWORD) {
  const res = await api().post('/api/login').set('User-Agent', userAgent).set('X-Forwarded-For', ip())
    .send({ email: `${name}@example.com`, password });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return auth(res.body.token);
}

let puzzle;

before(async () => {
  await resetDatabase();
  puzzle = await Puzzle.create({
    type: 'nonogram', name: 'Seed', difficulty: 1,
    data: { width: 2, height: 1, numColor: 1, colors: ['#ffffff', '#000000'], solution: [[1, 0]] }
  });
});

after(() => sequelize.close());

describe('settings values', () => {
  test('missing, null or text JSON gives complete settings with defaults', () => {
    assert.deepEqual(settingsOf({}), DEFAULTS);
    const fromText = settingsOf({ privacy: '{"city":false,"extra":1}', preferences: '{"theme":"dark","timer":"yes"}' });
    assert.equal(fromText.privacy.city, false);
    assert.equal(fromText.privacy.stats, true);
    assert.equal('extra' in fromText.privacy, false);
    assert.equal(fromText.preferences.theme, 'dark');
    assert.equal(fromText.preferences.timer, true, 'a wrong type falls back to the default');
    assert.equal(settingsOf({ avatar: 'dragon', headerColor: 'pink' }).avatar, 'bear');
  });

  test('a patch may only hold known fields and valid values', () => {
    const user = { privacy: { city: false } };
    assert.deepEqual(validatePatch({ privacy: { age: true } }, user).changes.privacy,
      { ...DEFAULTS.privacy, city: false, age: true });
    assert.equal(validatePatch({ role: 'Admin' }, user).error, 'role');
    assert.equal(validatePatch({ email: 'x@y.de' }, user).error, 'email');
    assert.equal(validatePatch({ bio: 'x'.repeat(501) }, user).error, 'bio');
    assert.equal(validatePatch({ bio: 'x'.repeat(500) }, user).error, undefined);
    assert.equal(validatePatch({ avatar: 'dragon' }, user).error, 'avatar');
    assert.equal(validatePatch({ privacy: { admin: true } }, user).error, 'privacy');
    assert.equal(validatePatch({ preferences: { theme: 'blue' } }, user).error, 'preferences');
    assert.equal(validatePatch({ birthyear: 1850 }, user).error, 'birthyear');
    assert.equal(validatePatch({ titleKey: 'master' }, user).error, 'titleKey');
    assert.equal(validatePatch({ favoriteType: '' }, user).changes.favoriteType, null);
  });

  test('user agents become browser, system and device', () => {
    assert.deepEqual(describeAgent(FIREFOX), { browser: 'Firefox', os: 'Windows', device: 'desktop' });
    assert.deepEqual(describeAgent(IPHONE), { browser: 'Safari', os: 'iOS', device: 'phone' });
    assert.deepEqual(describeAgent(''), { browser: null, os: null, device: 'desktop' });
  });
});

describe('PATCH /users/:id', () => {
  let erna, fritz;
  before(async () => {
    erna = await register('erna');
    fritz = await register('fritz');
  });

  test('saves profile fields and settings and answers with the own user', async () => {
    const res = await api().patch(`/api/users/${erna.user.id}`).set('Authorization', erna.auth).send({
      city: 'Hamburg', avatar: 'fox', headerColor: 'forest', favoriteType: 'linelog',
      privacy: { age: true }, preferences: { theme: 'dark', locale: 'en' }, notifications: { comment: false }
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.user.avatar, 'fox');
    assert.equal(res.body.user.privacy.age, true);
    assert.equal(res.body.user.privacy.city, true);
    assert.equal(res.body.user.preferences.theme, 'dark');
    assert.equal(res.body.user.notifications.comment, false);
    const me = await api().get('/api/users/me').set('Authorization', erna.auth);
    assert.equal(me.body.headerColor, 'forest');
    assert.equal(me.body.preferences.locale, 'en');
    assert.ok(me.body.sessionId);
    assert.equal('password' in me.body, false);
  });

  test('rejects unknown fields and invalid values', async () => {
    const role = await api().patch(`/api/users/${erna.user.id}`).set('Authorization', erna.auth).send({ role: 'Admin' });
    assert.equal(role.status, 400);
    assert.deepEqual(role.body, { code: 'VALIDATION_SETTING', params: { field: 'role' } });
    const bio = await api().patch(`/api/users/${erna.user.id}`).set('Authorization', erna.auth).send({ bio: 'x'.repeat(501) });
    assert.equal(bio.status, 400);
    assert.equal((await User.findByPk(erna.user.id)).role, 'Mitglied');
  });

  test('only the own account', async () => {
    const res = await api().patch(`/api/users/${erna.user.id}`).set('Authorization', fritz.auth).send({ city: 'X' });
    assert.equal(res.status, 403);
  });

  test('privacy flags hide city, gender and age on the public profile', async () => {
    await api().patch(`/api/users/${fritz.user.id}`).set('Authorization', fritz.auth)
      .send({ city: 'Köln', gender: 'Divers', birthyear: 1990 });
    let profile = (await api().get(`/api/users/${fritz.user.id}`)).body;
    assert.equal(profile.city, 'Köln');
    assert.equal(profile.gender, null, 'gender is hidden by default');
    assert.equal(profile.birthyear, null, 'age is hidden by default');
    assert.equal(profile.avatar, 'bear');
    assert.equal('privacy' in profile, false);
    await api().patch(`/api/users/${fritz.user.id}`).set('Authorization', fritz.auth)
      .send({ privacy: { city: false, gender: true, age: true } });
    profile = (await api().get(`/api/users/${fritz.user.id}`)).body;
    assert.equal(profile.city, null);
    assert.equal(profile.gender, 'Divers');
    assert.equal(profile.birthyear, 1990);
    assert.equal(publicUser({ id: 1, city: 'A', privacy: null }).city, 'A');
  });

  test('"In der Bestenliste erscheinen" off removes the user from rankings and the start page', async () => {
    await PuzzleSolve.create({ UserId: fritz.user.id, PuzzleId: puzzle.id });
    const ids = async () => (await api().get('/api/rankings')).body.nonogram.map(e => e.id);
    assert.ok((await ids()).includes(fritz.user.id));
    await api().patch(`/api/users/${fritz.user.id}`).set('Authorization', fritz.auth).send({ privacy: { leaderboard: false } });
    assert.equal((await ids()).includes(fritz.user.id), false);
    const home = await api().get('/api/home');
    assert.equal(home.body.topPlayers.some(p => p.id === fritz.user.id), false);
    // Fritz still sees his own place.
    const own = await api().get('/api/rankings').set('Authorization', fritz.auth);
    assert.equal(own.body.me.nonogram.hidden, true);
    assert.ok(own.body.me.nonogram.rank >= 1);
  });
});

describe('Bestenliste: period, trend and own place', () => {
  let anna, bert, cleo;
  const puzzles = [];
  const DAY = 86400000;
  const solve = async (user, index, daysAgo) => {
    const row = await PuzzleSolve.create({ UserId: user.user.id, PuzzleId: puzzles[index].id });
    const at = new Date(Date.now() - daysAgo * DAY);
    await sequelize.query('UPDATE PuzzleSolves SET createdAt = ? WHERE id = ?', { replacements: [at, row.id] });
  };

  before(async () => {
    for (let i = 0; i < 4; i++) {
      puzzles.push(await Puzzle.create({
        type: 'linelog', name: `Rank ${i}`, difficulty: 1, data: { width: 2, height: 2, solution: [] }
      }));
    }
    [anna, bert, cleo] = [await register('anna'), await register('bert'), await register('cleo')];
    // A week ago Anna led with 2; since then Bert solved 3 new ones.
    await solve(anna, 0, 30); await solve(anna, 1, 20);
    await solve(bert, 0, 10);
    await solve(bert, 1, 0); await solve(bert, 2, 0); await solve(bert, 3, 0);
    await solve(cleo, 0, 40);
  });

  const linelog = (body, user) => body.linelog.find(e => e.id === user.user.id);

  test('trend counts places gained since a week ago', async () => {
    const res = await api().get('/api/rankings');
    assert.equal(linelog(res.body, bert).trend, 1);
    assert.equal(linelog(res.body, anna).trend, -1);
    assert.equal(linelog(res.body, cleo).trend, 0);
  });

  test('period=week only counts this week\'s solves and has no trend', async () => {
    const res = await api().get('/api/rankings?period=week');
    assert.equal(res.body.period, 'week');
    assert.equal(linelog(res.body, bert).solvedCount, 3);
    assert.equal(linelog(res.body, cleo), undefined);
    assert.equal('trend' in linelog(res.body, bert), false);
    const bad = await api().get('/api/rankings?period=year');
    assert.equal(bad.body.period, 'all');
  });

  test('me gives the viewer\'s place and the player one place up', async () => {
    const res = await api().get('/api/rankings').set('Authorization', anna.auth);
    const me = res.body.me.linelog;
    const list = res.body.linelog;
    assert.equal(me.rank, list.findIndex(e => e.id === anna.user.id) + 1);
    assert.equal(me.solvedCount, 2);
    assert.equal(me.hidden, false);
    assert.deepEqual(me.next, { rank: me.rank - 1, username: list[me.rank - 2].username, solvedCount: list[me.rank - 2].solvedCount });
    assert.equal(res.body.me.logical, null);
  });
});

describe('password and e-mail', () => {
  let greta;
  before(async () => { greta = await register('greta'); });

  test('changing the password needs the current one and signs out other devices', async () => {
    const phone = await login('greta', IPHONE);
    const wrong = await api().post('/api/users/me/password').set('Authorization', greta.auth)
      .send({ currentPassword: 'nope1234', newPassword: 'better123' });
    assert.equal(wrong.status, 403);
    assert.equal(wrong.body.code, 'AUTH_WRONG_PASSWORD');
    const weak = await api().post('/api/users/me/password').set('Authorization', greta.auth)
      .send({ currentPassword: PASSWORD, newPassword: 'short' });
    assert.equal(weak.body.code, 'VALIDATION_PASSWORD');
    const res = await api().post('/api/users/me/password').set('Authorization', greta.auth)
      .send({ currentPassword: PASSWORD, newPassword: 'better123' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.ok(res.body.user.passwordChangedAt);
    assert.equal((await api().get('/api/users/me').set('Authorization', greta.auth)).status, 200, 'this device stays');
    assert.equal((await api().get('/api/users/me').set('Authorization', phone)).status, 403, 'others are signed out');
    assert.ok(mailsTo('greta@example.com').some(m => /Passwort/.test(m.subject)));
    await login('greta', FIREFOX, 'better123');
  });

  test('a new e-mail address counts only after its link was opened', async () => {
    const taken = await api().post('/api/users/me/email').set('Authorization', greta.auth)
      .send({ email: 'erna@example.com', password: 'better123' });
    assert.equal(taken.body.code, 'AUTH_EMAIL_TAKEN');
    const noPassword = await api().post('/api/users/me/email').set('Authorization', greta.auth)
      .send({ email: 'greta.neu@example.com', password: 'wrong' });
    assert.equal(noPassword.body.code, 'AUTH_WRONG_PASSWORD');

    const res = await api().post('/api/users/me/email').set('Authorization', greta.auth)
      .send({ email: 'greta.neu@example.com', password: 'better123' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.user.email, 'greta@example.com');
    assert.equal(res.body.user.pendingEmail, 'greta.neu@example.com');
    assert.ok(mailsTo('greta@example.com').some(m => m.text.includes('greta.neu@example.com')), 'old address is told');
    const link = mailsTo('greta.neu@example.com').at(-1).text.match(/\/verify\/([a-f0-9]+)/)[1];

    const verified = await api().post(`/api/verify/${link}`);
    assert.equal(verified.status, 200);
    assert.equal(verified.body.user.email, 'greta.neu@example.com');
    assert.equal(verified.body.user.pendingEmail, null);
    assert.equal(verified.body.user.emailVerified, true);
    assert.equal((await api().post('/api/login').set('X-Forwarded-For', ip()).send({ email: 'greta.neu@example.com', password: 'better123' })).status, 200);
  });

  test('a pending change can be cancelled; its link stops working', async () => {
    await api().post('/api/users/me/email').set('Authorization', greta.auth)
      .send({ email: 'greta.drei@example.com', password: 'better123' });
    const link = mailsTo('greta.drei@example.com').at(-1).text.match(/\/verify\/([a-f0-9]+)/)[1];
    const cancel = await api().delete('/api/users/me/email').set('Authorization', greta.auth);
    assert.equal(cancel.body.user.pendingEmail, null);
    assert.equal((await api().post(`/api/verify/${link}`)).body.code, 'AUTH_VERIFY_INVALID');
  });
});

describe('devices', () => {
  let hans;
  before(async () => { hans = await register('hans'); });

  test('each login is listed, the current one marked', async () => {
    const phone = await login('hans', IPHONE);
    const res = await api().get('/api/users/me/sessions').set('Authorization', phone);
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 2);
    const current = res.body.find(s => s.current);
    assert.deepEqual([current.browser, current.os, current.device], ['Safari', 'iOS', 'phone']);
    assert.equal(res.body.filter(s => s.current).length, 1);
  });

  test('signing out one device makes its token useless', async () => {
    const tablet = await login('hans', 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Safari/604.1');
    const list = (await api().get('/api/users/me/sessions').set('Authorization', hans.auth)).body;
    const target = list.find(s => s.device === 'tablet');
    const res = await api().delete(`/api/users/me/sessions/${target.id}`).set('Authorization', hans.auth);
    assert.equal(res.status, 200);
    assert.equal((await api().get('/api/users/me').set('Authorization', tablet)).status, 403);
    assert.equal((await api().get('/api/users/me').set('Authorization', hans.auth)).status, 200);
  });

  test('other users\' sessions cannot be signed out', async () => {
    const other = await register('ida');
    const mine = (await api().get('/api/users/me/sessions').set('Authorization', hans.auth)).body[0];
    const res = await api().delete(`/api/users/me/sessions/${mine.id}`).set('Authorization', other.auth);
    assert.equal(res.status, 404);
    assert.equal(res.body.code, 'SESSION_NOT_FOUND');
  });

  test('"Überall abmelden" signs out every device, also old tokens without a session', async () => {
    const user = await User.findByPk(hans.user.id);
    const legacy = auth(jwt.sign({ id: user.id }, config.authentication.jwtSecret, { expiresIn: 3600 }));
    assert.equal((await api().get('/api/users/me').set('Authorization', legacy)).status, 200, 'old tokens still work');
    const res = await api().delete('/api/users/me/sessions').set('Authorization', hans.auth);
    assert.equal(res.status, 200);
    assert.equal((await api().get('/api/users/me').set('Authorization', hans.auth)).status, 403);
    assert.equal((await api().get('/api/users/me').set('Authorization', legacy)).status, 403);
    assert.equal(await UserSession.count({ where: { UserId: user.id } }), 0);
    const again = await login('hans');
    assert.equal((await api().get('/api/users/me').set('Authorization', again)).status, 200);
  });

  test('expired sessions are not accepted', async () => {
    const token = await login('hans');
    const { sid } = jwt.decode(token.slice(7));
    await UserSession.update({ expiresAt: new Date(Date.now() - 1000) }, { where: { id: sid } });
    assert.equal((await api().get('/api/users/me').set('Authorization', token)).status, 403);
  });
});

describe('notification e-mails', () => {
  let author, player, third, own;
  before(async () => {
    author = await register('autorin');
    player = await register('spieler');
    third = await register('dritte');
    own = await Puzzle.create({
      type: 'nonogram', name: 'Eigenes', difficulty: 1, UserId: author.user.id,
      data: { width: 2, height: 1, numColor: 1, colors: ['#ffffff', '#000000'], solution: [[0, 1]] }
    });
  });

  const comment = (who, body) => api().post(`/api/puzzles/${own.id}/comments`).set('Authorization', who.auth).send(body);
  const settle = () => new Promise(resolve => setTimeout(resolve, 50));

  test('the author hears about a new comment at most once a day', async () => {
    const before = mailsTo('autorin@example.com').length;
    const first = await comment(player, { text: encodeURIComponent('Schönes Rätsel!') });
    assert.equal(first.status, 200);
    await settle();
    const mails = mailsTo('autorin@example.com');
    assert.equal(mails.length, before + 1);
    assert.match(mails.at(-1).subject, /Neuer Kommentar/);
    assert.ok(mails.at(-1).text.includes('Schönes Rätsel!'), 'text is decoded');
    await comment(third, { text: 'Noch einer' });
    await settle();
    assert.equal(mailsTo('autorin@example.com').length, before + 1);
    // Own comments never mail.
    await Puzzle.update({ commentMailAt: null }, { where: { id: own.id } });
    await comment(author, { text: 'Danke' });
    await settle();
    assert.equal(mailsTo('autorin@example.com').length, before + 1);
  });

  test('a reply mails the answered comment\'s author, in their language', async () => {
    await api().patch(`/api/users/${player.user.id}`).set('Authorization', player.auth).send({ preferences: { locale: 'en' } });
    const top = await comment(player, { text: 'Question?' });
    const before = mailsTo('spieler@example.com').length;
    await comment(third, { text: 'Answer', replyId: top.body.id });
    await settle();
    const mails = mailsTo('spieler@example.com');
    assert.equal(mails.length, before + 1);
    assert.match(mails.at(-1).subject, /replied to your comment/);
  });

  test('switched-off notifications send nothing', async () => {
    await api().patch(`/api/users/${player.user.id}`).set('Authorization', player.auth).send({ notifications: { reply: false } });
    await api().patch(`/api/users/${author.user.id}`).set('Authorization', author.auth)
      .send({ notifications: { comment: false, review: false } });
    await Puzzle.update({ commentMailAt: null }, { where: { id: own.id } });
    const top = await comment(player, { text: 'Hi' });
    const beforePlayer = mailsTo('spieler@example.com').length;
    const beforeAuthor = mailsTo('autorin@example.com').length;
    await comment(third, { text: 'Reply', replyId: top.body.id });
    await settle();
    assert.equal(mailsTo('spieler@example.com').length, beforePlayer);
    assert.equal(mailsTo('autorin@example.com').length, beforeAuthor);
    await notifyAuthorOfReview(own);
    assert.equal(mailsTo('autorin@example.com').length, beforeAuthor, 'review mail is off too');
  });
});

describe('data export', () => {
  test('includes the settings and the devices', async () => {
    const kim = await register('kim');
    await api().patch(`/api/users/${kim.user.id}`).set('Authorization', kim.auth).send({ avatar: 'owl', privacy: { stats: false } });
    const res = await api().get(`/api/users/${kim.user.id}/export`).set('Authorization', kim.auth);
    assert.equal(res.status, 200);
    assert.equal(res.body.account.avatar, 'owl');
    assert.equal(res.body.account.privacy.stats, false);
    assert.deepEqual(Object.keys(res.body.account.preferences).sort(), ['hideSolved', 'locale', 'theme', 'timer']);
    assert.ok(res.body.account.notifications);
    assert.equal(res.body.devices.length, 1);
    assert.equal(res.body.devices[0].browser, 'Firefox');
    assert.equal('id' in res.body.devices[0], false, 'session ids are secrets');
    const summary = await api().get('/api/users/me/data').set('Authorization', kim.auth);
    assert.deepEqual(summary.body, { solves: 0, savedGames: 0, ratings: 0, comments: 0, puzzles: 0, drafts: 0 });
  });

  test('deleting the account removes its sessions', async () => {
    const lea = await register('lea');
    const res = await api().delete(`/api/users/${lea.user.id}`).set('Authorization', lea.auth).send({ password: PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(await UserSession.count({ where: { UserId: lea.user.id } }), 0);
  });
});
