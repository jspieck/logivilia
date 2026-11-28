// Display helpers for achievements (Erfolge tab, Übersicht, header, feed).
// The rules come from shared/achievements.js, the numbers from
// GET /users/:id/achievements; texts are under userArea.achievements.*.

import { useI18n } from 'vue-i18n'
import { ACHIEVEMENTS, TIERS, RARE_PERCENT, achievementByKey } from '@shared/achievements.js'
import { clock, decimal } from './format'

export { ACHIEVEMENTS, TIERS, RARE_PERCENT, achievementByKey }

const SPEED = ['blitz', 'clock', 'sprint']

/** The goal of the tier after the reached one, or null when Gold is reached. */
export function nextGoal (def, badge) {
  return badge.tier >= 3 ? null : { tier: badge.tier + 1, goal: def.goals[badge.tier] }
}

/** Progress towards the next tier, 0 … 1 (1 when Gold is reached). */
export function progressShare (def, badge) {
  const next = nextGoal(def, badge)
  if (!next) return 1
  const value = Number(badge.value) || 0
  if (def.lowerIsBetter) return value > 0 ? Math.min(1, next.goal / value) : 0
  return Math.min(1, value / next.goal)
}

/** What is still missing for the next tier: seconds, days, solves … */
export function missing (def, badge) {
  const next = nextGoal(def, badge)
  if (!next) return 0
  const value = Number(badge.value) || 0
  // Times count when below the goal: 2:05 needs 6 seconds for "under 2:00".
  if (def.lowerIsBetter) return value > 0 ? value - next.goal + 1 : null
  return Math.max(0, next.goal - value)
}

/** The badges closest to their next tier (started, not finished), best first. */
export function closest (badges, count) {
  return badges
    .map(b => ({ badge: b, def: achievementByKey(b.key) }))
    .filter(({ badge, def }) => def && badge.tier < 3 && progressShare(def, badge) > 0)
    .sort((a, b) => progressShare(b.def, b.badge) - progressShare(a.def, a.badge) || a.def.xp[a.badge.tier] - b.def.xp[b.badge.tier])
    .slice(0, count)
}

/** A share of players in percent, as "3 %" / "0,5 %". */
export function percentText (share, locale) {
  if (share == null) return '–'
  const digits = share >= 10 || share === 0 ? 0 : 1
  return `${Number(share).toLocaleString(locale, { maximumFractionDigits: digits })} %`
}

export function useAchievementText () {
  const { t, locale } = useI18n()
  const base = key => `userArea.achievements.badges.${key}`

  const tierName = tier => (tier > 0 ? t(`userArea.achievements.tiers.${TIERS[tier - 1]}`) : t('userArea.achievements.tiers.none'))
  const name = key => t(`${base(key)}.name`)
  const desc = key => t(`${base(key)}.desc`)
  const titleName = titleKey => t(`userArea.achievements.titles.${titleKey}`)

  /** "Time" goals: minutes for long ones (40 Min.), else m:ss. */
  const timeText = seconds => (seconds >= 1200 && seconds % 60 === 0
    ? t('userArea.achievements.minutes', { count: seconds / 60 })
    : clock(seconds))

  /** "10 gelöst", "unter 3:00", "25×25" … */
  function goalText (def, index) {
    const goal = def.goals[index]
    if (def.lowerIsBetter) return t('userArea.achievements.under', { time: timeText(goal) })
    if (def.key === 'big') return `${goal}×${goal}`
    return t(`${base(def.key)}.goal`, { count: goal, n: goal.toLocaleString(locale.value) })
  }

  /** The number shown in the medal. */
  function glyph (def, badge) {
    const value = badge.value
    if (def.key === 'master') return '★5'
    if (def.key === 'chef') return decimal(4.5, locale.value)
    if (def.lowerIsBetter) return value ? clock(value) : '–'
    if (def.key === 'big') return value ? `${value}²` : '–'
    const n = Number(value) || 0
    return n >= 1000 ? new Intl.NumberFormat(locale.value, { notation: 'compact', maximumFractionDigits: 1 }).format(n) : String(n)
  }

  /** "247 / 500 gelöst bis Gold", "Bestzeit 2:05 – noch 6 Sekunden bis Gold" … */
  function progressText (def, badge) {
    const next = nextGoal(def, badge)
    if (!next) return ''
    const tier = tierName(next.tier)
    if (def.lowerIsBetter) {
      if (!badge.value) return t('userArea.achievements.noTime', { goal: goalText(def, next.tier - 1), tier })
      return t('userArea.achievements.speedProgress', { best: clock(badge.value), count: missing(def, badge), tier })
    }
    if (def.key === 'big') {
      return badge.value
        ? t('userArea.achievements.bigProgress', { have: `${badge.value}×${badge.value}`, need: `${next.goal}×${next.goal}`, tier })
        : t('userArea.achievements.bigNone', { need: `${next.goal}×${next.goal}`, tier })
    }
    return t('userArea.achievements.countProgress', {
      have: (Number(badge.value) || 0).toLocaleString(locale.value),
      need: next.goal.toLocaleString(locale.value),
      unit: t(`${base(def.key)}.unit`),
      tier
    })
  }

  /** Short "what is missing": "noch 7 Tage Serie", "noch 6 Sekunden schneller". */
  function missingText (def, badge) {
    const left = missing(def, badge)
    if (def.lowerIsBetter) return t('userArea.achievements.leftSeconds', { count: left })
    if (def.key === 'big') {
      const next = nextGoal(def, badge)
      return t('userArea.achievements.leftBig', { need: `${next.goal}×${next.goal}` })
    }
    return t(`${base(def.key)}.left`, { count: left, n: left.toLocaleString(locale.value) })
  }

  /** Under a finished badge: "Bestzeit 0:58", "größtes: 25×25", "523 gelöst". */
  function maxedText (def, badge) {
    if (def.lowerIsBetter) return t('userArea.achievements.bestTime', { time: clock(badge.value) })
    if (def.key === 'big') return t('userArea.achievements.largest', { size: `${badge.value}×${badge.value}` })
    return `${(Number(badge.value) || 0).toLocaleString(locale.value)} ${t(`${base(def.key)}.unit`)}`
  }

  return { t, locale, tierName, name, desc, titleName, goalText, glyph, progressText, missingText, maxedText, isSpeed: key => SPEED.includes(key) }
}
