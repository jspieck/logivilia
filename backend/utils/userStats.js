// Pure calculations for the user area (overview and statistics): streaks,
// personal records, weekly/monthly buckets, weekday and hour histograms.
// No database access here, so everything can be tested with plain data;
// controllers/UserAreaController.js loads the rows and calls these.
//
// Days are calendar days in Germany (Europe/Berlin): a solve at 23:30 and
// one at 00:30 the next night count as two days, also across DST changes.

const TIME_ZONE = 'Europe/Berlin';
const DAY_MS = 86400000;

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const partsFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE, weekday: 'short', hour: '2-digit', hourCycle: 'h23'
});
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** The German calendar day of `date` as YYYY-MM-DD. */
function berlinDay (date) {
  return dayFormat.format(new Date(date));
}

/** Weekday (0 = Monday … 6 = Sunday) and hour (0-23) of `date` in Germany. */
function berlinWeekdayHour (date) {
  const parts = partsFormat.formatToParts(new Date(date));
  const weekday = WEEKDAYS.indexOf(parts.find(p => p.type === 'weekday').value);
  const hour = Number(parts.find(p => p.type === 'hour').value);
  return { weekday, hour };
}

const wallFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

/** The instant German day `key` (YYYY-MM-DD) begins, for SQL date filters. */
function berlinStart (key) {
  const guess = Date.parse(`${key}T00:00:00Z`);
  const p = Object.fromEntries(wallFormat.formatToParts(new Date(guess)).map(part => [part.type, part.value]));
  const wall = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
  return new Date(guess - (wall - guess));
}

