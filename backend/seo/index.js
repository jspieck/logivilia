// Server-rendered HTML for the public pages, plus /sitemap.xml and
// /robots.txt (audit B9). Mounted by createApp in production, after the
// static files and before nothing else: every page request that is not a file
// in frontend/dist ends up here.
//
// Why the app shell is not in frontend/dist: on Plesk the web server answers
// requests for files in the document root (frontend/dist) itself, without
// asking Node. With dist/index.html there, "/" never reached Express. The
// build therefore moves it to frontend/dist-shell/index.html (vite.config.js).
//
//   /                     start page
//   /<type>-overview      one page per puzzle type: rules, best and newest
//   /puzzle/:id           published puzzles: clues as text, never the solution
//   /user/:id             creators (at least one published puzzle)
//   /lernen..., /leaderboard, /raetselhefte, /impressum, /datenschutz: title and description
//   /<type>Solve/:id      old links: 301 to /puzzle/:newId
//   /app-shell            the plain shell, for the service worker
//   everything else       the plain shell with noindex (the app routes it)
//
// Language: ?lang=en gives the English page (the app follows it too);
// without it the page is German. Set SITE_URL (e.g. https://logivilia.de)
// so canonical URLs and the sitemap name the main domain; without it they
// use the host of the request.

const fs = require('fs');
const path = require('path');
const express = require('express');
const puzzles = require('../puzzles');
const { renderDocument, esc } = require('./html');
const { pageFor, TYPE_PATH } = require('./pages');
const data = require('./data');
const { LOCALES, DEFAULT_LOCALE } = require('./texts');

const FRONTEND = path.join(__dirname, '..', '..', 'frontend');
const SHELL_PATHS = [
  path.join(FRONTEND, 'dist-shell', 'index.html'),
  // Builds from before the move (until the next "npm run build").
  path.join(FRONTEND, 'dist', 'index.html')
];

// Paths that are app screens, not content: never indexed.
const DISALLOW = ['/api/', '/login', '/register', '/forgot', '/reset/', '/verify/', '/admin/', '/my-puzzles',
  '/nonogram-create', '/linelog-create', '/logical-create', '/blocklog-create', '/nonogram3d-create', '/app-shell', '/user/*/'];

/** Reads the shell from the first path that exists; re-read when the file changes. */
function shellLoader (paths) {
  let loaded = null;
  return () => {
    for (const file of paths) {
      let stat;
      try {
        stat = fs.statSync(file);
      } catch {
        continue;
      }
      if (!loaded || loaded.file !== file || loaded.mtimeMs !== stat.mtimeMs) {
        loaded = { file, mtimeMs: stat.mtimeMs, html: fs.readFileSync(file, 'utf8') };
      }
      return loaded.html;
    }
    return null;
  };
}

function originOf (req) {
  const configured = (process.env.SITE_URL || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\/[^/\s]+$/i.test(configured)) return configured;
  return `${req.protocol}://${req.get('host')}`;
}

const xmlDate = d => new Date(d).toISOString().slice(0, 10);

async function sitemap (origin) {
  const { puzzles: rows, creators } = await data.sitemapData();
  const url = (p, l) => origin + p + (l === DEFAULT_LOCALE ? '' : `?lang=${l}`);
  const entry = (p, lastmod) => LOCALES.map(lang => [
    '<url>',
    `<loc>${esc(url(p, lang))}</loc>`,
    lastmod ? `<lastmod>${xmlDate(lastmod)}</lastmod>` : '',
    ...LOCALES.map(l => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(url(p, l))}"/>`),
    `<xhtml:link rel="alternate" hreflang="x-default" href="${esc(url(p, DEFAULT_LOCALE))}"/>`,
    '</url>'
  ].filter(Boolean).join('')).join('\n');
  const newest = rows.reduce((max, r) => Math.max(max, new Date(r.updatedAt).getTime() || 0), 0);
  const parts = [
    entry('/', newest || null),
    ...puzzles.PUZZLE_TYPES.map(type => {
      const ofType = rows.filter(r => r.type === type);
      const last = ofType.reduce((max, r) => Math.max(max, new Date(r.updatedAt).getTime() || 0), 0);
      return entry(TYPE_PATH[type], last || null);
    }),
    entry('/lernen'),
    ...puzzles.PUZZLE_TYPES.map(type => entry(`/lernen/${type}`)),
    entry('/leaderboard'),
    entry('/raetselhefte'),
    ...rows.map(r => entry(`/puzzle/${r.id}`, r.updatedAt)),
    ...creators.map(c => entry(`/user/${c.id}`, c.updatedAt))
  ];
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    parts.join('\n') + '\n</urlset>\n';
}

function robots (origin) {
  return ['User-agent: *', 'Allow: /', ...DISALLOW.map(p => `Disallow: ${p}`), '', `Sitemap: ${origin}/sitemap.xml`, ''].join('\n');
}

/**
 * @param {{ shellPaths?: string[] }} [options] where to find the built shell
 *   (tests and the e2e server pass their own)
 */
module.exports = function seoRouter (options = {}) {
  const router = express.Router();
  const loadShell = shellLoader(options.shellPaths || SHELL_PATHS);

  const sendShell = (res, status, html) => {
    res.status(status).set('Cache-Control', 'no-cache').type('html').send(html);
  };

  router.get('/robots.txt', (req, res) => {
    res.type('text/plain').set('Cache-Control', 'public, max-age=3600').send(robots(originOf(req)));
  });

  router.get('/sitemap.xml', async (req, res, next) => {
    try {
      await puzzles.ready;
      res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(await sitemap(originOf(req)));
    } catch (err) {
      next(err);
    }
  });

  router.get('*', async (req, res, next) => {
    // Unknown API paths are a 404, not the app.
    if (req.path.startsWith('/api/')) return next();
    const shell = loadShell();
    if (!shell) {
      console.error('seo: no built app shell found (run "npm run build")');
      return res.status(503).type('text/plain').send('Logivilia is being updated. Please try again in a minute.');
    }
    if (req.path === '/app-shell') {
      res.set('X-Robots-Tag', 'noindex');
      return sendShell(res, 200, shell);
    }
    let result;
    try {
      await puzzles.ready;
      result = await pageFor(req, originOf(req));
    } catch (err) {
      // The app still works without the server-rendered content.
      console.error(`seo: rendering ${req.originalUrl} failed:`, err);
      return sendShell(res, 200, shell);
    }
    if (result && result.redirect) return res.redirect(301, result.redirect);
    if (result && result.page) return sendShell(res, result.status, renderDocument(shell, result.page));
    // App screens, unpublished puzzles, unknown paths: the app decides what
    // to show; search engines should not index them.
    res.set('X-Robots-Tag', 'noindex');
    sendShell(res, result ? result.status : 200, shell);
  });

  return router;
};

module.exports.robots = robots;
