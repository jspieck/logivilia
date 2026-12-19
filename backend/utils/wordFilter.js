// The comment word filter (audit B10). Admins keep a list of words
// (FilterWords); a new comment that contains one is saved but held until an
// Admin releases or deletes it.
//
// Matching is on whole words, case-insensitive, with umlauts and ß kept as
// they are. "idiot" matches "Idiot!" but not "Idiotenhügel"; "idiot*"
// matches both. Common tricks are undone first: letters spaced out or
// joined by dots ("i.d.i.o.t"), digits for letters ("1d10t").

const { FilterWord } = require('../models');

const MAX_WORD_LENGTH = 60;
const CACHE_MS = 60 * 1000;

let cache = null;
let cachedAt = 0;

/** "Wort*" → { stem: 'wort', prefix: true }, or null if not usable. */
function parseWord (raw) {
  if (typeof raw !== 'string') return null;
  const word = raw.trim().toLowerCase();
  const prefix = word.endsWith('*');
  const stem = prefix ? word.slice(0, -1) : word;
  if (!stem || stem.length > MAX_WORD_LENGTH || !/^[\p{L}\p{N}-]+$/u.test(stem)) return null;
  return { stem, prefix, word: prefix ? `${stem}*` : stem };
}

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };

/** The words of `text`, lower-case, plus versions with common tricks undone. */
function wordsOf (text) {
  const lower = String(text || '').toLowerCase();
  const plain = lower.match(/[\p{L}\p{N}-]+/gu) || [];
  const deLeet = lower.replace(/[01345@$7]/g, c => LEET[c]).match(/[\p{L}-]+/gu) || [];
  // "i d i o t", "i.d.i.o.t", "i-d-i-o-t": runs of single letters, joined.
  const joined = (lower.match(/(?:^|\s)((?:\p{L}[\s.\-_*]+){2,}\p{L})(?=\s|$|[!?,;:])/gu) || [])
    .map(run => run.replace(/[^\p{L}]/gu, ''));
  return new Set([...plain, ...deLeet, ...joined]);
}

/** The filter words found in `text` (as stored, e.g. "idiot*"). */
function findFilteredWords (text, entries) {
  const words = [...wordsOf(text)];
  const found = [];
  for (const entry of entries) {
    const hit = words.some(w => (entry.prefix ? w.startsWith(entry.stem) : w === entry.stem));
    if (hit) found.push(entry.word);
  }
  return found;
}

async function loadWords () {
  if (cache && Date.now() - cachedAt < CACHE_MS) return cache;
  const rows = await FilterWord.findAll({ attributes: ['word'], order: [['word', 'ASC']] });
  cache = rows.map(r => parseWord(r.word)).filter(Boolean);
  cachedAt = Date.now();
  return cache;
}

/** After an Admin changed the list. */
function clearCache () {
  cache = null;
}

/** The filter words in a comment text (URI-encoded, as the frontend sends it). */
async function checkComment (text) {
  let plain = String(text || '');
  try { plain = decodeURIComponent(plain); } catch { /* keep as is */ }
  return findFilteredWords(plain, await loadWords());
}

module.exports = { parseWord, findFilteredWords, checkComment, clearCache, MAX_WORD_LENGTH };
