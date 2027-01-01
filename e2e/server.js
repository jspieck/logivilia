// Server for the browser smoke tests (npm run test:e2e): the real API on a
// fresh in-memory SQLite database, plus the built frontend (frontend/dist,
// so run `npm run build` first). Never touches a real database.
//
// Fixtures, in this order (so their IDs are 1, 2, 3, 4):
//   1 tiny nonogram, 2 tiny linelog, 3 the first seed logical,
//   4 a second, larger nonogram (the "next puzzle" after 1)
// and one user, e2e@example.com / e2e-pass1 (unverified).
// With --with-seed (for trying the UI by hand) the seed nonograms follow
// from ID 5 on, then the seed linelogs.

process.env.NODE_ENV = 'test';
process.env.TEST_DB_DIALECT = '';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'e2e-only-secret-that-is-at-least-32-characters';

const path = require('path');
const express = require('express');
const createApp = require('../backend/createApp');
const { Puzzle, User } = require('../backend/models');
const { resetDatabase } = require('../backend/migrator');
const { toPuzzleRow } = require('../backend/utils/legacyPuzzles');
const { formalize } = require('../backend/seed/logicalRules');
const seedLogicals = require('../backend/seed/logicals.json');
const seedTranslations = require('../backend/seed/logicalTranslations.en.json');

const PORT = Number(process.env.E2E_PORT || 4173);
const DIST = path.join(__dirname, '..', 'frontend', 'dist');

async function fixtures () {
  await resetDatabase();
  // Colour 1 = colors[0]; the last colour is the background.
  await Puzzle.create({
    type: 'nonogram', name: 'E2E Nonogramm', difficulty: 1,
    data: { width: 2, height: 2, numColor: 1, colors: ['#000000', '#ffffff'], solution: [[1, 0], [1, 1]] }
  });
  await Puzzle.create({
    type: 'linelog', name: 'E2E Linelog', difficulty: 1,
    data: { width: 3, height: 1, numColor: 1, colors: ['#e53935', '#ffffff'], information: [[3, 0, 3]], solution: [[1, 1, 1]] }
  });
  // With its formal rules and English texts, as the seed and migrations
  // 20261116-01 and 20261121-04 add them (the rules drive "Tipp").
  const first = (formalize(seedLogicals[0].name, seedLogicals[0]) || { data: seedLogicals[0] }).data;
  const logical = { ...first, translations: { en: seedTranslations[seedLogicals[0].name] } };
  await Puzzle.create({ ...toPuzzleRow('logical', logical, null), UserId: null });
  await Puzzle.create({
    type: 'nonogram', name: 'E2E Nonogramm Gross', difficulty: 3,
    data: { width: 12, height: 12, numColor: 1, colors: ['#000000', '#ffffff'], solution: Array.from({ length: 12 }, () => Array(12).fill(1)) }
  });
  await User.create({ username: 'e2euser', email: 'e2e@example.com', password: 'e2e-pass1', role: 'Mitglied' });
  if (process.argv.includes('--with-seed')) {
    for (const row of require('../backend/seed/nonograms.json')) {
      await Puzzle.create({ ...toPuzzleRow('nonogram', row, null), UserId: null });
    }
    for (const row of require('../backend/seed/linelogs.json')) {
      await Puzzle.create({ ...toPuzzleRow('linelog', row, null), UserId: null });
    }
    await creatorDemo();
    // The big motif puzzles (backend/seed/motifs/, npm run generate:puzzles)
    // last, so the IDs above stay as they were.
    const motifPuzzles = require('../backend/seed/motifPuzzles.json');
    for (const type of ['nonogram', 'linelog']) {
      for (const row of motifPuzzles[type]) {
        await Puzzle.create({ ...toPuzzleRow(type, row, null), UserId: null });
      }
    }
    for (const row of require('../backend/seed/blocklogs.json')) {
      await Puzzle.create({ ...toPuzzleRow('blocklog', row, null), UserId: null });
    }
    // The demo mosaics (100x100, own background per tile), made by Claude:
    // they wait in the Admin review queue, as in the seed.
    for (const row of require('../backend/seed/mosaics.json')) {
      await Puzzle.create({ ...toPuzzleRow('nonogram', row, null), status: 'pending', aiGenerated: true, UserId: null });
    }
    // The linelog mosaics, the same way.
    for (const row of [...require('../backend/seed/linelogMosaics.json'), ...require('../backend/seed/linelogMosaics2.json')]) {
      await Puzzle.create({ ...toPuzzleRow('linelog', row, null), status: 'pending', aiGenerated: true, UserId: null });
    }
    // The linelog drafts, the same way.
    for (const row of [...require('../backend/seed/linelogDrafts.json'), ...require('../backend/seed/linelogDrafts2.json')]) {
      await Puzzle.create({ ...toPuzzleRow('linelog', row, null), status: 'pending', aiGenerated: true, UserId: null });
    }
    // The blocklog drafts, the same way.
    for (const row of [...require('../backend/seed/blocklogDrafts.json'), ...require('../backend/seed/blocklogDrafts2.json')]) {
      await Puzzle.create({ ...toPuzzleRow('blocklog', row, null), status: 'pending', aiGenerated: true, UserId: null });
    }
    // The 3D nonograms, the same way.
    for (const row of require('../backend/seed/nonogram3dDrafts.json')) {
      await Puzzle.create({ ...toPuzzleRow('nonogram3d', row, null), status: 'pending', aiGenerated: true, UserId: null });
    }
    // The mosaics put together from old numbered nonograms, also in the queue.
    for (const row of require('../backend/seed/joinedMosaics.json')) {
      await Puzzle.create({ ...toPuzzleRow('nonogram', row, null), status: 'pending', UserId: null });
    }
    // The open-ended difficulty score, as the server sets it on save.
    await require('../backend/migrations/20261220-02-difficulty-score').backfillScores(Puzzle.sequelize.getQueryInterface());
  }
}

