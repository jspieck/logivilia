// Server-rendered pages for search engines (backend/seo, audit B9): real
// content in the app shell for public pages, canonical + hreflang, JSON-LD,
// sitemap and robots.txt; never a solution, never an unpublished puzzle.

process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const request = require('supertest');

const { sequelize, Puzzle, PuzzleRating, User } = require('../models');
const { resetDatabase } = require('../migrator');
const puzzles = require('../puzzles');
const { toPuzzleRow } = require('../utils/legacyPuzzles');
const seoRouter = require('../seo');
const seoData = require('../seo/data');
const seedLogicals = require('../seed/logicals.json');
const seedTranslations = require('../seed/logicalTranslations.en.json');

const SHELL = `<!DOCTYPE html>
<html lang="de">
  <head>
    <meta charset="utf-8">
    <title>Logivilia</title>
    <script type="module" crossorigin src="/assets/index-test.js"></script>
  </head>
  <body>
    <div id="app"></div>
  </body>
</html>
`;

const shellDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-test-'));
const shellPath = path.join(shellDir, 'index.html');
fs.writeFileSync(shellPath, SHELL);

const app = express();
app.set('trust proxy', 1);
app.use(seoRouter({ shellPaths: [shellPath] }));
const get = url => request(app).get(url).set('Host', 'example.test');

const ids = {};

/** The JSON-LD blocks of a page, parsed. */
const jsonLd = html => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
/** What is inside <div id="app"> (the server-rendered content). */
const appContent = html => (html.match(/<div id="app">([\s\S]*?)<\/div>\s*<\/body>/) || [])[1] || '';

before(async () => {
  await puzzles.ready;
  await resetDatabase();
  const creator = await User.create({ username: 'MiraK', email: 'mira@example.com', password: 'secret123', role: 'Mitglied', bio: 'Ich mag Katzen & <Rätsel>.' });
  const player = await User.create({ username: 'tom', email: 'tom@example.com', password: 'secret123', role: 'Mitglied' });
  const nonogram = await Puzzle.create({
    type: 'nonogram', name: 'Kreuz <script>alert(1)</script>', difficulty: 2, author: 'MiraK', UserId: creator.id, legacyId: 77,
    data: { width: 3, height: 3, numColor: 1, colors: ['#000000', '#ffffff'], solution: [[0, 1, 0], [1, 1, 1], [0, 1, 0]] }
  });
  ids.nonogram = nonogram.id;
  ids.linelog = (await Puzzle.create({
    type: 'linelog', name: 'Strich', difficulty: 1,
    data: { width: 3, height: 1, numColor: 1, colors: ['#e53935', '#ffffff'], information: [[3, 0, 3]], solution: [[1, 1, 1]] }
  })).id;
  const logical = { ...seedLogicals[0], translations: { en: seedTranslations[seedLogicals[0].name] } };
  ids.logical = (await Puzzle.create({ ...toPuzzleRow('logical', logical, null), UserId: null })).id;
  ids.pending = (await Puzzle.create({
    type: 'nonogram', name: 'Geheimes Entwurfsbild', difficulty: 1, UserId: player.id, status: 'pending',
    data: { width: 2, height: 1, numColor: 1, colors: ['#000000', '#ffffff'], solution: [[1, 1]] }
  })).id;
  await PuzzleRating.create({ UserId: player.id, PuzzleId: nonogram.id, rating: 5 });
  ids.creator = creator.id;
  ids.player = player.id;
  seoData.clearCache();
});

after(async () => {
  await sequelize.close();
  fs.rmSync(shellDir, { recursive: true, force: true });
});

test('start page: content, canonical, hreflang and JSON-LD in the shell', async () => {
  const res = await get('/').expect(200).expect('Content-Type', /html/);
  const html = res.text;
  assert.match(html, /<html lang="de">/);
  assert.match(html, /<title>Logivilia – Nonogramme, Linelogs und Logikrätsel online<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]+">/);
  assert.match(html, /<link rel="canonical" href="http:\/\/example\.test\/">/);
  assert.match(html, /hreflang="de" href="http:\/\/example\.test\/"/);
  assert.match(html, /hreflang="en" href="http:\/\/example\.test\/\?lang=en"/);
  assert.match(html, /hreflang="x-default" href="http:\/\/example\.test\/"/);
  assert.ok(html.includes('/assets/index-test.js'), 'the app bundle stays');
  const content = appContent(html);
  assert.match(content, /<h1>/);
  assert.ok(content.includes('href="/nonogram-overview"'));
  assert.deepEqual(jsonLd(html).map(d => d['@type']), ['WebSite', 'Organization']);
});

test('?lang=en gives the English page with its own canonical', async () => {
  const html = (await get('/nonogram-overview?lang=en').expect(200)).text;
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<title>Play nonograms online/);
  assert.match(html, /<link rel="canonical" href="http:\/\/example\.test\/nonogram-overview\?lang=en">/);
  assert.ok(appContent(html).includes(`href="/puzzle/${ids.nonogram}?lang=en"`), 'links keep the language');
});

test('type page: rules and the best puzzles, as a collection', async () => {
  const html = (await get('/nonogram-overview').expect(200)).text;
  const content = appContent(html);
  assert.match(content, /<h1>Nonogramme online spielen<\/h1>/);
  assert.match(content, /So geht’s/);
  assert.ok(content.includes(`href="/puzzle/${ids.nonogram}"`));
  assert.ok(!content.includes('Geheimes Entwurfsbild'), 'pending puzzles are not listed');
  const [collection, crumbs] = jsonLd(html);
  assert.equal(collection['@type'], 'CollectionPage');
  assert.equal(collection.mainEntity.itemListElement[0].url, `http://example.test/puzzle/${ids.nonogram}`);
  assert.equal(crumbs['@type'], 'BreadcrumbList');
});

