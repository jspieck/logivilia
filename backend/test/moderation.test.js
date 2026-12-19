// Moderation toolkit (audit B10): comment reports, word filter, user
// sanctions with reasons, the audit log and the review assistant.

process.env.NODE_ENV = 'test';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const createApp = require('../createApp');
const { sequelize, User } = require('../models');
const { resetDatabase } = require('../migrator');
const { testOutbox } = require('../controllers/AuthenticationController');
const { parseWord, findFilteredWords } = require('../utils/wordFilter');

const app = createApp();
const api = () => request(app);

async function register (name) {
  const res = await api().post('/api/register').send({ username: name, email: `${name}@example.com`, password: 'secret123' });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const mail = testOutbox.findLast(m => m.to === `${name}@example.com`);
  const token = mail.text.match(/\/verify\/([a-f0-9]+)/)[1];
  assert.equal((await api().post(`/api/verify/${token}`)).status, 200);
  return { id: res.body.user.id, auth: `Bearer ${res.body.token}`, email: `${name}@example.com` };
}

const nonogram = (extra = {}) => ({
  type: 'nonogram', name: 'Tiny', difficulty: 1,
  width: 3, height: 2, numColor: 1, colors: ['#ffffff', '#000000'], solution: [[1, 1, 1], [1, 0, 0]],
  ...extra
});

const comment = (who, puzzleId, text, replyId = -1) =>
  api().post(`/api/puzzles/${puzzleId}/comments`).set('Authorization', who.auth).send({ text: encodeURIComponent(text), replyId });
const audit = async (action) =>
  (await api().get('/api/admin/audit').query(action ? { action } : {}).set('Authorization', admin.auth)).body.actions;

let alice, bob, admin, puzzleId;

before(async () => {
  await resetDatabase();
  alice = await register('alice');
  bob = await register('bob');
  admin = await register('admin');
  await User.update({ role: 'Admin' }, { where: { id: admin.id } });
  const created = await api().post('/api/puzzles').set('Authorization', admin.auth).send(nonogram({ name: 'Public' }));
  assert.equal(created.status, 200, JSON.stringify(created.body));
  puzzleId = created.body.id;
});

after(() => sequelize.close());

describe('word filter', () => {
  test('matches whole words, prefixes and common tricks', () => {
    const words = ['idiot', 'depp*'].map(parseWord);
    assert.deepEqual(findFilteredWords('Du IDIOT!', words), ['idiot']);
    assert.deepEqual(findFilteredWords('Idiotenhügel ist ein Ort', words), []);
    assert.deepEqual(findFilteredWords('so ein Deppenrätsel', words), ['depp*']);
    assert.deepEqual(findFilteredWords('i.d.i.o.t', words), ['idiot']);
    assert.deepEqual(findFilteredWords('1d10t', words), ['idiot']);
    assert.equal(parseWord('two words'), null);
    assert.equal(parseWord('*'), null);
  });

  test('only Admins edit the list', async () => {
    assert.equal((await api().post('/api/admin/filter-words').set('Authorization', alice.auth).send({ word: 'x' })).status, 403);
    assert.equal((await api().post('/api/admin/filter-words').set('Authorization', admin.auth).send({ word: 'a b' })).status, 400);
    const added = await api().post('/api/admin/filter-words').set('Authorization', admin.auth).send({ word: ' Doof* ' });
    assert.equal(added.status, 201);
    assert.equal(added.body.word, 'doof*');
    const list = (await api().get('/api/admin/filter-words').set('Authorization', admin.auth)).body;
    assert.deepEqual(list.map(w => w.word), ['doof*']);
    assert.equal((await audit('filter.add'))[0].details.word, 'doof*');
  });

  test('a comment with a filter word is held until an Admin releases it', async () => {
    const res = await comment(alice, puzzleId, 'Total doofes Rätsel');
    assert.equal(res.status, 200);
    assert.equal(res.body.held, true);
    const visible = (await api().get(`/api/puzzles/${puzzleId}/comments`)).body;
    assert.equal(visible.some(c => c.id === res.body.id), false);

    const held = (await api().get('/api/admin/comments/held').set('Authorization', admin.auth)).body;
    const entry = held.find(c => c.id === res.body.id);
    assert.equal(entry.text, 'Total doofes Rätsel');
    assert.deepEqual(entry.words, ['doof*']);
    assert.equal(entry.author.username, 'alice');

    assert.equal((await api().post(`/api/admin/comments/${res.body.id}/release`).set('Authorization', alice.auth)).status, 403);
    assert.equal((await api().post(`/api/admin/comments/${res.body.id}/release`).set('Authorization', admin.auth)).status, 200);
    const after = (await api().get(`/api/puzzles/${puzzleId}/comments`)).body;
    assert.equal(after.some(c => c.id === res.body.id), true);
    assert.equal((await audit('comment.release'))[0].targetId, res.body.id);
  });
});