// --with-seed only: e2euser becomes the author of a few seed puzzles (three
// published, one in review, one sent back) that other players solved, saved,
// rated and commented, so "Meine Rätsel" and the puzzle statistics have data.
async function creatorDemo () {
  const { PuzzleSolve, PuzzleProgress, PuzzleRating, Comment } = require('../backend/models');
  const author = await User.findOne({ where: { username: 'e2euser' } });
  const players = [];
  for (const name of ['MiraK', 'logictom', 'Annika', 'bjoern_r', 'pixelliese', 'Henrik', 'susa_b', 'speedpix']) {
    players.push(await User.create({ username: name, email: `${name.toLowerCase()}@example.com`, password: 'demo-pass1', role: 'Mitglied' }));
  }
  const nonograms = await Puzzle.findAll({ where: { type: 'nonogram' }, order: [['id', 'ASC']], offset: 2, limit: 5 });
  const statuses = ['published', 'published', 'published', 'pending', 'rejected'];
  for (const [i, p] of nonograms.entries()) {
    await p.update({
      UserId: author.id,
      status: statuses[i],
      reviewNote: statuses[i] === 'rejected' ? 'Zeile 4 hat zwei mögliche Lösungen – bitte ein gefülltes Feld ergänzen.' : null
    });
  }
  const now = Date.now();
  const ago = days => new Date(now - days * 86400e3);
  const published = nonograms.slice(0, 3);
  for (const [i, puzzle] of published.entries()) {
    const solvers = players.slice(0, 7 - i * 2);
    for (const [j, player] of solvers.entries()) {
      const when = ago(j * 9 + i * 3);
      await PuzzleSolve.create({ UserId: player.id, PuzzleId: puzzle.id, bestSeconds: 70 + j * 45 + i * 30, createdAt: when, updatedAt: when });
      await PuzzleRating.create({ UserId: player.id, PuzzleId: puzzle.id, rating: 5 - ((j + i) % 3) });
    }
    // Open games of the players who have not solved it yet.
    for (const [j, player] of players.slice(solvers.length).entries()) {
      const cells = puzzle.width * puzzle.height;
      const decided = Math.round(cells * (0.6 + 0.05 * j));
      await PuzzleProgress.create({
        UserId: player.id,
        PuzzleId: puzzle.id,
        state: { w: puzzle.width, h: puzzle.height, cells: Array.from({ length: cells }, (_, k) => (k < decided ? 0 : -1)) }
      });
    }
  }
  const first = published[0].id;
  const praise = await Comment.create({ UserId: players[0].id, PuzzleId: first, replyId: -1, text: 'Schönes Motiv, das Ende war eine tolle Überraschung!', date: ago(0.1) });
  await Comment.create({ UserId: players[4].id, PuzzleId: first, replyId: -1, text: 'Spalte 9 war für mich der Knackpunkt.', date: ago(1) });
  await Comment.create({ UserId: players[5].id, PuzzleId: first, replyId: -1, text: 'Mein Lieblingsnonogramm diesen Monat.', date: ago(3) });
  await Comment.create({ UserId: author.id, PuzzleId: first, replyId: praise.id, text: 'Danke dir!', date: ago(0.05) });
  await Comment.create({ UserId: players[1].id, PuzzleId: published[1].id, replyId: -1, text: 'Oben links ziemlich knifflig.', date: ago(4) });
  await achievementsDemo(author, players, ago);
  await profileDemo(author, players, ago);
}

