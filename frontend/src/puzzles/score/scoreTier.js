// Tiers of the open-ended difficulty score (shared/puzzles/difficultyScore.js)
// for the overview tables. The score grows by orders of magnitude (a 5x5
// starter about 50, a typical 15x15 a few thousand, the hardest seed puzzle
// about 47 million), so the tiers are about one order of magnitude wide.
// The bounds were read off the seed nonograms and linelogs.

export const SCORE_TIERS = [
  { key: 'veryEasy', below: 300 },
  { key: 'easy', below: 1500 },
  { key: 'medium', below: 6000 },
  { key: 'hard', below: 40000 },
  { key: 'veryHard', below: 1000000 },
  { key: 'extreme', below: Infinity }
]

/** Index (0–5) and key of a score's tier, or null for a missing score. */
export function scoreTier (score) {
  if (score == null || !Number.isFinite(Number(score))) return null
  const index = SCORE_TIERS.findIndex(tier => Number(score) < tier.below)
  return { index, key: SCORE_TIERS[index].key }
}

/** 1234 -> "1,2 Tsd.", 47628000 -> "48 Mio." (locale-aware, short). */
export function shortScore (score, locale) {
  return Number(score).toLocaleString(locale, { notation: 'compact', maximumFractionDigits: 1 })
}
