// Turns a page description from pages.js into HTML: the built app shell
// (frontend/dist-shell/index.html) with the page's <title>, meta tags,
// canonical and hreflang links, schema.org JSON-LD, and readable content
// inside <div id="app">. Vue replaces that content when it mounts, so
// visitors get the app and search engines and link previews get the text.

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapes text for HTML content and attribute values. */
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ESCAPES[c]);

/** JSON for a <script type="application/ld+json"> block that cannot end it early. */
const jsonForScript = value => JSON.stringify(value)
  .replace(/</g, '\\u003c')
  .replace(/>/g, '\\u003e')
  .replace(/&/g, '\\u0026')
  .replace(/\u2028/g, '\\u2028')
  .replace(/\u2029/g, '\\u2029');

/** Text cut to at most `max` characters at a word boundary, with "…". */
function truncate (text, max = 160) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–-]+$/, '') + '…';
}

/** Plain text as paragraphs (blank lines split, single newlines become <br>). */
function paragraphs (text) {
  return String(text || '')
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('\n');
}

// Plain styling for the moment before the app mounts (Bulma's CSS from the
// app bundle is already loaded by then); inline styles are allowed by the CSP.
const STYLE = '<style>.seo-page{max-width:820px;margin:0 auto;padding:2rem 1.25rem;line-height:1.6}' +
  '.seo-page h1{font-size:2rem;font-weight:700;margin:0 0 .75rem}.seo-page h2{font-size:1.35rem;font-weight:600;margin:1.75rem 0 .5rem}' +
  '.seo-page p,.seo-page ul,.seo-page ol,.seo-page table{margin:0 0 .75rem}.seo-page ul,.seo-page ol{padding-left:1.5rem}' +
  '.seo-page ul{list-style:disc}.seo-page ol{list-style:decimal}.seo-page nav ol{list-style:none;padding:0;display:flex;gap:.5rem;flex-wrap:wrap}' +
  '.seo-page nav li+li::before{content:"›";margin-right:.5rem}.seo-page table{border-collapse:collapse}' +
  '.seo-page td{border:1px solid #ccc;min-width:1.6em;text-align:center;padding:0 .2em}</style>';

/**
 * @param {string} shell the built index.html
 * @param {{
 *   lang: string, title: string, description?: string, canonical?: string,
 *   alternates?: { hreflang: string, href: string }[], robots?: string,
 *   ogType?: string, image?: string, jsonLd?: object[], body?: string
 * }} page
 */
function renderDocument (shell, page) {
  const head = [];
  if (page.description) head.push(`<meta name="description" content="${esc(page.description)}">`);
  if (page.robots) head.push(`<meta name="robots" content="${esc(page.robots)}">`);
  if (page.canonical) head.push(`<link rel="canonical" href="${esc(page.canonical)}">`);
  for (const alt of page.alternates || []) {
    head.push(`<link rel="alternate" hreflang="${esc(alt.hreflang)}" href="${esc(alt.href)}">`);
  }
  if (page.canonical) {
    head.push(
      '<meta property="og:site_name" content="Logivilia">',
      `<meta property="og:type" content="${esc(page.ogType || 'website')}">`,
      `<meta property="og:title" content="${esc(page.title)}">`,
      `<meta property="og:url" content="${esc(page.canonical)}">`,
      `<meta property="og:locale" content="${page.lang === 'en' ? 'en_GB' : 'de_DE'}">`
    );
    if (page.description) head.push(`<meta property="og:description" content="${esc(page.description)}">`);
    if (page.image) head.push(`<meta property="og:image" content="${esc(page.image)}">`);
    head.push(`<meta name="twitter:card" content="${page.image ? 'summary_large_image' : 'summary'}">`);
  }
  for (const data of page.jsonLd || []) {
    head.push(`<script type="application/ld+json">${jsonForScript(data)}</script>`);
  }
  if (page.body) head.push(STYLE);

  let html = shell
    .replace(/<html\b[^>]*>/i, `<html lang="${esc(page.lang)}">`)
    .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${esc(page.title)}</title>`)
    .replace(/<\/head>/i, () => `${head.join('\n')}\n</head>`);
  if (page.body) {
    html = html.replace(/<div id="app"><\/div>/, () => `<div id="app"><main class="seo-page">\n${page.body}\n</main></div>`);
  }
  return html;
}

module.exports = { esc, jsonForScript, truncate, paragraphs, renderDocument };