// --with-seed only: e2euser also plays – one solve a day for two weeks (all
// three types on some days, a fast 10×10 nonogram), a few ratings, upvotes on
// a comment – so Erfolge, XP and the feed have data. Tiers come from the
// backfill, as for existing users after migration 20261128-02.
async function achievementsDemo (author, players, ago) {
  const { Op } = require('sequelize');
  const { PuzzleSolve, PuzzleRating, Comment, CommentUpvote } = require('../backend/models');
  const others = { status: 'published', [Op.or]: [{ UserId: null }, { UserId: { [Op.ne]: author.id } }] };
  const pick = async (type, extra = {}) => Puzzle.findAll({ where: { ...others, type, ...extra }, order: [['id', 'ASC']] });
  const nonograms = await pick('nonogram');
  const linelogs = await pick('linelog');
  const logicals = await pick('logical');
  const small = nonograms.find(p => p.width === 10 && p.height === 10);
  const plan = [];
  for (let day = 13; day >= 0; day--) plan.push([nonograms[day % nonograms.length], day, 120 + day * 7]);
  for (const day of [2, 6, 9]) {
    if (linelogs[day % linelogs.length]) plan.push([linelogs[day % linelogs.length], day, 200]);
    if (logicals.length) plan.push([logicals[0], day, 900]);
  }
  if (small) plan.push([small, 1, 95]);
  const seen = new Set();
  for (const [puzzle, day, seconds] of plan) {
    if (!puzzle || seen.has(puzzle.id)) continue;
    seen.add(puzzle.id);
    const when = ago(day + 0.2);
    await PuzzleSolve.create({ UserId: author.id, PuzzleId: puzzle.id, bestSeconds: seconds, createdAt: when, updatedAt: when });
  }
  for (const puzzle of nonograms.slice(0, 8)) {
    await PuzzleRating.create({ UserId: author.id, PuzzleId: puzzle.id, rating: 4 });
  }
  const reply = await Comment.findOne({ where: { UserId: author.id } });
  if (reply) {
    for (const player of players.slice(0, 3)) await CommentUpvote.create({ UserId: player.id, CommentId: reply.id });
  }
  await require('../backend/utils/achievements').backfill();
}

// --with-seed only: the public profile (Phase 5) – e2euser has a bio, a
// Vitrine and five followers; MiraK solved some of the puzzles e2euser
// solved (for "Du vs."), follows e2euser and reported bjoern_r, so the Admin
// account e2eadmin (password e2e-pass1) has a report to handle.
async function profileDemo (author, players, ago) {
  const { PuzzleSolve, UserAchievement, UserFollow, UserReport } = require('../backend/models');
  const reached = [...new Set((await UserAchievement.findAll({ where: { UserId: author.id }, raw: true })).map(r => r.key))];
  await author.update({
    bio: 'Jeden Morgen ein Nonogramm zum Kaffee. Logikrätsel am Sonntag.',
    city: 'Hamburg',
    favoriteType: 'nonogram',
    pinnedAchievements: reached.slice(0, 3)
  });
  for (const [i, player] of players.slice(0, 5).entries()) {
    await UserFollow.create({ FollowerId: player.id, FollowedId: author.id, createdAt: ago(i + 1), updatedAt: ago(i + 1) });
  }
  const mira = players[0];
  const authorSolves = await PuzzleSolve.findAll({ where: { UserId: author.id }, order: [['id', 'ASC']], limit: 6 });
  for (const [i, s] of authorSolves.entries()) {
    const when = ago(i + 0.5);
    await PuzzleSolve.findOrCreate({
      where: { UserId: mira.id, PuzzleId: s.PuzzleId },
      defaults: { bestSeconds: s.bestSeconds + (i % 2 ? 25 : -15), createdAt: when, updatedAt: when }
    });
  }
  await User.create({ username: 'e2eadmin', email: 'admin@example.com', password: 'e2e-pass1', role: 'Admin', emailVerified: true });
  await UserReport.create({ UserId: players[3].id, ReporterId: mira.id, reason: 'bio', text: 'Nur Werbung für eine andere Seite.' });
}

// Tutorial puzzles get IDs after every fixture, so fixture IDs stay fixed.
const syncTutorials = () => require('../backend/utils/tutorials').syncTutorials({ strict: true })
  .then(() => require('../backend/utils/story').syncStory({ strict: true }));

fixtures().then(syncTutorials).then(() => {
  const app = createApp();
  app.use(express.static(DIST, { index: false }));
  // Pages as in production: the app shell with server-rendered content.
  app.use(require('../backend/seo')());
  app.listen(PORT, () => console.log(`e2e server on http://localhost:${PORT}`));
}).catch(err => {
  console.error(err);
  process.exit(1);
});