describe('comment reports', () => {
  let commentId, reportId;

  before(async () => {
    commentId = (await comment(alice, puzzleId, 'Die Lösung ist oben links')).body.id;
  });

  test('users report a comment once; not their own', async () => {
    assert.equal((await api().post(`/api/comments/${commentId}/report`).send({ reason: 'spoiler' })).status, 403);
    assert.equal((await api().post(`/api/comments/${commentId}/report`).set('Authorization', alice.auth).send({ reason: 'spoiler' })).status, 400);
    assert.equal((await api().post(`/api/comments/${commentId}/report`).set('Authorization', bob.auth).send({ reason: 'nope' })).status, 400);
    const res = await api().post(`/api/comments/${commentId}/report`).set('Authorization', bob.auth).send({ reason: 'spoiler', text: 'verrät alles' });
    assert.equal(res.status, 201);
    reportId = res.body.id;
    const again = await api().post(`/api/comments/${commentId}/report`).set('Authorization', bob.auth).send({ reason: 'spoiler' });
    assert.equal(again.status, 409);
  });

  test('Admins see the report and delete the comment with it', async () => {
    assert.equal((await api().get('/api/admin/comment-reports').set('Authorization', bob.auth)).status, 403);
    const open = (await api().get('/api/admin/comment-reports').set('Authorization', admin.auth)).body;
    const report = open.find(r => r.id === reportId);
    assert.equal(report.commentText, 'Die Lösung ist oben links');
    assert.equal(report.author.username, 'alice');
    assert.equal(report.reporter.username, 'bob');
    assert.equal(report.puzzle.id, puzzleId);

    assert.equal((await api().post(`/api/admin/comment-reports/${reportId}/handled`).set('Authorization', admin.auth).send({ resolution: 'x' })).status, 400);
    const done = await api().post(`/api/admin/comment-reports/${reportId}/handled`).set('Authorization', admin.auth).send({ resolution: 'delete' });
    assert.equal(done.status, 200);
    const comments = (await api().get(`/api/puzzles/${puzzleId}/comments`)).body;
    assert.equal(comments.some(c => c.id === commentId), false);
    const handled = (await api().get('/api/admin/comment-reports').query({ status: 'handled' }).set('Authorization', admin.auth)).body;
    assert.equal(handled.find(r => r.id === reportId).resolution, 'delete');
    const [entry] = await audit('commentReport.handle');
    assert.equal(entry.details.resolution, 'delete');
    assert.equal(entry.admin.username, 'admin');
  });
});

