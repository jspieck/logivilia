// What each public page says to search engines and link previews: title,
// description, canonical URL, hreflang alternates, schema.org data and a
// readable body. Every builder returns { status, page } for html.js's
// renderDocument, or { redirect } for old links.
//
// Languages: German is the default and has the plain URL; English is the
// same URL with ?lang=en (the app reads it too, src/i18n/index.js).
// Puzzles: only what players see (computeClues), never the solution.

const { texts, LOCALES, DEFAULT_LOCALE } = require('./texts');
const { esc, truncate, paragraphs } = require('./html');
const data = require('./data');
const { PUZZLE_TYPES, isPuzzleType } = require('../puzzles');
const { publicPuzzle } = require('../utils/puzzleView');
const { STATUS } = require('../utils/puzzleStatus');

const TYPE_PATH = { nonogram: '/nonogram-overview', linelog: '/linelog-overview', logical: '/logical-overview', blocklog: '/blocklog-overview', nonogram3d: '/nonogram3d-overview' };

/** Locale of the request: ?lang=de|en, else German. */
function localeOf (req) {
  const lang = String(req.query.lang || '');
  return LOCALES.includes(lang) ? lang : DEFAULT_LOCALE;
}

/** Helpers bound to one request: absolute URLs, links in the page's language. */
function context (req, origin) {
  const lang = localeOf(req);
  const withLang = (path, l) => (l === DEFAULT_LOCALE ? path : `${path}${path.includes('?') ? '&' : '?'}lang=${l}`);
  return {
    lang,
    t: texts[lang],
    origin,
    abs: (path, l = lang) => origin + withLang(path, l),
    link: path => withLang(path, lang),
    alternates: path => [
      ...LOCALES.map(l => ({ hreflang: l, href: origin + withLang(path, l) })),
      { hreflang: 'x-default', href: origin + path }
    ]
  };
}

const ORGANIZATION = origin => ({
  '@type': 'Organization',
  name: 'Logivilia',
  url: origin + '/',
  logo: origin + '/icons/icon-512.png'
});

function breadcrumbs (ctx, items) {
  const html = '<nav aria-label="breadcrumb"><ol>' + items.map((item, i) => (i < items.length - 1
    ? `<li><a href="${esc(ctx.link(item.path))}">${esc(item.name)}</a></li>`
    : `<li aria-current="page">${esc(item.name)}</li>`)).join('') + '</ol></nav>';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: ctx.abs(item.path) }))
  };
  return { html, jsonLd };
}

const numberOr = (value, fallback = null) => (Number.isFinite(Number(value)) && value !== null ? Number(value) : fallback);

/** A list row's name in `lang` (names column), else its own. */
function listName (row, lang) {
  let names = row.names;
  if (typeof names === 'string') {
    try { names = JSON.parse(names); } catch { names = null; }
  }
  const n = names && names[lang];
  return typeof n === 'string' && n.trim() ? n : row.name || `#${row.id}`;
}

/** "Nonogramm · Schwierigkeit 3 von 5 · 15×15 Felder · ..." for a puzzle row. */
function facts (ctx, row, { type = true, author = true, stats = true } = {}) {
  const { t } = ctx;
  const parts = [];
  if (type) parts.push(t.typeName(row.type));
  if (author && row.author) parts.push(t.by(row.author));
  if (row.difficulty) parts.push(t.difficulty(row.difficulty));
  if (row.width && row.height) parts.push(t.size(row.width, row.height));
  if (row.type === 'nonogram' && row.numColor) parts.push(t.colors(row.numColor));
  if (stats && row.ratingCount) parts.push(t.rating(row.ratingAvg, row.ratingCount));
  if (stats && row.solves) parts.push(t.solves(row.solves));
  return parts;
}

function puzzleList (ctx, rows, options) {
  if (!rows.length) return '';
  return '<ul>' + rows.map(row =>
    `<li><a href="${esc(ctx.link(`/puzzle/${row.id}`))}">${esc(listName(row, ctx.lang))}</a> – ${esc(facts(ctx, row, options).join(' · '))}</li>`
  ).join('\n') + '</ul>';
}

function itemList (ctx, rows) {
  return {
    '@type': 'ItemList',
    itemListElement: rows.map((row, i) => ({ '@type': 'ListItem', position: i + 1, url: ctx.abs(`/puzzle/${row.id}`), name: listName(row, ctx.lang) }))
  };
}

function rulesSection (ctx, type) {
  return `<h2>${esc(ctx.t.rulesHeading)}</h2>\n` + ctx.t.type[type].rules.map(p => `<p>${esc(p)}</p>`).join('\n');
}

// ---------------------------------------------------------------- pages

