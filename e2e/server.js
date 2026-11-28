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
  // With its English texts, as the seed and migration 20261121-04 add them.
  const logical = { ...seedLogicals[0], translations: { en: seedTranslations[seedLogicals[0].name] } };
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
}

fixtures().then(() => {
  const app = createApp();
  app.use(express.static(DIST));
  app.get('*', (req, res) => res.sendFile(path.join(DIST, 'index.html')));
  app.listen(PORT, () => console.log(`e2e server on http://localhost:${PORT}`));
}).catch(err => {
  console.error(err);
  process.exit(1);
});