describe('sanctions', () => {
  test('need a reason; Admins cannot be sanctioned', async () => {
    const url = `/api/admin/users/${alice.id}/sanctions`;
    assert.equal((await api().post(url).set('Authorization', bob.auth).send({ kind: 'mute', days: 3, reason: 'x' })).status, 403);
    assert.equal((await api().post(url).set('Authorization', admin.auth).send({ kind: 'mute', days: 3 })).status, 400);
    assert.equal((await api().post(url).set('Authorization', admin.auth).send({ kind: 'mute', reason: 'x' })).status, 400);
    assert.equal((await api().post(url).set('Authorization', admin.auth).send({ kind: 'ban', reason: 'x' })).status, 400);
    assert.equal((await api().post(`/api/admin/users/${admin.id}/sanctions`).set('Authorization', admin.auth)
      .send({ kind: 'lock', reason: 'x' })).status, 403);
  });

  test('a muted user cannot comment and sees until when and why', async () => {
    const res = await api().post(`/api/admin/users/${alice.id}/sanctions`).set('Authorization', admin.auth)
      .send({ kind: 'mute', days: 3, reason: 'Beleidigungen' });
    assert.equal(res.status, 200);
    assert.ok(res.body.moderation.mutedUntil);

    const blocked = await comment(alice, puzzleId, 'Hallo');
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.code, 'COMMENT_MUTED');
    assert.equal(blocked.body.params.reason, 'Beleidigungen');
    const me = (await api().get('/api/users/me').set('Authorization', alice.auth)).body;
    assert.equal(me.moderation.muteReason, 'Beleidigungen');

    assert.equal((await api().delete(`/api/admin/users/${alice.id}/sanctions/mute`).set('Authorization', admin.auth)).status, 200);
    assert.equal((await comment(alice, puzzleId, 'Hallo wieder')).status, 200);
    const actions = (await audit()).map(a => a.action);
    assert.ok(actions.includes('user.mute') && actions.includes('user.unmute'));
  });

  test('a user blocked from publishing cannot submit puzzles', async () => {
    await api().post(`/api/admin/users/${bob.id}/sanctions`).set('Authorization', admin.auth)
      .send({ kind: 'blockPublish', reason: 'Kopierte Bilder' });
    const res = await api().post('/api/puzzles').set('Authorization', bob.auth).send(nonogram());
    assert.equal(res.status, 403);
    assert.equal(res.body.code, 'PUBLISH_BLOCKED');
    assert.equal(res.body.params.reason, 'Kopierte Bilder');
    await api().delete(`/api/admin/users/${bob.id}/sanctions/blockPublish`).set('Authorization', admin.auth);
    assert.equal((await api().post('/api/puzzles').set('Authorization', bob.auth).send(nonogram({ name: 'Bobs' }))).status, 200);
  });

  test('a locked account cannot log in or use its token', async () => {
    const carl = await register('carl');
    await api().post(`/api/admin/users/${carl.id}/sanctions`).set('Authorization', admin.auth)
      .send({ kind: 'lock', reason: 'Spam-Konto' });
    const me = await api().get('/api/users/me').set('Authorization', carl.auth);
    assert.equal(me.status, 403);
    assert.equal(me.body.code, 'ACCOUNT_LOCKED');
    assert.equal(me.body.params.reason, 'Spam-Konto');
    const login = await api().post('/api/login').send({ email: carl.email, password: 'secret123' });
    assert.equal(login.status, 403);
    assert.equal(login.body.code, 'ACCOUNT_LOCKED');
    // A wrong password does not reveal the lock.
    const wrong = await api().post('/api/login').send({ email: carl.email, password: 'nope12345' });
    assert.equal(wrong.body.code, 'AUTH_INVALID_CREDENTIALS');

    const listed = (await api().get('/api/admin/users').set('Authorization', admin.auth)).body;
    assert.ok(listed.some(u => u.username === 'carl' && u.moderation.locked));
    const detail = (await api().get(`/api/admin/users/${carl.id}`).set('Authorization', admin.auth)).body;
    assert.equal(detail.history[0].action, 'user.lock');

    await api().delete(`/api/admin/users/${carl.id}/sanctions/lock`).set('Authorization', admin.auth);
    assert.equal((await api().post('/api/login').send({ email: carl.email, password: 'secret123' })).status, 200);
  });
});

