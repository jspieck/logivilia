// Tiers of the open-ended difficulty score (shared/puzzles/difficultyScore.js)
// for the overview tables. The first four end where the difficulty 1-4 ends,
// so a tier and a suggested difficulty never contradict each other;
// "extreme" is for what goes far beyond the start of difficulty 5.
import { LEVEL_BOUNDS } from '@shared/puzzles/difficultyScore.js'

export const SCORE_TIERS = [
  { key: 'veryEasy', below: LEVEL_BOUNDS[0] },
  { key: 'easy', below: LEVEL_BOUNDS[1] },
  { key: 'medium', below: LEVEL_BOUNDS[2] },
  { key: 'hard', below: LEVEL_BOUNDS[3] },
  { key: 'veryHard', below: 10000 },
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