test('nonogram page: clues as text, escaped name, rating, never the solution', async () => {
  const html = (await get(`/puzzle/${ids.nonogram}`).expect(200)).text;
  const content = appContent(html);
  assert.ok(!html.includes('<script>alert(1)</script>'), 'names are escaped');
  assert.ok(content.includes('Kreuz &lt;script&gt;alert(1)&lt;/script&gt;'));
  // Row clues of the plus sign: 1 / 3 / 1.
  assert.match(content, /<h3>Zeilen[^<]*<\/h3>\s*<ol><li>1<\/li><li>3<\/li><li>1<\/li><\/ol>/);
  assert.ok(content.includes(`href="/user/${ids.creator}"`), 'links the creator');
  assert.ok(!/solution/i.test(html));
  const game = jsonLd(html).find(d => d['@type'] === 'Game');
  assert.equal(game.name, 'Kreuz <script>alert(1)</script>');
  assert.equal(game.author.name, 'MiraK');
  assert.deepEqual(game.aggregateRating && game.aggregateRating.ratingCount, 1);
  const raw = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g).join('');
  assert.ok(!raw.includes('<script>alert'), 'JSON-LD cannot close its script tag');
});

test('linelog page shows the numbers grid', async () => {
  const content = appContent((await get(`/puzzle/${ids.linelog}`).expect(200)).text);
  assert.match(content, /<tr><td>3<\/td><td>·<\/td><td>3<\/td><\/tr>/);
});

test('logic puzzle page: story, categories and clues, translated with ?lang=en', async () => {
  const seed = seedLogicals[0];
  const tr = seedTranslations[seed.name];
  const de = appContent((await get(`/puzzle/${ids.logical}`).expect(200)).text);
  const clues = typeof seed.clues === 'string' ? JSON.parse(seed.clues) : seed.clues;
  assert.ok(de.includes('Hinweise'));
  assert.ok(de.includes(clues[0].replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;')));
  const enHtml = (await get(`/puzzle/${ids.logical}?lang=en`).expect(200)).text;
  if (tr && Array.isArray(tr.clues) && tr.clues[0]) {
    assert.ok(appContent(enHtml).includes('Clues'));
  }
  // (The rules text says "solution table"; the data must not be there.)
  assert.ok(!enHtml.includes('"solution"'));
  assert.ok(appContent(enHtml).includes('Clues') || !tr, 'English headings');
});

test('unpublished and unknown puzzles: the plain shell, noindex, nothing leaked', async () => {
  const pending = await get(`/puzzle/${ids.pending}`).expect(200);
  assert.equal(pending.headers['x-robots-tag'], 'noindex');
  assert.ok(!pending.text.includes('Geheimes Entwurfsbild'));
  assert.equal(pending.text, SHELL);
  const missing = await get('/puzzle/999999').expect(404);
  assert.equal(missing.headers['x-robots-tag'], 'noindex');
});

test('creator profile is a page; a player without puzzles is not indexed', async () => {
  const html = (await get(`/user/${ids.creator}`).expect(200)).text;
  const content = appContent(html);
  assert.match(content, /<h1>MiraK<\/h1>/);
  assert.ok(content.includes('Ich mag Katzen &amp; &lt;Rätsel&gt;.'));
  assert.equal(jsonLd(html)[0]['@type'], 'ProfilePage');
  assert.ok(!html.includes('mira@example.com'));
  const player = await get(`/user/${ids.player}`).expect(200);
  assert.equal(player.headers['x-robots-tag'], 'noindex');
  assert.ok(!player.text.includes('Geheimes Entwurfsbild'));
});

test('old per-type links redirect permanently', async () => {
  await get('/nonogramSolve/77').expect(301).expect('Location', `/puzzle/${ids.nonogram}`);
  await get('/linelogSolve/5?lang=en').expect(301).expect('Location', '/linelog-overview?lang=en');
});

test('app screens and unknown paths get the shell with noindex; /api is not the app', async () => {
  for (const url of ['/login', '/nonogram-create', '/something/else', '/app-shell']) {
    const res = await get(url).expect(200);
    assert.equal(res.headers['x-robots-tag'], 'noindex', url);
    assert.equal(res.text, SHELL, url);
  }
  await get('/api/nothing-here').expect(404);
});

test('sitemap lists public pages in both languages, robots.txt points to it', async () => {
  const xml = (await get('/sitemap.xml').expect(200).expect('Content-Type', /xml/)).text;
  assert.ok(xml.includes(`<loc>http://example.test/puzzle/${ids.nonogram}</loc>`));
  assert.ok(xml.includes(`<loc>http://example.test/puzzle/${ids.nonogram}?lang=en</loc>`));
  assert.ok(xml.includes(`<loc>http://example.test/user/${ids.creator}</loc>`));
  assert.ok(!xml.includes(`/puzzle/${ids.pending}<`));
  assert.ok(!xml.includes(`/user/${ids.player}<`));
  assert.ok(xml.includes('hreflang="x-default"'));
  assert.ok(xml.includes('<loc>http://example.test/nonogram-overview</loc>'));

  const robots = (await get('/robots.txt').expect(200).expect('Content-Type', /text\/plain/)).text;
  assert.match(robots, /Disallow: \/api\//);
  assert.match(robots, /Sitemap: http:\/\/example\.test\/sitemap\.xml/);
});

test('SITE_URL sets the domain of canonical URLs', async () => {
  process.env.SITE_URL = 'https://logivilia.example/';
  try {
    const html = (await get('/').expect(200)).text;
    assert.match(html, /<link rel="canonical" href="https:\/\/logivilia\.example\/">/);
  } finally {
    delete process.env.SITE_URL;
  }
});