describe('audit log and review assistant', () => {
  test('reviews and Admin edits of published puzzles are logged', async () => {
    const pending = (await api().post('/api/puzzles').set('Authorization', alice.auth).send(nonogram({ name: 'Copy' }))).body;
    assert.equal(pending.status, 'pending');
    await api().post(`/api/admin/puzzles/${pending.id}/review`).set('Authorization', admin.auth).send({ decision: 'approve' });
    const [approve] = await audit('puzzle.approve');
    assert.equal(approve.targetId, pending.id);
    assert.equal(approve.details.authorId, alice.id);

    await api().put(`/api/puzzles/${pending.id}`).set('Authorization', admin.auth).send({ name: 'Copy (fixed)' });
    const [edit] = await audit('puzzle.edit');
    assert.equal(edit.targetId, pending.id);
    assert.deepEqual(edit.details.fields, ['name']);

    // Paging and filters: "puzzle" matches every puzzle.* action.
    const page = (await api().get('/api/admin/audit').query({ action: 'puzzle', limit: 1 }).set('Authorization', admin.auth)).body;
    assert.equal(page.actions.length, 1);
    assert.equal(page.more, true);
    const next = (await api().get('/api/admin/audit').query({ action: 'puzzle', before: page.actions[0].id }).set('Authorization', admin.auth)).body;
    assert.ok(next.actions.every(a => a.id < page.actions[0].id && a.action.startsWith('puzzle.')));
    assert.equal((await api().get('/api/admin/audit').set('Authorization', alice.auth)).status, 403);
  });

  test('the assistant reports uniqueness, difficulty and the same picture', async () => {
    const res = await api().post('/api/puzzles').set('Authorization', alice.auth).send(nonogram({ name: 'Again' }));
    const report = await api().get(`/api/admin/review/${res.body.id}/assistant`).set('Authorization', admin.auth);
    assert.equal(report.status, 200, JSON.stringify(report.body));
    assert.equal(report.body.solver.unique, true);
    assert.equal(report.body.solver.status, 'unique');
    assert.equal(report.body.solver.difficulty, 1);
    assert.equal(report.body.text, null);
    assert.ok(report.body.duplicates.some(d => d.id === puzzleId && d.kind === 'samePicture'));

    const mirrored = await api().post('/api/puzzles').set('Authorization', alice.auth)
      .send(nonogram({ name: 'Mirror', solution: [[1, 1, 1], [0, 0, 1]] }));
    const second = (await api().get(`/api/admin/review/${mirrored.body.id}/assistant`).set('Authorization', admin.auth)).body;
    assert.ok(second.duplicates.some(d => d.id === puzzleId && d.kind === 'mirroredPicture'));
    assert.equal((await api().get(`/api/admin/review/${res.body.id}/assistant`).set('Authorization', alice.auth)).status, 403);
  });
});

describe('logical text checks', () => {
  test('find mechanical problems and the state of the translation', async () => {
    const { logicalTextReport, textIssues } = await import('../../shared/puzzles/reviewReport.js');
    const kinds = (field, text) => textIssues(field, text).map(i => i.kind);
    assert.deepEqual(kinds('clue', 'Die Katze wohnt links.'), []);
    assert.ok(kinds('clue', 'die Katze  wohnt links').includes('lowercaseStart'));
    assert.ok(kinds('clue', 'die Katze  wohnt links').includes('doubleSpace'));
    assert.ok(kinds('clue', 'die Katze  wohnt links').includes('noFinalPunctuation'));
    assert.ok(kinds('clue', 'Der der Hund bellt.').includes('doubledWord'));
    assert.ok(kinds('clue', 'Er wohnt (links.').includes('unbalanced'));
    assert.ok(kinds('clue', 'Er wohnt links ,sagt sie.').includes('spaceBeforePunctuation'));
    assert.deepEqual(kinds('clue', 'Z.B. wohnt er bei Nr. 3,5.'), []);

    const data = {
      description: 'Drei Freunde.', question: 'Wer wohnt wo?',
      clues: ['Anna wohnt links.', 'Anna wohnt links.'],
      attributes: [{ name: 'Name', values: ['Anna', 'Ben', 'Ben'] }],
      translations: { en: { name: 'Friends', description: 'Three friends.', clues: ['Anna lives left.', 'Anna wohnt links.'] } }
    };
    const report = logicalTextReport(data, 'Freunde');
    assert.ok(report.issues.some(i => i.kind === 'repeatedClue' && i.index === 1));
    assert.ok(report.issues.some(i => i.kind === 'repeatedValue'));
    assert.equal(report.translations.en.state, 'incomplete');
    assert.deepEqual(report.translations.en.missing, ['question', 'attributes']);
    assert.equal(report.translations.en.untranslated, 1);
    assert.equal(logicalTextReport({ ...data, translations: null }, 'Freunde').translations.en.state, 'missing');
  });
});