/** YYYY-MM-DD -> whole days since 1970-01-01 (calendar arithmetic, no time zone). */
const dayNumber = key => Math.round(Date.parse(`${key}T00:00:00Z`) / DAY_MS);
/** Whole days since 1970-01-01 -> YYYY-MM-DD. */
const dayKey = number => new Date(number * DAY_MS).toISOString().slice(0, 10);
/** 0 = Monday … 6 = Sunday for a YYYY-MM-DD key. */
const weekdayOf = key => (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7;
/** The Monday of the week that contains `key`. */
const mondayOf = key => dayKey(dayNumber(key) - weekdayOf(key));

/**
 * Streak numbers from the days on which the user solved something.
 * @param {Iterable<string>} days YYYY-MM-DD (German days), any order, duplicates allowed
 * @param {string} today YYYY-MM-DD
 * @returns {{ current: number, longest: number, longestFrom: string|null, longestTo: string|null,
 *   solvedToday: boolean, week: boolean[] }}
 *   current: consecutive days up to today, or up to yesterday while today is
 *   still open (the streak only breaks once a whole day passes without a
 *   solve). week: Monday … Sunday of the current week, true where solved.
 */
function streakFromDays (days, today) {
  const numbers = [...new Set([...days].map(dayNumber))].sort((a, b) => a - b);
  const set = new Set(numbers);
  const todayNumber = dayNumber(today);

  let longest = 0;
  let longestFrom = null;
  let longestTo = null;
  let runStart = null;
  for (let i = 0; i < numbers.length; i++) {
    if (i === 0 || numbers[i] !== numbers[i - 1] + 1) runStart = numbers[i];
    const length = numbers[i] - runStart + 1;
    if (length > longest) {
      longest = length;
      longestFrom = dayKey(runStart);
      longestTo = dayKey(numbers[i]);
    }
  }

  const solvedToday = set.has(todayNumber);
  let current = 0;
  for (let d = solvedToday ? todayNumber : todayNumber - 1; set.has(d); d--) current++;

  const monday = todayNumber - weekdayOf(today);
  const week = Array.from({ length: 7 }, (_, i) => set.has(monday + i));
  return { current, longest, longestFrom, longestTo, solvedToday, week };
}

// ---------------------------------------------------------------------------
// Record categories
// ---------------------------------------------------------------------------

// Times are only comparable between similar puzzles, so records are kept per
// category: nonograms by size, logic puzzles by difficulty, linelogs together.
const CATEGORIES = [
  'nonogram-small', 'nonogram-medium', 'nonogram-large',
  'logical-easy', 'logical-medium', 'logical-hard',
  'linelog', 'blocklog', 'nonogram3d'
];

/**
 * The record category of a puzzle row ({ type, width, height, difficulty }),
 * or null if it fits none (e.g. a logic puzzle without difficulty).
 */
function recordCategory (puzzle) {
  if (!puzzle) return null;
  if (puzzle.type === 'nonogram') {
    const size = Math.max(Number(puzzle.width) || 0, Number(puzzle.height) || 0);
    if (!size) return null;
    if (size <= 10) return 'nonogram-small';
    if (size <= 15) return 'nonogram-medium';
    return 'nonogram-large';
  }
  if (puzzle.type === 'logical') {
    const difficulty = Number(puzzle.difficulty);
    if (!difficulty) return null;
    if (difficulty <= 2) return 'logical-easy';
    if (difficulty <= 4) return 'logical-medium';
    return 'logical-hard';
  }
  if (puzzle.type === 'linelog') return 'linelog';
  if (puzzle.type === 'blocklog') return 'blocklog';
  if (puzzle.type === 'nonogram3d') return 'nonogram3d';
  return null;
}

const categoryType = category => category.split('-')[0];

/**
 * Personal records per category.
 * @param {{ type: string, width?: number, height?: number, difficulty?: number,
 *   bestSeconds: number|null, setAt: Date|string }[]} own the user's solves
 * @param {{ type: string, width?: number, height?: number, difficulty?: number,
 *   total: number|string, count: number|string }[]} everyone sums and counts of
 *   bestSeconds of all players' solves, grouped by puzzle shape (SQL GROUP BY)
 * @returns {{ category: string, type: string, best: number, bestAt: string, average: number,
 *   count: number, everyoneAverage: number|null }[]} only categories in which
 *   the user has a timed solve, in CATEGORIES order; averages in whole seconds
 */
function computeRecords (own, everyone) {
  const mine = new Map();
  for (const solve of own) {
    const seconds = Number(solve.bestSeconds);
    const category = recordCategory(solve);
    if (!category || !Number.isFinite(seconds) || seconds <= 0) continue;
    const entry = mine.get(category) || { best: Infinity, bestAt: null, total: 0, count: 0 };
    if (seconds < entry.best) {
      entry.best = seconds;
      entry.bestAt = new Date(solve.setAt).toISOString();
    }
    entry.total += seconds;
    entry.count += 1;
    mine.set(category, entry);
  }
  const all = new Map();
  for (const group of everyone) {
    const category = recordCategory(group);
    const count = Number(group.count);
    if (!category || !count) continue;
    const entry = all.get(category) || { total: 0, count: 0 };
    entry.total += Number(group.total) || 0;
    entry.count += count;
    all.set(category, entry);
  }
  return CATEGORIES.filter(category => mine.has(category)).map(category => {
    const entry = mine.get(category);
    const others = all.get(category);
    return {
      category,
      type: categoryType(category),
      best: entry.best,
      bestAt: entry.bestAt,
      average: Math.round(entry.total / entry.count),
      count: entry.count,
      everyoneAverage: others && others.count ? Math.round(others.total / others.count) : null
    };
  });
}

// ---------------------------------------------------------------------------
// Time ranges and buckets
// ---------------------------------------------------------------------------

const RANGES = { '30d': 30, '90d': 90, '1y': 365, all: null };
// Longest history shown as bars for "all".
const MAX_MONTHS = 36;

/** First German day (YYYY-MM-DD) of a range ending today, or null for "all". */
function rangeStart (range, today) {
  const days = RANGES[range];
  return days ? dayKey(dayNumber(today) - days + 1) : null;
}

/**
 * Solves per week (30/90 days) or month (year, all) and type, oldest first,
 * including empty buckets.
 * @param {{ day: string, type: string }[]} solves day = German day of the solve
 * @param {string} range one of RANGES
 * @param {string} today YYYY-MM-DD
 * @param {string[]} types
 * @returns {{ unit: 'week'|'month', buckets: { start: string, counts: Record<string, number>, total: number }[] }}
 */
function solveBuckets (solves, range, today, types) {
  const unit = range === '30d' || range === '90d' ? 'week' : 'month';
  const keyOf = unit === 'week' ? mondayOf : day => `${day.slice(0, 7)}-01`;
  let first;
  if (range === 'all') {
    const earliest = solves.reduce((min, s) => (min === null || s.day < min ? s.day : min), null) || today;
    first = keyOf(earliest);
    const [y, m] = today.split('-').map(Number);
    const limit = new Date(Date.UTC(y, m - MAX_MONTHS, 1)).toISOString().slice(0, 10);
    if (first < limit) first = limit;
  } else {
    first = keyOf(rangeStart(range, today));
  }
  const keys = [];
  if (unit === 'week') {
    for (let d = dayNumber(first); d <= dayNumber(today); d += 7) keys.push(dayKey(d));
  } else {
    let [y, m] = first.split('-').map(Number);
    const last = keyOf(today);
    for (;;) {
      const key = `${y}-${String(m).padStart(2, '0')}-01`;
      if (key > last) break;
      keys.push(key);
      m += 1;
      if (m > 12) { m = 1; y += 1; }
    }
  }
  const buckets = new Map(keys.map(key => [key, { start: key, counts: Object.fromEntries(types.map(t => [t, 0])), total: 0 }]));
  for (const solve of solves) {
    const bucket = buckets.get(keyOf(solve.day));
    if (!bucket || !(solve.type in bucket.counts)) continue;
    bucket.counts[solve.type] += 1;
    bucket.total += 1;
  }
  return { unit, buckets: [...buckets.values()] };
}

/**
 * Solves per weekday (Monday first) and per hour of the day, German time.
 * @param {(Date|string)[]} dates
 */
function timeHistograms (dates) {
  const weekdays = new Array(7).fill(0);
  const hours = new Array(24).fill(0);
  for (const date of dates) {
    const { weekday, hour } = berlinWeekdayHour(date);
    if (weekday >= 0) weekdays[weekday] += 1;
    if (hour >= 0 && hour < 24) hours[hour] += 1;
  }
  return { weekdays, hours };
}

/**
 * The two-hour slot (start hour, even) with the most solves, or null.
 * @param {number[]} hours 24 counts
 */
function favouriteSlot (hours) {
  let best = null;
  let bestCount = 0;
  for (let h = 0; h < 24; h += 2) {
    const count = hours[h] + hours[h + 1];
    if (count > bestCount) { best = h; bestCount = count; }
  }
  return best;
}

/**
 * Rank of `userId` among everyone by number of solves (1 = most), the same
 * order as the Bestenliste (more solves first, then lower id); null without
 * solves. `ahead` is how many more solves the player one place up has.
 * @param {{ UserId: number, count: number|string }[]} counts per user
 */
function rankOf (counts, userId) {
  const sorted = counts
    .map(c => ({ id: Number(c.UserId), count: Number(c.count) }))
    .filter(c => c.count > 0)
    .sort((a, b) => b.count - a.count || a.id - b.id);
  const index = sorted.findIndex(c => c.id === Number(userId));
  if (index < 0) return null;
  const above = index > 0 ? sorted[index - 1] : null;
  return {
    rank: index + 1,
    solved: sorted[index].count,
    players: sorted.length,
    ahead: above ? above.count - sorted[index].count : null
  };
}

module.exports = {
  TIME_ZONE,
  CATEGORIES,
  RANGES,
  berlinDay,
  berlinWeekdayHour,
  berlinStart,
  dayKey,
  dayNumber,
  mondayOf,
  streakFromDays,
  recordCategory,
  computeRecords,
  rangeStart,
  solveBuckets,
  timeHistograms,
  favouriteSlot,
  rankOf
};
