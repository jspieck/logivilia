// Achievements, XP and levels (user area Phase 4, docs/USER_AREA_PLAN.md).
// The rules (16 badges × 3 tiers, XP, level curve) are in
// shared/achievements.js; this file measures a user's numbers, stores newly
// reached tiers in UserAchievements and answers the Erfolge tab.
//
// award(userId, groups) is the one place that adds tiers. It is called
//   after a solve        – the solver ('play') and the puzzle's author ('creator')
//   after a review       – the author, when the puzzle was published ('creator')
//   after a rating       – the rater ('community') and the author ('creator')
//   after an upvote      – the comment's author ('community')
//   after a tutorial lesson – the player ('learn')
// and by backfill() for everyone (migration 20261128-02,
// scripts/backfillAchievements.js). Tiers are only added, never removed.
//
// reachedAt is taken from the data where it can be told (the 10th solve, the
// day a streak reached 7 days, …), so the backfill gives sensible dates;
// otherwise it is now.
//
// Other players' actions only count for the creator and community badges:
// own solves of own puzzles, ratings of own puzzles and own upvotes do not.

const { Op } = require('sequelize');
const { User, Puzzle, PuzzleSolve, PuzzleRating, Comment, CommentUpvote, UserAchievement, TutorialProgress, StoryProgress, sequelize } = require('../models');
const { STATUS } = require('./puzzleStatus');
const { berlinDay, dayNumber } = require('./userStats');

/** @type {typeof import('../../shared/achievements.js') | null} */
let rules = null;
// Shared code is an ES module (see ../puzzles.js); relative path on purpose.
const ready = import('../../shared/achievements.js').then(module => {
  rules = module;
  return module;
});

function loaded () {
  if (!rules) throw new Error('Achievement rules are not loaded yet - await require("./utils/achievements").ready first.');
  return rules;
}

const GROUPS = {
  play: ['solved', 'longestStreak', 'solveDays', 'easySolved', 'mediumSolved', 'hardSolved', 'difficultySteps', 'triDays', 'largestNonogram', 'logical5Solved'],
  creator: ['published', 'audience', 'starPuzzles'],
  community: ['ratings', 'upvotes'],
  learn: ['tutorialPaths']
};
const ALL_GROUPS = Object.keys(GROUPS);

const RARITY_TTL_MS = 10 * 60 * 1000;

// ---------------------------------------------------------------------------
// Measuring (pure parts are exported for tests)
// ---------------------------------------------------------------------------

/**
 * Value and the date each goal was reached, for "at least N" counts.
 * @param {Date[]} events sorted oldest first
 * @param {number[]} goals
 */
function countMetric (events, goals) {
  return { value: events.length, dates: goals.map(goal => events[goal - 1] || null) };
}

/**
 * The play metrics from a user's solves.
 * @param {{ type: string, width?: number|null, height?: number|null, difficulty?: number|null,
 *   solvedAt: Date }[]} solves oldest first
 * @param {Record<string, number[]>} goalsOf metric → goals
 * @returns {Record<string, { value: number|null, dates: (Date|null)[] }>}
 */