async function home (req, origin) {
  const ctx = context(req, origin);
  const { t } = ctx;
  const counts = await data.typeCounts();
  const types = PUZZLE_TYPES.map(type =>
    `<li><a href="${esc(ctx.link(TYPE_PATH[type]))}">${esc(t.type[type].heading)}</a> – ${esc(t.tagline(type))} (${esc(t.puzzleCount(counts[type]))})</li>`
  ).join('\n');
  const body = [
    `<h1>${esc(t.homeHeading)}</h1>`,
    `<p>${esc(t.homeDescription)}</p>`,
    `<h2>${esc(t.typesHeading)}</h2>`,
    `<ul>${types}</ul>`,
    `<p><a href="${esc(ctx.link('/lernen'))}">${esc(t.learnLink)}</a></p>`
  ].join('\n');
  return {
    status: 200,
    page: {
      lang: ctx.lang,
      title: t.homeTitle,
      description: t.homeDescription,
      canonical: ctx.abs('/'),
      alternates: ctx.alternates('/'),
      jsonLd: [
        { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Logivilia', url: origin + '/', inLanguage: ctx.lang, description: t.homeDescription },
        { '@context': 'https://schema.org', ...ORGANIZATION(origin) }
      ],
      body
    }
  };
}

async function typePage (req, origin, type) {
  const ctx = context(req, origin);
  const { t } = ctx;
  const copy = t.type[type];
  const path = TYPE_PATH[type];
  const [best, newest] = await Promise.all([data.bestOfType(type, 20), data.newestOfType(type, 10)]);
  const crumbs = breadcrumbs(ctx, [{ name: t.home, path: '/' }, { name: copy.plural, path }]);
  const body = [
    crumbs.html,
    `<h1>${esc(copy.heading)}</h1>`,
    `<p>${esc(copy.description)}</p>`,
    rulesSection(ctx, type),
    best.length ? `<h2>${esc(t.bestHeading(type))}</h2>\n${puzzleList(ctx, best, { type: false })}` : '',
    newest.length ? `<h2>${esc(t.newestHeading)}</h2>\n${puzzleList(ctx, newest, { type: false, stats: false })}` : ''
  ].filter(Boolean).join('\n');
  return {
    status: 200,
    page: {
      lang: ctx.lang,
      title: copy.title,
      description: copy.description,
      canonical: ctx.abs(path),
      alternates: ctx.alternates(path),
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: copy.heading,
          description: copy.description,
          url: ctx.abs(path),
          inLanguage: ctx.lang,
          mainEntity: itemList(ctx, best)
        },
        crumbs.jsonLd
      ],
      body
    }
  };
}

// --- puzzle clues as text

function nonogramClues (ctx, view) {
  const { t } = ctx;
  const multi = Number(view.numColor) > 1;
  const line = blocks => (Array.isArray(blocks) && blocks.length
    ? blocks.map(([color, length]) => (multi ? `${length} (${t.colorShort(color)})` : String(length))).join(multi ? ', ' : ' ')
    : t.emptyLine);
  const list = lines => '<ol>' + (lines || []).map(blocks => `<li>${esc(line(blocks))}</li>`).join('') + '</ol>';
  return [
    `<h2>${esc(t.cluesHeading)}</h2>`,
    `<h3>${esc(t.rowClues)}</h3>`,
    list(view.rowClues),
    `<h3>${esc(t.columnClues)}</h3>`,
    list(view.columnClues)
  ].join('\n');
}

function linelogClues (ctx, view) {
  const grid = Array.isArray(view.information) ? view.information : [];
  if (!grid.length) return '';
  const rows = grid.map(row => '<tr>' + (Array.isArray(row) ? row : []).map(n =>
    `<td>${Number(n) > 0 ? esc(String(n)) : '·'}</td>`).join('') + '</tr>').join('\n');
  return [
    `<h2>${esc(ctx.t.gridHeading)}</h2>`,
    `<table><caption>${esc(ctx.t.gridCaption(view.width, view.height))}</caption>\n<tbody>${rows}</tbody></table>`
  ].join('\n');
}

/** The logical's texts in `lang` where a translation exists and fits (logicalTranslation.js). */
async function localizedLogical (view, lang) {
  if (lang === DEFAULT_LOCALE) return view;
  const { localizeLogical } = await import('../../shared/puzzles/logicalTranslation.js');
  return localizeLogical(view, lang).puzzle;
}

