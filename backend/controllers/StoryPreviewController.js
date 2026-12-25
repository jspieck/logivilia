// Test version of a story case, for Admins only: the playable pages that
// docs/story-mode/fall-01/spielbar/build.mjs writes, served as they are, so
// a rebuilt page is a new test version without further steps.
//
//   POST /admin/story-preview          opens the preview -> { chapters }
//   GET  /admin/story-preview/:file    one chapter page
//
// The pages are opened as normal browser pages (the links between chapters
// are relative), which cannot send the login token in a header. So the POST,
// which has the token, sets a pass in an HttpOnly cookie that is only sent to
// this path. The pass is signed with a key of its own (it is no login token),
// and every request checks again that the user is an Admin and that their
// session still exists. The site's logout button only forgets the token in
// the browser, so after it the pass still works there until it runs out.

const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const jwt = require('jsonwebtoken');
const config = require('../config/config');
const { sendError } = require('../utils/apiError');
const { isAdmin } = require('../utils/puzzleStatus');
const { isLocked } = require('../utils/moderation');
const { checkToken } = require('../utils/sessions');
const { User } = require('../models');

const PAGES = path.join(__dirname, '..', '..', 'docs', 'story-mode', 'fall-01', 'spielbar');
const COOKIE = 'story_preview';
const COOKIE_PATH = '/api/admin/story-preview';
const PASS_SECONDS = 12 * 60 * 60;
const PASS_KEY = crypto.createHmac('sha256', config.authentication.jwtSecret).update('story-preview').digest('hex');

// In playing order; also the only files that are served.
const CHAPTERS = [
  { file: 'prolog.html', label: 'Prolog: Gleis 1' },
  { file: 'kapitel1.html', label: 'Kapitel 1: Die Diebin' },
  { file: 'kapitel2.html', label: 'Kapitel 2: Das falsche Abteil' },
  { file: 'kapitel3.html', label: 'Kapitel 3: Zwei, die nichts sagen' },
  { file: 'kapitel4.html', label: 'Kapitel 4: Wer war Priscilla?' },
  { file: 'kapitel5.html', label: 'Kapitel 5: Das Notizbuch' },
  { file: 'finale.html', label: 'Finale: Frühstück' }
];

function readCookie (req, name) {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const at = part.indexOf('=');
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return null;
}

/** Does the request carry a pass of someone who is an Admin right now? */
async function hasPass (req) {
  let pass;
  try {
    pass = jwt.verify(readCookie(req, COOKIE) || '', PASS_KEY, { algorithms: ['HS256'] });
  } catch {
    return false;
  }
  const user = await User.findOne({ where: { id: pass.user } });
  if (!isAdmin(user) || isLocked(user)) return false;
  return (await checkToken(pass, user)) !== false;
}

/**
 * The site's policy forbids inline scripts, and these pages are one file
 * with everything inside. They get a policy of their own that allows exactly
 * their scripts (by hash) and nothing from anywhere else.
 */
function policyFor (html) {
  const hashes = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
    .map(([, code]) => `'sha256-${crypto.createHash('sha256').update(code).digest('base64')}'`);
  return [
    "default-src 'none'",
    `script-src ${hashes.join(' ') || "'none'"}`,
    "style-src 'unsafe-inline'",
    'img-src data:',
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'"
  ].join('; ');
}

module.exports = {
  open (req, res) {
    if (!isAdmin(req.user)) return sendError(res, 403, 'FORBIDDEN');
    const pass = { user: req.user.id };
    if (req.user.sessionId) pass.sid = req.user.sessionId;
    res.cookie(COOKIE, jwt.sign(pass, PASS_KEY, { expiresIn: PASS_SECONDS }), {
      httpOnly: true,
      sameSite: 'strict',
      secure: req.secure,
      path: COOKIE_PATH,
      maxAge: PASS_SECONDS * 1000
    });
    res.send({ chapters: CHAPTERS.map(c => ({ label: c.label, url: `${COOKIE_PATH}/${c.file}` })) });
  },

  async page (req, res) {
    try {
      // Also after the pass ran out: the tab renews it (and tells everyone
      // else that it is for Admins).
      if (!await hasPass(req)) return res.redirect('/admin/review?tab=story');
      const chapter = CHAPTERS.find(c => c.file === req.params.file);
      if (!chapter) return sendError(res, 404, 'STORY_NOT_FOUND');
      // Browsers read line ends as \n, and the script hashes must match that.
      const html = (await fs.readFile(path.join(PAGES, chapter.file), 'utf8')).replace(/\r\n?/g, '\n');
      res.set('Content-Security-Policy', policyFor(html));
      res.set('Cache-Control', 'private, no-cache');
      res.set('X-Robots-Tag', 'noindex');
      res.type('html').send(html);
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'STORY_FAILED');
    }
  }
};