function playMetrics (solves, goalsOf) {
  const sorted = [...solves].sort((a, b) => new Date(a.solvedAt) - new Date(b.solvedAt));
  const result = {};

  result.solved = countMetric(sorted.map(s => new Date(s.solvedAt)), goalsOf.solved);

  // Days: the first solve of each Berlin day.
  const firstOfDay = new Map();
  const typesOfDay = new Map();
  const triEvents = [];
  for (const s of sorted) {
    const day = berlinDay(s.solvedAt);
    if (!firstOfDay.has(day)) firstOfDay.set(day, new Date(s.solvedAt));
    const types = typesOfDay.get(day) || new Set();
    const before = types.size;
    types.add(s.type);
    typesOfDay.set(day, types);
    if (before === 2 && types.size === 3) triEvents.push(new Date(s.solvedAt));
  }
  result.solveDays = countMetric([...firstOfDay.values()], goalsOf.solveDays);
  result.triDays = countMetric(triEvents, goalsOf.triDays);

  // Longest streak, and the day it first reached each goal.
  const days = [...firstOfDay.keys()];
  const streakDates = goalsOf.longestStreak.map(() => null);
  let longest = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && dayNumber(days[i]) === dayNumber(days[i - 1]) + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    goalsOf.longestStreak.forEach((goal, g) => {
      if (run >= goal && !streakDates[g]) streakDates[g] = firstOfDay.get(days[i]);
    });
  }
  result.longestStreak = { value: longest, dates: streakDates };

  // Solves by difficulty (★1–2 easy, ★3 medium, ★4–5 hard; puzzles
  // without a difficulty do not count), and the different type × difficulty
  // pairs solved (the ladder).
  const level = s => Number(s.difficulty) || 0;
  const solvedWhere = match => sorted.filter(s => match(level(s))).map(s => new Date(s.solvedAt));
  result.easySolved = countMetric(solvedWhere(d => d >= 1 && d <= 2), goalsOf.easySolved);
  result.mediumSolved = countMetric(solvedWhere(d => d === 3), goalsOf.mediumSolved);
  result.hardSolved = countMetric(solvedWhere(d => d >= 4 && d <= 5), goalsOf.hardSolved);
  const steps = new Set();
  const stepEvents = [];
  for (const s of sorted) {
    if (level(s) < 1 || level(s) > 5) continue;
    const step = `${s.type}:${level(s)}`;
    if (steps.has(step)) continue;
    steps.add(step);
    stepEvents.push(new Date(s.solvedAt));
  }
  result.difficultySteps = countMetric(stepEvents, goalsOf.difficultySteps);

  // Largest nonogram: the shorter side counts (25×25 needs both sides 25).
  let largest = 0;
  const bigDates = goalsOf.largestNonogram.map(() => null);
  for (const s of sorted) {
    if (s.type !== 'nonogram') continue;
    const side = Math.min(Number(s.width) || 0, Number(s.height) || 0);
    largest = Math.max(largest, side);
    goalsOf.largestNonogram.forEach((goal, g) => {
      if (side >= goal && !bigDates[g]) bigDates[g] = new Date(s.solvedAt);
    });
  }
  result.largestNonogram = { value: largest || null, dates: bigDates };

  result.logical5Solved = countMetric(
    sorted.filter(s => s.type === 'logical' && Number(s.difficulty) === 5).map(s => new Date(s.solvedAt)),
    goalsOf.logical5Solved);
  return result;
}

const goalsByMetric = () => Object.fromEntries(loaded().ACHIEVEMENTS.map(a => [a.metric, a.goals]));

async function measurePlay (userId, goalsOf) {
  const rows = await PuzzleSolve.findAll({
    attributes: ['createdAt'],
    where: { UserId: userId },
    include: [{ model: Puzzle, attributes: ['type', 'width', 'height', 'difficulty'] }],
    order: [['createdAt', 'ASC'], ['id', 'ASC']]
  });
  return playMetrics(rows.filter(r => r.Puzzle).map(r => ({
    type: r.Puzzle.type,
    width: r.Puzzle.width,
    height: r.Puzzle.height,
    difficulty: r.Puzzle.difficulty,
    solvedAt: r.createdAt
  })), goalsOf);
}

