// Pure calculations for "Meine Rätsel" and the per-puzzle statistics
// (docs/USER_AREA_PLAN.md, Phase 2): weekly solve counts, unanswered
// comments, the give-up point of open saves, the time histogram and the
// rating breakdown. No database access here; controllers/CreatorController.js
// loads the rows. Weeks start on Monday, German time (utils/userStats.js).

const { berlinDay, mondayOf, dayNumber, dayKey } = require('./userStats');

/**
 * Solves per week for the last `weeks` weeks, oldest first; the last entry is
 * the current (unfinished) week.
 * @param {(Date|string)[]} dates when each solve happened
 * @param {number} weeks
 * @param {string} today YYYY-MM-DD (German day)
 * @returns {{ start: string, count: number }[]} start = Monday of the week
 */
function weeklyCounts (dates, weeks, today) {
  const thisMonday = dayNumber(mondayOf(today));
  const first = thisMonday - 7 * (weeks - 1);
  const buckets = Array.from({ length: weeks }, (_, i) => ({ start: dayKey(first + 7 * i), count: 0 }));
  for (const date of dates) {
    const index = Math.floor((dayNumber(berlinDay(date)) - first) / 7);
    if (index >= 0 && index < weeks) buckets[index].count += 1;
  }
  return buckets;
}

/**
 * Comments that wait for an answer from the puzzle's author: written by
 * someone else, either top-level or a reply to one of the author's comments,
 * and without a direct reply by the author. Talk between other players does
 * not count.
 * @param {{ id: number, UserId: number|null, replyId: number|null }[]} comments of one puzzle
 * @param {number} ownerId
 * @returns {Set<number>} ids of the unanswered comments
 */
function unansweredComments (comments, ownerId) {
  const byId = new Map(comments.map(c => [c.id, c]));
  const answered = new Set(comments.filter(c => c.UserId === ownerId).map(c => c.replyId));
  const open = new Set();
  for (const c of comments) {
    if (c.UserId === ownerId) continue;
    const parent = c.replyId != null && c.replyId !== -1 ? byId.get(c.replyId) : null;
    const addressed = !parent ? c.replyId == null || c.replyId === -1 : parent.UserId === ownerId;
    if (addressed && !answered.has(c.id)) open.add(c.id);
  }
  return open;
}

/**
 * Where open saves stand: ten bins of 10 % (the last one is 90-100 %) and
 * the bin most saves are in, for "meist bei 60–70 % aufgegeben".
 * @param {number[]} percents 0..100 per open save
 * @returns {{ open: number, bins: number[], mostFrom: number|null, median: number|null }}
 *   mostFrom: lower end of the fullest bin (ties: the later bin)
 */
function giveUpPoint (percents) {
  const bins = new Array(10).fill(0);
  const values = percents.map(Number).filter(Number.isFinite).map(p => Math.max(0, Math.min(100, p)));
  for (const p of values) bins[Math.min(9, Math.floor(p / 10))] += 1;
  let most = null;
  bins.forEach((n, i) => { if (n > 0 && (most === null || n >= bins[most])) most = i; });
  return { open: values.length, bins, mostFrom: most === null ? null : most * 10, median: median(values) };
}

/** Median of numbers, rounded; null for none. */
function median (values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return Math.round(sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2);
}

// Bin widths for solve times, in seconds.
const STEPS = [10, 15, 30, 60, 120, 180, 300, 600, 900, 1800, 3600, 7200];
const MAX_BINS = 8;

/**
 * Histogram of solve times with equal bins of a round width, chosen so that
 * about 90 % of the times fall into at most eight bins; the last bin is open
 * ("≥ last edge").
 * @param {number[]} seconds best times (> 0)
 * @returns {{ step: number, edges: number[], counts: number[], median: number, peak: number } | null}
 *   edges: upper ends of all but the last bin (step, 2·step, …);
 *   counts.length = edges.length + 1; peak: index of the fullest bin
 */
function timeHistogram (seconds) {
  const times = seconds.map(Number).filter(n => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (!times.length) return null;
  const p90 = times[Math.floor((times.length - 1) * 0.9)];
  const step = STEPS.find(s => Math.ceil((p90 + 1) / s) <= MAX_BINS - 1) || STEPS[STEPS.length - 1];
  const bins = Math.max(2, Math.min(MAX_BINS, Math.ceil((p90 + 1) / step) + 1));
  const edges = Array.from({ length: bins - 1 }, (_, i) => (i + 1) * step);
  const counts = new Array(bins).fill(0);
  for (const t of times) counts[Math.min(bins - 1, Math.floor(t / step))] += 1;
  let peak = 0;
  counts.forEach((n, i) => { if (n > counts[peak]) peak = i; });
  return { step, edges, counts, median: median(times), peak };
}

/**
 * @param {{ rating: number, count?: number|string }[]} rows one per rating, or
 *   grouped rows with a count
 * @returns {{ average: number|null, count: number, counts: number[] }} counts[0] = 1 star … counts[4] = 5 stars;
 *   average with one decimal
 */
function ratingBreakdown (rows) {
  const counts = [0, 0, 0, 0, 0];
  for (const row of rows) {
    const r = Number(row.rating);
    if (Number.isInteger(r) && r >= 1 && r <= 5) counts[r - 1] += row.count == null ? 1 : Number(row.count);
  }
  const count = counts.reduce((a, b) => a + b, 0);
  const sum = counts.reduce((a, n, i) => a + n * (i + 1), 0);
  return { average: count ? Math.round((sum / count) * 10) / 10 : null, count, counts };
}

module.exports = { weeklyCounts, unansweredComments, giveUpPoint, median, timeHistogram, ratingBreakdown };