function logicalClues (ctx, view) {
  const { t } = ctx;
  const parts = [];
  if (view.description) parts.push(`<h2>${esc(t.storyHeading)}</h2>`, paragraphs(view.description));
  if (view.question) parts.push(`<h2>${esc(t.questionHeading)}</h2>`, paragraphs(view.question));
  if (Array.isArray(view.attributes) && view.attributes.length) {
    parts.push(`<h2>${esc(t.categoriesHeading)}</h2>`, '<ul>' + view.attributes.map(a =>
      `<li><strong>${esc(a.name)}:</strong> ${esc((a.values || []).join(', '))}</li>`).join('\n') + '</ul>');
  }
  if (Array.isArray(view.clues) && view.clues.length) {
    parts.push(`<h2>${esc(t.hintsHeading)}</h2>`, '<ol>' + view.clues.map(c => `<li>${esc(c)}</li>`).join('\n') + '</ol>');
  }
  return parts.join('\n');
}

async function puzzlePage (req, origin, id) {
  const found = await data.puzzleById(id);
  if (!found) return { status: 404, page: null };
  const { puzzle, stats } = found;
  // Unpublished puzzles open only for their author and Admins (the app
  // checks that); tutorial and story riddles belong to their lesson or case.
  if (puzzle.status !== STATUS.PUBLISHED) return { status: 200, page: null };

  const ctx = context(req, origin);
  const { t, lang } = ctx;
  const type = puzzle.type;
  let view = publicPuzzle(puzzle);
  if (type === 'logical') view = await localizedLogical(view, lang);
  const name = (type === 'logical' ? view.name : listName({ ...puzzle.get({ plain: true }) }, lang)) || `#${puzzle.id}`;
  const row = { ...puzzle.get({ plain: true }), ...stats };
  const typeName = t.typeName(type);
  const path = `/puzzle/${puzzle.id}`;
  const authorName = puzzle.author || (puzzle.User && puzzle.User.username) || null;
  const profilePath = puzzle.User ? `/user/${puzzle.User.id}` : null;

  const sizeText = row.width && row.height ? `${row.width}×${row.height}` : '';
  const description = type === 'logical' && view.description
    ? truncate(`${name} (${typeName}): ${view.description}`, 160)
    : t.puzzleDescription(typeName, name, authorName, row.difficulty || '?', row.width && row.height ? t.size(row.width, row.height) : '');

  const crumbs = breadcrumbs(ctx, [
    { name: t.home, path: '/' },
    { name: t.type[type].plural, path: TYPE_PATH[type] },
    { name, path }
  ]);
  const factParts = facts(ctx, row, { author: false });
  const authorHtml = authorName
    ? ' · ' + (profilePath ? `<a href="${esc(ctx.link(profilePath))}">${esc(t.by(authorName))}</a>` : esc(t.by(authorName)))
    : '';
  const clues = type === 'nonogram' ? nonogramClues(ctx, view)
    : type === 'linelog' || type === 'blocklog' ? linelogClues(ctx, view)
      // A box of clues says nothing as plain text.
      : type === 'nonogram3d' ? ''
        : logicalClues(ctx, view);
  const body = [
    crumbs.html,
    `<h1>${esc(name)}</h1>`,
    `<p>${esc(factParts[0])}${authorHtml}${factParts.length > 1 ? ' · ' + esc(factParts.slice(1).join(' · ')) : ''}</p>`,
    `<p>${esc(t.playCta)}</p>`,
    clues,
    rulesSection(ctx, type),
    `<p><a href="${esc(ctx.link(TYPE_PATH[type]))}">${esc(t.typeRulesLink(type))}</a></p>`
  ].join('\n');

  const image = type === 'logical' && typeof view.image === 'string' && view.image.startsWith('/images/') ? origin + view.image : undefined;
  const published = puzzle.publishedAt || puzzle.createdAt;
  const game = {
    '@context': 'https://schema.org',
    '@type': 'Game',
    name,
    url: ctx.abs(path),
    description,
    genre: typeName,
    inLanguage: lang,
    isAccessibleForFree: true,
    publisher: ORGANIZATION(origin),
    author: authorName
      ? { '@type': 'Person', name: authorName, ...(profilePath ? { url: ctx.abs(profilePath) } : {}) }
      : ORGANIZATION(origin)
  };
  if (published) game.datePublished = new Date(published).toISOString().slice(0, 10);
  if (image) game.image = image;
  if (stats.ratingCount) {
    game.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Math.round(stats.ratingAvg * 10) / 10,
      ratingCount: stats.ratingCount,
      bestRating: 5,
      worstRating: 1
    };
  }
  return {
    status: 200,
    page: {
      lang,
      title: t.puzzleTitle(name, typeName, type === 'logical' ? '' : sizeText),
      description,
      canonical: ctx.abs(path),
      alternates: ctx.alternates(path),
      ogType: 'article',
      image,
      jsonLd: [game, crumbs.jsonLd],
      body
    }
  };
}

