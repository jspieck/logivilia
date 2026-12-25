// The test version of the story case: only Admins get the pages, the pass is
// no login token, and it ends with the login or the Admin role.

process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const request = require('supertest');

const createApp = require('../createApp');
const { sequelize, User, UserSession } = require('../models');
const { resetDatabase } = require('../migrator');

const app = createApp();
const api = () => request(app);
const BASE = '/api/admin/story-preview';
let player, admin;

async function register (name) {
  const res = await api().post('/api/register').send({ username: name, email: `${name}@example.com`, password: 'secret123' });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return { id: res.body.user.id, auth: `Bearer ${res.body.token}` };
}

const open = who => api().post(BASE).set('Authorization', who.auth);
const passOf = res => res.headers['set-cookie'][0].split(';')[0];

async function refused (req) {
  const res = await req;
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/admin/review?tab=story');
}

before(async () => {
  await resetDatabase();
  player = await register('player');
  admin = await register('admin');
  await User.update({ role: 'Admin' }, { where: { id: admin.id } });
});

after(() => sequelize.close());

test('guests and players get neither a pass nor a page', async () => {
  assert.equal((await api().post(BASE)).status, 403);
  const res = await open(player);
  assert.equal(res.status, 403);
  assert.equal(res.headers['set-cookie'], undefined);
  await refused(api().get(`${BASE}/prolog.html`));
  await refused(api().get(`${BASE}/prolog.html`).set('Authorization', player.auth));
  await refused(api().get(`${BASE}/prolog.html`).set('Cookie', 'story_preview=nonsense'));
  // A login token is no pass.
  await refused(api().get(`${BASE}/prolog.html`).set('Cookie', `story_preview=${admin.auth.slice(7)}`));
});

test('an Admin opens every chapter, with a policy for exactly its scripts', async () => {
  const opened = await open(admin);
  assert.equal(opened.status, 200);
  assert.match(opened.headers['set-cookie'][0], /HttpOnly/);
  assert.match(opened.headers['set-cookie'][0], /SameSite=Strict/);
  assert.match(opened.headers['set-cookie'][0], new RegExp(`Path=${BASE}(;|$)`));
  assert.equal(opened.body.chapters.length, 7);
  const files = opened.body.chapters.map(c => c.url.split('/').pop());
  for (const { url } of opened.body.chapters) {
    const page = await api().get(url).set('Cookie', passOf(opened));
    assert.equal(page.status, 200, url);
    assert.match(page.headers['content-type'], /text\/html/);
    const policy = page.headers['content-security-policy'];
    const scripts = [...page.text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
    assert.ok(scripts.length, url);
    for (const [, code] of scripts) {
      assert.ok(policy.includes(crypto.createHash('sha256').update(code).digest('base64')), url);
    }
    assert.ok(!/script-src[^;]*unsafe/.test(policy));
    // The link to the next chapter leads to a page that is served.
    const next = page.text.match(/"weiter":\["([^"]+)"/);
    if (next) assert.ok(files.includes(next[1]), `${url} -> ${next[1]}`);
  }
});

test('only the chapters are served, not the files next to them', async () => {
  const pass = passOf(await open(admin));
  for (const file of ['build.mjs', 'player.html', '..%2Fkapitel1.md', '..%2F..%2F..%2F..%2Fpackage.json']) {
    assert.equal((await api().get(`${BASE}/${file}`).set('Cookie', pass)).status, 404, file);
  }
});

test('the pass is no login token', async () => {
  const token = passOf(await open(admin)).split('=')[1];
  assert.equal((await api().get('/api/admin/review').set('Authorization', `Bearer ${token}`)).status, 403);
});

test('the pass ends with the Admin role and with the login', async () => {
  const pass = passOf(await open(admin));
  const page = () => api().get(`${BASE}/finale.html`).set('Cookie', pass);
  assert.equal((await page()).status, 200);
  await User.update({ role: 'Mitglied' }, { where: { id: admin.id } });
  await refused(page());
  await User.update({ role: 'Admin' }, { where: { id: admin.id } });
  assert.equal((await page()).status, 200);
  await UserSession.destroy({ where: { UserId: admin.id } });
  await refused(page());
});
