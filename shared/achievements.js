// Achievements, XP and levels (user area Phase 4, docs/USER_AREA_PLAN.md).
// Shared by backend (utils/achievements.js measures and awards them) and
// frontend (Erfolge tab). Names and texts are in the i18n files under
// userArea.achievements.badges.<key>; this file only holds the rules.
//
// Each badge has three tiers (Bronze, Silber, Gold) with a goal and the XP
// it gives. `metric` names the number the backend measures for the user;
// `lowerIsBetter` badges would be times in seconds (reached when the best
// time is below the goal; none at the moment). A tier, once reached, is kept even if the number later
// drops (owner decision 2026-11-28). Each Gold tier unlocks a title
// (`title`, also listed in userSettings.json `titles`).
//
// XP = XP of every reached tier + SOLVE_XP per solved puzzle (first solve).

/** @typedef {'solve'|'streak'|'difficulty'|'variety'|'creator'|'community'} AchievementCategory */

/**
 * @typedef {object} Achievement
 * @property {string} key
 * @property {AchievementCategory} category
 * @property {string} metric
 * @property {[number, number, number]} goals
 * @property {[number, number, number]} xp
 * @property {boolean} [lowerIsBetter]
 * @property {string} title
 */

export const TIERS = ['bronze', 'silver', 'gold']

export const CATEGORIES = ['solve', 'streak', 'difficulty', 'variety', 'creator', 'community']

/** @type {Achievement[]} */
export const ACHIEVEMENTS = [
  // Solved puzzles of every type.
  { key: 'solved', category: 'solve', metric: 'solved', goals: [10, 100, 500], xp: [20, 100, 300], title: 'puzzlePro' },
  // Longest run of days in a row with a solve (Europe/Berlin days).
  { key: 'streak', category: 'streak', metric: 'longestStreak', goals: [7, 30, 100], xp: [50, 200, 500], title: 'tireless' },
  // Days with at least one solve.
  { key: 'days', category: 'streak', metric: 'solveDays', goals: [30, 150, 365], xp: [30, 120, 300], title: 'oldHand' },
  // Solved puzzles by difficulty (Puzzles.difficulty 1–5, as the puzzle
  // lists label them: ★1–2 leicht, ★3 mittel, ★4–5 schwer). They replaced the
  // three best-time badges on 2026-11-29 (owner decision: counts, not speed).
  { key: 'easy', category: 'difficulty', metric: 'easySolved', goals: [10, 50, 200], xp: [20, 80, 200], title: 'warmUp' },
  { key: 'medium', category: 'difficulty', metric: 'mediumSolved', goals: [10, 50, 150], xp: [30, 100, 250], title: 'brainAthlete' },
  { key: 'hard', category: 'difficulty', metric: 'hardSolved', goals: [5, 25, 100], xp: [40, 150, 400], title: 'toughNut' },
  // Different (type, difficulty) pairs solved: 3 types × 5 levels = 15.
  { key: 'ladder', category: 'difficulty', metric: 'difficultySteps', goals: [5, 10, 15], xp: [30, 100, 300], title: 'summitClimber' },
  // Days on which all three types were solved.
  { key: 'tri', category: 'variety', metric: 'triDays', goals: [1, 10, 50], xp: [40, 120, 300], title: 'allRounder' },
  // Largest nonogram solved: the shorter side of the biggest one.
  { key: 'big', category: 'variety', metric: 'largestNonogram', goals: [15, 20, 25], xp: [30, 100, 250], title: 'bigPicture' },
  // Solved ★★★★★ logic puzzles.
  { key: 'master', category: 'variety', metric: 'logical5Solved', goals: [1, 10, 25], xp: [50, 150, 400], title: 'logicMaster' },
  // Tutorial paths ("Lernen") finished: every lesson of a type done.
  { key: 'graduate', category: 'variety', metric: 'tutorialPaths', goals: [1, 2, 3], xp: [30, 60, 120], title: 'learnPro' },
  // Own puzzles that passed the review.
  { key: 'author', category: 'creator', metric: 'published', goals: [1, 10, 25], xp: [100, 250, 500], title: 'puzzlesmith' },
  // Solves of own puzzles by other players.
  { key: 'audience', category: 'creator', metric: 'audience', goals: [100, 1000, 10000], xp: [100, 300, 800], title: 'crowdFavourite' },
  // Own puzzles with an average of 4.5 stars or more (from at least
  // CHEF_MIN_RATINGS ratings by other players).
  { key: 'chef', category: 'creator', metric: 'starPuzzles', goals: [1, 5, 10], xp: [100, 250, 500], title: 'starChef' },
  // Ratings given.
  { key: 'critic', category: 'community', metric: 'ratings', goals: [10, 50, 200], xp: [20, 60, 150], title: 'headCritic' },
  // Upvotes by others on own comments.
  { key: 'tip', category: 'community', metric: 'upvotes', goals: [5, 25, 100], xp: [20, 80, 200], title: 'adviser' }
]

export const SOLVE_XP = 5
export const CHEF_MIN_RATINGS = 5
export const CHEF_MIN_AVERAGE = 4.5
/** A tier held by fewer than this share of players (percent) is "Selten". */
export const RARE_PERCENT = 5

export const ACHIEVEMENT_KEYS = ACHIEVEMENTS.map(a => a.key)

/** @param {string} key */
export const achievementByKey = key => ACHIEVEMENTS.find(a => a.key === key) || null

/** Title key → badge key whose Gold tier unlocks it. */
export const TITLE_SOURCES = Object.fromEntries(ACHIEVEMENTS.map(a => [a.title, a.key]))

/**
 * Highest tier (0 = none, 1–3) a value reaches.
 * @param {Achievement} achievement
 * @param {number | null} value
 */
export function tierFor (achievement, value) {
  if (value == null) return 0
  let tier = 0
  achievement.goals.forEach((goal, i) => {
    if (achievement.lowerIsBetter ? value > 0 && value < goal : value >= goal) tier = i + 1
  })
  return tier
}

/** Total XP needed to reach `level` (level 1 = 0 XP; each step costs 100 + 20·(L−1)). */
export const xpForLevel = level => 100 * (level - 1) + 10 * (level - 1) * (level - 2)

/**
 * Level for a total XP.
 * @param {number} xp
 * @returns {{ level: number, xp: number, levelStart: number, nextLevel: number }}
 */
export function levelOf (xp) {
  let level = 1
  while (xpForLevel(level + 1) <= xp) level++
  return { level, xp, levelStart: xpForLevel(level), nextLevel: xpForLevel(level + 1) }
}

/** XP of reached tiers: `tiers` maps badge key → highest tier (0–3). */
export function tierXp (tiers) {
  let total = 0
  for (const a of ACHIEVEMENTS) {
    const tier = tiers[a.key] || 0
    for (let i = 0; i < tier; i++) total += a.xp[i]
  }
  return total
}