async function profilePage (req, origin, id) {
  const found = await data.creatorById(id);
  if (!found) return { status: 404, page: null };
  const { user, puzzles } = found;
  // Only creators get an indexed page; other profiles are left to the app.
  if (!puzzles.length) return { status: 200, page: null };
  const ctx = context(req, origin);
  const { t } = ctx;
  const path = `/user/${user.id}`;
  const description = user.bio ? truncate(user.bio, 160) : t.profileDescription(user.username, puzzles.length);
  const body = [
    `<h1>${esc(user.username)}</h1>`,
    user.bio ? paragraphs(user.bio) : `<p>${esc(t.profileDescription(user.username, puzzles.length))}</p>`,
    `<h2>${esc(t.profilePuzzles)}</h2>`,
    puzzleList(ctx, puzzles, { author: false })
  ].join('\n');
  const person = { '@type': 'Person', name: user.username, url: ctx.abs(path) };
  if (user.bio) person.description = truncate(user.bio, 300);
  return {
    status: 200,
    page: {
      lang: ctx.lang,
      title: t.profileTitle(user.username),
      description,
      canonical: ctx.abs(path),
      alternates: ctx.alternates(path),
      ogType: 'profile',
      jsonLd: [{
        '@context': 'https://schema.org',
        '@type': 'ProfilePage',
        url: ctx.abs(path),
        inLanguage: ctx.lang,
        mainEntity: person,
        hasPart: itemList(ctx, puzzles)
      }],
      body
    }
  };
}

/** Pages whose content lives only in the app: title, description, links. */
function simplePage (req, origin, path, title, description, heading) {
  const ctx = context(req, origin);
  return {
    status: 200,
    page: {
      lang: ctx.lang,
      title,
      description,
      canonical: ctx.abs(path),
      alternates: ctx.alternates(path),
      body: heading ? `<h1>${esc(heading)}</h1>\n${description ? `<p>${esc(description)}</p>` : ''}` : undefined
    }
  };
}

const learn = (req, origin) => {
  const t = texts[localeOf(req)];
  return simplePage(req, origin, '/lernen', t.learnTitle, t.learnDescription, null);
};
const learnType = (req, origin, type) => {
  const t = texts[localeOf(req)];
  return simplePage(req, origin, `/lernen/${type}`, `${t.type[type].plural} – ${t.learnTitle}`, t.learnDescription, null);
};
const leaderboard = (req, origin) => {
  const t = texts[localeOf(req)];
  return simplePage(req, origin, '/leaderboard', t.leaderboardTitle, t.leaderboardDescription, null);
};
const booklets = (req, origin) => {
  const t = texts[localeOf(req)];
  return simplePage(req, origin, '/raetselhefte', t.bookletsTitle, t.bookletsDescription, null);
};
const imprint = (req, origin) => simplePage(req, origin, '/impressum', texts[localeOf(req)].imprintTitle);
const privacy = (req, origin) => simplePage(req, origin, '/datenschutz', texts[localeOf(req)].privacyTitle);

/**
 * The page for a path, or null when the path is not one of the public pages
 * (the app shell is sent then, marked noindex).
 * @returns {Promise<{ status: number, page: object | null } | { redirect: string } | null>}
 */
async function pageFor (req, origin) {
  const path = req.path.length > 1 ? req.path.replace(/\/+$/, '') : req.path;
  if (path === '/') return home(req, origin);
  for (const type of PUZZLE_TYPES) {
    if (path === TYPE_PATH[type]) return typePage(req, origin, type);
  }
  let m = path.match(/^\/puzzle\/(\d{1,9})$/);
  if (m) return puzzlePage(req, origin, Number(m[1]));
  m = path.match(/^\/user\/(\d{1,9})$/);
  if (m) return profilePage(req, origin, Number(m[1]));
  m = path.match(/^\/(nonogram|linelog|logical)Solve\/(\d{1,9})$/);
  if (m) {
    const id = await data.legacyPuzzleId(m[1], Number(m[2]));
    const lang = localeOf(req);
    return { redirect: (id ? `/puzzle/${id}` : TYPE_PATH[m[1]]) + (lang === DEFAULT_LOCALE ? '' : `?lang=${lang}`) };
  }
  if (path === '/lernen') return learn(req, origin);
  m = path.match(/^\/lernen\/([a-z]+)$/);
  if (m && isPuzzleType(m[1])) return learnType(req, origin, m[1]);
  if (path === '/leaderboard') return leaderboard(req, origin);
  if (path === '/raetselhefte') return booklets(req, origin);
  if (path === '/impressum') return imprint(req, origin);
  if (path === '/datenschutz') return privacy(req, origin);
  return null;
}

module.exports = { pageFor, localeOf, context, TYPE_PATH };