async function measureCreator (userId, goalsOf) {
  const { CHEF_MIN_RATINGS, CHEF_MIN_AVERAGE } = loaded();
  const puzzles = await Puzzle.findAll({
    attributes: ['id', 'updatedAt'],
    where: { UserId: userId, status: STATUS.PUBLISHED },
    order: [['updatedAt', 'ASC'], ['id', 'ASC']],
    raw: true
  });
  const result = { published: countMetric(puzzles.map(p => new Date(p.updatedAt)), goalsOf.published) };
  const ids = puzzles.map(p => p.id);
  if (!ids.length) {
    result.audience = { value: 0, dates: goalsOf.audience.map(() => null) };
    result.starPuzzles = { value: 0, dates: goalsOf.starPuzzles.map(() => null) };
    return result;
  }

  const othersSolves = { PuzzleId: ids, UserId: { [Op.ne]: userId } };
  const audience = await PuzzleSolve.count({ where: othersSolves });
  const audienceDates = await Promise.all(goalsOf.audience.map(async goal => {
    if (audience < goal) return null;
    const row = await PuzzleSolve.findOne({
      attributes: ['createdAt'], where: othersSolves, order: [['createdAt', 'ASC'], ['id', 'ASC']], offset: goal - 1, raw: true
    });
    return row ? new Date(row.createdAt) : null;
  }));
  result.audience = { value: audience, dates: audienceDates };

  const ratings = await PuzzleRating.findAll({
    attributes: ['PuzzleId',
      [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
      [sequelize.fn('AVG', sequelize.col('rating')), 'avg'],
      [sequelize.fn('MAX', sequelize.col('updatedAt')), 'last']],
    where: { PuzzleId: ids, UserId: { [Op.ne]: userId } },
    group: ['PuzzleId'],
    raw: true
  });
  const stars = ratings
    .filter(r => Number(r.count) >= CHEF_MIN_RATINGS && Number(r.avg) >= CHEF_MIN_AVERAGE)
    .map(r => new Date(r.last))
    .sort((a, b) => a - b);
  result.starPuzzles = countMetric(stars, goalsOf.starPuzzles);
  return result;
}

async function measureCommunity (userId, goalsOf) {
  const [ratings, upvotes] = await Promise.all([
    PuzzleRating.findAll({ attributes: ['createdAt'], where: { UserId: userId }, order: [['createdAt', 'ASC'], ['id', 'ASC']], raw: true }),
    CommentUpvote.findAll({
      attributes: ['createdAt'],
      where: { UserId: { [Op.ne]: userId } },
      include: [{ model: Comment, attributes: [], where: { UserId: userId } }],
      order: [['createdAt', 'ASC'], ['id', 'ASC']],
      raw: true
    })
  ]);
  return {
    ratings: countMetric(ratings.map(r => new Date(r.createdAt)), goalsOf.ratings),
    upvotes: countMetric(upvotes.map(r => new Date(r.createdAt)), goalsOf.upvotes)
  };
}

/**
 * Finished tutorial paths: a path counts once every lesson of its type (the
 * keys in backend/tutorials/<type>.json) is done; its date is the last one.
 * @param {{ lessonKey: string, doneAt: Date }[]} done
 * @param {Record<string, string[]>} pathKeys type → lesson keys
 */
function learnMetrics (done, pathKeys, goalsOf) {
  const doneAt = new Map(done.map(d => [d.lessonKey, new Date(d.doneAt)]));
  const finished = [];
  for (const keys of Object.values(pathKeys)) {
    if (!keys.length || !keys.every(key => doneAt.has(key))) continue;
    finished.push(new Date(Math.max(...keys.map(key => doneAt.get(key).getTime()))));
  }
  finished.sort((a, b) => a - b);
  return { tutorialPaths: countMetric(finished, goalsOf.tutorialPaths) };
}

async function measureLearn (userId, goalsOf) {
  const { tutorialKeys } = require('./tutorials');
  let done = [];
  try {
    done = await TutorialProgress.findAll({ attributes: ['lessonKey', 'doneAt'], where: { UserId: userId }, raw: true });
  } catch (err) {
    // Older migrations (20261128-02, 20261129-02) backfill before
    // migration 20261206-01 has created the table.
    if (!/no such table|doesn't exist/i.test(String(err && err.message))) throw err;
  }
  return learnMetrics(done, tutorialKeys(), goalsOf);
}

const MEASURE = { play: measurePlay, creator: measureCreator, community: measureCommunity, learn: measureLearn };

/** The user's metrics for the given groups: metric → { value, dates }. */
async function measure (userId, groups = ALL_GROUPS) {
  const goalsOf = goalsByMetric();
  const parts = await Promise.all(groups.map(group => MEASURE[group](userId, goalsOf)));
  return Object.assign({}, ...parts);
}

// ---------------------------------------------------------------------------
// Awarding
// ---------------------------------------------------------------------------

/** Rows for the tiers `metrics` reach that are not in `existing` yet. */
function newTiers (userId, metrics, existing, now = new Date()) {
  const { ACHIEVEMENTS, tierFor } = loaded();
  const have = new Set(existing.map(r => `${r.key}:${r.tier}`));
  const rows = [];
  for (const a of ACHIEVEMENTS) {
    const m = metrics[a.metric];
    if (!m) continue;
    const tier = tierFor(a, m.value);
    for (let t = 1; t <= tier; t++) {
      if (have.has(`${a.key}:${t}`)) continue;
      const at = m.dates[t - 1];
      rows.push({ UserId: userId, key: a.key, tier: t, reachedAt: at && at <= now ? at : now });
    }
  }
  return rows;
}

/**
 * Measures the user and stores newly reached tiers.
 * @param {number} userId
 * @param {('play'|'creator'|'community'|'learn')[]} [groups]
 * @returns {Promise<{ key: string, tier: number, reachedAt: Date }[]>} the new tiers
 */
async function award (userId, groups = ALL_GROUPS) {
  await ready;
  if (!userId) return [];
  const [metrics, existing] = await Promise.all([
    measure(userId, groups),
    UserAchievement.findAll({ attributes: ['key', 'tier'], where: { UserId: userId }, raw: true })
  ]);
  const rows = newTiers(userId, metrics, existing);
  if (rows.length) {
    // A parallel request may have added the same tier; the unique index
    // keeps one.
    await UserAchievement.bulkCreate(rows, { ignoreDuplicates: true });
  }
  return rows.map(({ key, tier, reachedAt }) => ({ key, tier, reachedAt }));
}

/**
 * award() for several users, never throwing: achievements must not break
 * the solve, rating, review or upvote that triggered them.
 * @param {[number | null | undefined, ('play'|'creator'|'community'|'learn')[]][]} targets
 */
async function awardSafely (targets) {
  try {
    const seen = new Set();
    for (const [userId, groups] of targets) {
      const id = Number(userId);
      if (!id) continue;
      const key = `${id}:${groups.join()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await award(id, groups);
    }
  } catch (err) {
    console.error('[achievements] award failed:', err);
  }
}

/** award() for every user, oldest first; returns how many tiers were added. */
async function backfill ({ logger } = {}) {
  await ready;
  const users = await User.findAll({ attributes: ['id'], order: [['id', 'ASC']], raw: true });
  let added = 0;
  for (const { id } of users) {
    added += (await award(id)).length;
  }
  if (logger && users.length) logger.info?.(`[achievements] backfill: ${added} tier(s) for ${users.length} user(s)`);
  return added;
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

/** Highest tier per badge key from tier rows. */
function highestTiers (rows) {
  const tiers = {};
  for (const r of rows) tiers[r.key] = Math.max(tiers[r.key] || 0, Number(r.tier));
  return tiers;
}

/**
 * Level and XP from tier rows, the number of solves and the story XP
 * (cases: riddles, solved cases, stars; utils/story.js xpOf).
 */
function levelFrom (rows, solved, fromStory = 0) {
  const { tierXp, levelOf, SOLVE_XP } = loaded();
  const fromTiers = tierXp(highestTiers(rows));
  const fromSolves = solved * SOLVE_XP;
  return { ...levelOf(fromTiers + fromSolves + fromStory), fromTiers, fromSolves, fromStory };
}

/** XP from the story mode ("Fälle") of a user. */
async function storyXp (userId) {
  const story = require('./story');
  const rows = await StoryProgress.findAll({ attributes: ['caseKey', 'state', 'solvedAt', 'stars'], where: { UserId: userId }, raw: true });
  let xp = 0;
  for (const row of rows) {
    const found = story.loadCase(row.caseKey);
    if (!found) continue;
    const parse = value => (typeof value === 'string' ? JSON.parse(value) : value);
    xp += story.xpOf(found, { state: story.cleanState(found, parse(row.state)), solvedAt: row.solvedAt, stars: parse(row.stars) });
  }
  return xp;
}

/** Level of a user (for the public profile header). */
async function levelOfUser (userId) {
  await ready;
  const [rows, solved, fromStory] = await Promise.all([
    UserAchievement.findAll({ attributes: ['key', 'tier'], where: { UserId: userId }, raw: true }),
    PuzzleSolve.count({ where: { UserId: userId } }),
    storyXp(userId)
  ]);
  return levelFrom(rows, solved, fromStory);
}

let rarityCache = null;

/**
 * Share of players (percent) holding each tier or better:
 * { players, shares: { [key]: [bronze, silver, gold] } }. Players are users
 * with at least one solve or tier. Cached for a few minutes.
 */
async function rarity ({ fresh = false } = {}) {
  await ready;
  if (!fresh && rarityCache && Date.now() - rarityCache.at < RARITY_TTL_MS) return rarityCache.value;
  const q = name => sequelize.getQueryInterface().quoteIdentifier(name);
  const [[{ players }]] = await sequelize.query(
    `SELECT COUNT(*) AS ${q('players')} FROM ${q('Users')} AS ${q('u')} WHERE ` +
    `EXISTS (SELECT 1 FROM ${q('PuzzleSolves')} AS ${q('s')} WHERE ${q('s')}.${q('UserId')} = ${q('u')}.${q('id')}) OR ` +
    `EXISTS (SELECT 1 FROM ${q('UserAchievements')} AS ${q('a')} WHERE ${q('a')}.${q('UserId')} = ${q('u')}.${q('id')})`
  );
  const counts = await UserAchievement.findAll({
    attributes: ['key', 'tier', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
    group: ['key', 'tier'],
    raw: true
  });
  const total = Number(players) || 0;
  const shares = Object.fromEntries(loaded().ACHIEVEMENTS.map(a => [a.key, [0, 0, 0]]));
  for (const row of counts) {
    if (shares[row.key] && row.tier >= 1 && row.tier <= 3 && total) {
      shares[row.key][row.tier - 1] = Math.min(100, (Number(row.count) / total) * 100);
    }
  }
  const value = { players: total, shares };
  rarityCache = { at: Date.now(), value };
  return value;
}

const clearRarityCache = () => { rarityCache = null; };

/**
 * Everything the Erfolge tab needs about a user:
 * { level, badges: [{ key, tier, value, reachedAt: [3] }], rarity, earned, total }
 */
async function summary (userId) {
  await ready;
  const { ACHIEVEMENTS } = loaded();
  const [metrics, rows, share, fromStory] = await Promise.all([
    measure(userId),
    UserAchievement.findAll({ attributes: ['key', 'tier', 'reachedAt'], where: { UserId: userId }, raw: true }),
    rarity(),
    storyXp(userId)
  ]);
  const tiers = highestTiers(rows);
  const badges = ACHIEVEMENTS.map(a => {
    const reachedAt = [1, 2, 3].map(t => {
      const row = rows.find(r => r.key === a.key && Number(r.tier) === t);
      return row ? new Date(row.reachedAt).toISOString() : null;
    });
    return { key: a.key, tier: tiers[a.key] || 0, value: metrics[a.metric]?.value ?? null, reachedAt };
  });
  return {
    level: levelFrom(rows, metrics.solved.value, fromStory),
    badges,
    rarity: share,
    earned: rows.length,
    total: ACHIEVEMENTS.length * 3
  };
}

/** Badge keys with at least one tier, and titles unlocked by Gold tiers. */
async function unlocked (userId) {
  await ready;
  const rows = await UserAchievement.findAll({ attributes: ['key', 'tier'], where: { UserId: userId }, raw: true });
  const tiers = highestTiers(rows);
  const keys = Object.keys(tiers);
  const titles = loaded().ACHIEVEMENTS.filter(a => tiers[a.key] === 3).map(a => a.title);
  return { keys, titles };
}

/** The newest tiers of a user, for the activity feed. */
async function recentTiers (userId, limit) {
  await ready;
  const { achievementByKey } = loaded();
  const rows = await UserAchievement.findAll({
    attributes: ['key', 'tier', 'reachedAt'],
    where: { UserId: userId },
    order: [['reachedAt', 'DESC'], ['tier', 'DESC']],
    limit,
    raw: true
  });
  return rows.filter(r => achievementByKey(r.key)).map(r => ({
    key: r.key,
    tier: Number(r.tier),
    at: new Date(r.reachedAt).toISOString(),
    xp: achievementByKey(r.key).xp[r.tier - 1]
  }));
}

module.exports = {
  ready,
  GROUPS,
  award,
  awardSafely,
  backfill,
  measure,
  summary,
  rarity,
  clearRarityCache,
  unlocked,
  levelOfUser,
  storyXp,
  recentTiers,
  // Exported for tests.
  playMetrics,
  learnMetrics,
  newTiers
};
