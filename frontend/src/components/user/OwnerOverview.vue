<template>
  <p v-if="dashboardError" class="ua-card error-text" role="alert">{{ dashboardError }}</p>
  <LoadingBlocks v-else-if="!dashboard" :rows="[[170], [92, 92, 92, 92], [300, 300]]" />
  <div v-else class="overview">
    <!-- Weiterspielen -->
    <section aria-labelledby="continue-title" class="continue">
      <div class="section-head">
        <h2 id="continue-title" class="section-title">{{ t('userArea.overview.continueTitle') }}</h2>
        <button
          v-if="games.length > 3"
          type="button"
          class="link-button"
          :aria-expanded="String(showAllGames)"
          @click="showAllGames = !showAllGames"
        >
          {{ showAllGames ? t('userArea.overview.fewerGames') : t('userArea.overview.allGames', { count: games.length }) }}
        </button>
      </div>

      <div v-if="!games.length" class="ua-card no-games">
        <p class="ua-muted">{{ t('userArea.overview.noGames') }}</p>
        <div class="browse-links">
          <router-link v-for="type in PUZZLE_TYPES" :key="type" :to="`/${type}-overview`" class="ua-btn">
            <span class="type-dot" :style="{ background: typeColor(type) }"></span>{{ t(`userArea.typePlural.${type}`) }}
          </router-link>
        </div>
      </div>

      <div v-else class="continue-row">
        <article class="ua-card featured">
          <div class="featured-visual" :style="{ background: TYPE_COLORS[featured.puzzle.type].soft }">
            <div
              v-if="featured.preview"
              class="preview-grid"
              role="img"
              :aria-label="t('userArea.overview.previewAlt', { name: name(featured.puzzle), percent: featured.percent })"
              :style="previewStyle(featured.preview)"
            >
              <span v-for="(cell, i) in featured.preview.cells" :key="i" :style="{ background: previewColor(featured.preview, cell) }"></span>
            </div>
            <svg v-else role="img" :aria-label="t('userArea.overview.percentDone', { percent: featured.percent })" width="140" height="140" viewBox="0 0 64 64">
              <circle cx="32" cy="32" r="26" fill="none" stroke-width="7" style="stroke: var(--lv-surface, #ffffff)" />
              <circle
                cx="32" cy="32" r="26" fill="none" :stroke="typeColor(featured.puzzle.type)" stroke-width="7"
                stroke-linecap="round" :stroke-dasharray="ringDash(featured.percent / 100)" transform="rotate(-90 32 32)"
              />
              <text x="32" y="37" text-anchor="middle" font-size="13" font-weight="800" style="fill: var(--lv-heading, #262664)">{{ featured.percent }} %</text>
            </svg>
          </div>
          <div class="featured-body">
            <div class="featured-meta">
              <span class="ua-pill is-small" :style="typePill(featured.puzzle.type)">
                {{ typeName(featured.puzzle.type) }}<template v-if="featured.puzzle.width"> · {{ puzzleSize(featured.puzzle) }}</template>
              </span>
              <span v-if="featured.puzzle.difficulty" class="ua-pill is-small stars-pill">{{ stars(featured.puzzle.difficulty) }}</span>
              <span class="ua-muted small">{{ t('userArea.overview.lastPlayed', { when: when(featured.updatedAt) }) }}</span>
            </div>
            <h3 class="featured-name">{{ name(featured.puzzle) }}</h3>
            <div>
              <div class="progress-text">
                <span class="ua-muted">
                  {{ t('userArea.overview.percentDone', { percent: featured.percent }) }}<template v-if="featured.elapsed"> · {{ t('userArea.overview.played', { time: clock(featured.elapsed) }) }}</template>
                </span>
                <span v-if="featured.categoryBest" class="ua-muted">
                  {{ t('userArea.overview.categoryBest', { category: categoryName(featured.puzzle), time: clock(featured.categoryBest) }) }}
                </span>
              </div>
              <div class="bar-track"><div class="bar-fill" :style="{ width: `${featured.percent}%`, background: typeColor(featured.puzzle.type) }"></div></div>
            </div>
            <div class="actions">
              <router-link :to="puzzleLink(featured.puzzle)" class="ua-btn is-primary">{{ t('userArea.overview.continue') }}</router-link>
              <button type="button" class="ua-btn" :disabled="restarting" @click="restart(featured)">{{ t('userArea.overview.restart') }}</button>
            </div>
          </div>
        </article>

        <div v-if="others.length" class="small-games">
          <article v-for="game in others" :key="game.puzzle.id" class="ua-card small-game">
            <span class="percent-badge" :style="{ background: TYPE_COLORS[game.puzzle.type].soft }">{{ game.percent }} %</span>
            <div class="small-game-text">
              <div class="ua-muted small strong">
                <span class="type-dot" :style="{ background: typeColor(game.puzzle.type) }"></span>{{ typeName(game.puzzle.type) }}<template v-if="puzzleSize(game.puzzle)"> · {{ puzzleSize(game.puzzle) }}</template>
              </div>
              <div class="small-game-name">{{ name(game.puzzle) }}</div>
              <div class="ua-muted small">{{ when(game.updatedAt) }}</div>
            </div>
            <router-link :to="puzzleLink(game.puzzle)" class="ua-btn" :aria-label="t('userArea.overview.continueAria', { name: name(game.puzzle) })">
              {{ t('userArea.overview.continueShort') }}
            </router-link>
          </article>
        </div>
      </div>
    </section>

    <!-- Kennzahlen -->
    <section :aria-label="t('userArea.overview.kpis.label')" class="kpis">
      <div class="ua-card kpi">
        <span class="kpi-label">{{ t('userArea.overview.kpis.solved') }}</span>
        <span class="kpi-value">{{ kpis.solved }}</span>
        <span v-if="kpis.solvedThisWeek" class="kpi-sub is-good">{{ t('userArea.overview.kpis.solvedWeek', { count: kpis.solvedThisWeek }) }}</span>
        <span v-else class="kpi-sub ua-muted">{{ t('userArea.overview.kpis.solvedWeekNone') }}</span>
      </div>
      <div class="ua-card kpi">
        <span class="kpi-label">{{ t('userArea.overview.kpis.streak') }}</span>
        <span class="kpi-value">{{ t('userArea.overview.kpis.streakDays', { count: streak.current }) }}</span>
        <div class="week-days" role="img" :aria-label="t('userArea.overview.kpis.weekAria', { count: streak.week.filter(Boolean).length })">
          <span v-for="(solved, i) in streak.week" :key="i" class="week-day">
            <span class="day-box" :class="{ solved, future: i > todayIndex }"></span>{{ t(`userArea.stats.weekdays.${DAYS[i]}`) }}
          </span>
        </div>
      </div>
      <div class="ua-card kpi">
        <span class="kpi-label">{{ t('userArea.overview.kpis.average') }}</span>
        <span class="kpi-value">{{ clock(kpis.averageSeconds) }}</span>
        <span class="kpi-sub" :class="averageTrend.good ? 'is-good' : 'ua-muted'">{{ averageTrend.text }}</span>
      </div>
      <div class="ua-card kpi">
        <span class="kpi-label">{{ t('userArea.overview.kpis.rank') }}</span>
        <span class="kpi-value">{{ kpis.bestRank ? `#${kpis.bestRank.rank}` : '–' }}</span>
        <span class="kpi-sub ua-muted">{{ kpis.bestRank ? t(`userArea.typePlural.${kpis.bestRank.type}`) : t('userArea.overview.kpis.rankNone') }}</span>
      </div>
    </section>

    <div class="lower">
      <!-- Letzte Aktivitäten -->
      <section class="ua-card activity">
        <div class="section-head">
          <h2>{{ t('userArea.overview.activity.title') }}</h2>
          <span class="ua-muted small">{{ weekSummary }}</span>
        </div>
        <p v-if="!activity.items.length" class="ua-muted">{{ t('userArea.overview.activity.empty') }}</p>
        <ol v-else class="feed">
          <li v-for="(item, i) in activity.items" :key="i" class="feed-item">
            <span class="feed-icon" aria-hidden="true" :style="{ color: iconColor(item) }">{{ ICONS[item.kind] }}</span>
            <div class="feed-text">
              <div>
                <router-link :to="feedLink(item)" class="feed-title">{{ feedTitle(item) }}</router-link>
                {{ feedRest(item) }}
              </div>
              <div class="ua-muted small">
                {{ when(item.at) }}<template v-if="item.kind === 'solve'"> · {{ typeName(item.puzzle.type) }} {{ puzzleSize(item.puzzle) }}</template>
              </div>
            </div>
            <span v-if="item.kind === 'achievement'" class="ua-tier-pill feed-badge" :class="`ua-tier-${item.tier}`">
              {{ t('userArea.overview.activity.achievementBadge', { tier: ach.tierName(item.tier), xp: item.xp }) }}
            </span>
          </li>
        </ol>
        <router-link v-if="activity.items.length" :to="{ name: 'UserStats', params: { id: userId }, hash: '#verlauf' }" class="more-link">
          {{ t('userArea.overview.activity.history') }}
        </router-link>
      </section>

      <aside class="sidebar">
        <!-- Nächster Erfolg -->
        <section v-if="nextBadge" class="ua-card next-card">
          <h2 class="card-title">{{ t('userArea.overview.next.title') }}</h2>
          <div class="next-row">
            <span class="ua-medal is-medium" :class="`ua-tier-${nextBadge.badge.tier}`" aria-hidden="true">{{ ach.glyph(nextBadge.def, nextBadge.badge) }}</span>
            <div>
              <div class="strong next-name">{{ t('userArea.achievements.toTier', { name: ach.name(nextBadge.def.key), tier: ach.tierName(nextBadge.badge.tier + 1) }) }}</div>
              <div class="next-sub">{{ ach.goalText(nextBadge.def, nextBadge.badge.tier) }} · {{ ach.missingText(nextBadge.def, nextBadge.badge) }}</div>
            </div>
          </div>
          <div class="next-track" role="progressbar" :aria-label="t('userArea.overview.next.title')" :aria-valuenow="Math.round(nextShare * 100)" aria-valuemin="0" aria-valuemax="100">
            <div class="next-fill" :style="{ width: `${nextShare * 100}%` }"></div>
          </div>
          <div class="next-sub next-foot">
            +{{ nextBadge.def.xp[nextBadge.badge.tier] }} XP<template v-if="nextRarity != null"> · {{ nextRarity > 0
              ? t('userArea.overview.next.rarity', { share: percentText(nextRarity, locale), tier: ach.tierName(nextBadge.badge.tier + 1) })
              : t('userArea.overview.next.nobody', { tier: ach.tierName(nextBadge.badge.tier + 1) }) }}</template>
          </div>
          <router-link :to="{ name: 'UserAchievements', params: { id: userId } }" class="next-link">{{ t('userArea.overview.next.all') }}</router-link>
        </section>

        <!-- Fortschritt im Katalog -->
        <section class="ua-card">
          <h2 class="card-title">{{ t('userArea.overview.catalogue.title') }}</h2>
          <div class="catalogue">
            <div v-for="entry in catalogue" :key="entry.type" class="catalogue-row">
              <svg
                role="img" width="64" height="64" viewBox="0 0 64 64"
                :aria-label="t('userArea.overview.catalogue.aria', { type: t(`userArea.typePlural.${entry.type}`), solved: entry.solved, total: entry.total })"
              >
                <circle cx="32" cy="32" r="26" fill="none" stroke-width="8" style="stroke: var(--lv-surface-3, #ece9f6)" />
                <circle
                  v-if="entry.solved"
                  cx="32" cy="32" r="26" fill="none" :stroke="typeColor(entry.type)" stroke-width="8"
                  stroke-linecap="round" :stroke-dasharray="ringDash(entry.total ? entry.solved / entry.total : 0)" transform="rotate(-90 32 32)"
                />
                <text x="32" y="37" text-anchor="middle" font-size="14" font-weight="700" style="fill: var(--lv-heading, #262664)">{{ percentOf(entry) }} %</text>
              </svg>
              <div>
                <div class="strong">{{ t(`userArea.typePlural.${entry.type}`) }}</div>
                <div class="ua-muted">{{ t('userArea.overview.catalogue.solvedOf', { solved: entry.solved, total: entry.total }) }}</div>
                <div v-if="entry.hardest" class="ua-muted small">{{ t('userArea.overview.catalogue.hardest', { stars: stars(entry.hardest) }) }}</div>
                <div v-else-if="entry.largest" class="ua-muted small">
                  {{ t('userArea.overview.catalogue.largest', { size: `${entry.largest.width}×${entry.largest.height}` }) }}
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Für dich empfohlen -->
        <section class="ua-card">
          <h2 class="card-title">{{ t('userArea.overview.recs.title') }}</h2>
          <p class="ua-muted small recs-intro">
            {{ recommendations.difficulty ? t('userArea.overview.recs.byDifficulty') : t('userArea.overview.recs.popular') }}
          </p>
          <p v-if="!recommendations.items.length" class="ua-muted">{{ t('userArea.overview.recs.none') }}</p>
          <ul v-else class="recs">
            <li v-for="rec in recommendations.items" :key="rec.puzzle.id">
              <router-link :to="puzzleLink(rec.puzzle)" class="rec">
                <span class="type-dot" :style="{ background: typeColor(rec.puzzle.type) }"></span>
                <span class="rec-text">
                  <span class="strong">{{ name(rec.puzzle) }}</span>
                  <span class="ua-muted small">
                    {{ typeName(rec.puzzle.type) }}<template v-if="puzzleSize(rec.puzzle)"> · {{ puzzleSize(rec.puzzle) }}</template><template v-if="rec.solves"> · {{ t('userArea.overview.recs.solves', { count: rec.solves }) }}</template>
                  </span>
                </span>
                <span v-if="rec.avgRating" class="rating">★ {{ decimal(rec.avgRating, locale) }}</span>
              </router-link>
            </li>
          </ul>
        </section>
      </aside>
    </div>
  </div>
</template>

<script setup>
// The owner's Übersicht (design: Main artboard): saved games, four key
// figures, recent activity, catalogue progress and recommendations, all from
// GET /users/me/dashboard (loaded by UserLayout). "Nächster Erfolg" is the
// badge closest to its next tier (GET /users/:id/achievements, also loaded by
// UserLayout); the feed includes newly reached tiers.

import { ref, computed } from 'vue'
import LoadingBlocks from './LoadingBlocks.vue'
import { useI18n } from 'vue-i18n'
import { useUserArea } from './userArea'
import { TYPE_COLORS, PUZZLE_TYPES, typeColor } from '@/puzzles/typeColors'
import { usePuzzleName } from '@/puzzles/puzzleName'
import { clearProgress } from '@/puzzles/engine/progress'
import PuzzleService from '@/services/PuzzleService'
import { useRouter } from 'vue-router'
import { clock, stars, puzzleSize, puzzleLink, relativeTime, decimal, ringDash } from './format'
import { useAchievementText, achievementByKey, closest, progressShare, percentText } from './achievementText'

const { t, locale } = useI18n()
const router = useRouter()
const name = usePuzzleName()
const { user, dashboard, dashboardError, achievements } = useUserArea()
const ach = useAchievementText()

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
const ICONS = { solve: '✓', rating: '★', comment: '“', ownSolved: '◆', achievement: '✦' }

// The badge closest to its next tier; without any progress the first
// unfinished one (Rätselfreund for a new player).
const nextBadge = computed(() => {
  const list = achievements.value?.badges
  if (!list) return null
  const best = closest(list, 1)[0]
  if (best) return best
  const open = list.find(b => b.tier < 3 && achievementByKey(b.key))
  return open ? { badge: open, def: achievementByKey(open.key) } : null
})
const nextShare = computed(() => (nextBadge.value ? progressShare(nextBadge.value.def, nextBadge.value.badge) : 0))
const nextRarity = computed(() => {
  const n = nextBadge.value
  const rarity = achievements.value?.rarity
  return n && rarity?.players ? rarity.shares?.[n.badge.key]?.[n.badge.tier] ?? null : null
})

const userId = computed(() => user.value.id)
const games = computed(() => dashboard.value.savedGames)
const featured = computed(() => games.value[0])
const showAllGames = ref(false)
const others = computed(() => games.value.slice(1, showAllGames.value ? undefined : 3))
const kpis = computed(() => dashboard.value.kpis)
const streak = computed(() => dashboard.value.streak)
const activity = computed(() => dashboard.value.activity)
const catalogue = computed(() => dashboard.value.catalogue)
const recommendations = computed(() => dashboard.value.recommendations)
// Monday = 0; days after today are drawn as still open.
const todayIndex = computed(() => (new Date().getDay() + 6) % 7)

const typeName = type => t(`creator.type.${type}`)
const typePill = type => ({ background: TYPE_COLORS[type].soft, color: 'var(--lv-heading, #262664)' })
const when = date => relativeTime(date, locale.value)
const percentOf = entry => (entry.total ? Math.round((entry.solved / entry.total) * 100) : 0)

function categoryName (puzzle) {
  const size = Math.max(puzzle.width || 0, puzzle.height || 0)
  if (puzzle.type === 'nonogram') {
    return t(`userArea.stats.categories.nonogram-${size <= 10 ? 'small' : size <= 15 ? 'medium' : 'large'}`)
  }
  if (puzzle.type === 'logical') {
    const d = puzzle.difficulty || 0
    return t(`userArea.stats.categories.logical-${d <= 2 ? 'easy' : d <= 4 ? 'medium' : 'hard'}`)
  }
  if (puzzle.type === 'blocklog') return t('userArea.stats.categories.blocklog')
  if (puzzle.type === 'nonogram3d') return t('userArea.stats.categories.nonogram3d')
  return t('userArea.stats.categories.linelog')
}

// The saved nonogram grid: -1 undecided, 0 marked empty, k > 0 colour k.
function previewStyle (preview) {
  const cell = Math.max(4, Math.min(16, Math.floor(220 / Math.max(preview.width, preview.height))))
  return { gridTemplateColumns: `repeat(${preview.width}, ${cell}px)`, gridAutoRows: `${cell}px` }
}
// Colour k is colors[k - 1] (the last colour is the background).
const previewColor = (preview, value) => (value > 0 ? preview.colors[value - 1] || '#7957d5' : '#ffffff')

const averageTrend = computed(() => {
  const { averageThisMonth: now, averageLastMonth: before, lastMonth } = kpis.value
  if (!now || !before) return { text: t('userArea.overview.kpis.averageAll'), good: false }
  const month = new Date(lastMonth).toLocaleDateString(locale.value, { month: 'long' })
  const change = Math.round(((before - now) / before) * 100)
  if (change > 0) return { text: t('userArea.overview.kpis.faster', { percent: change, month }), good: true }
  if (change < 0) return { text: t('userArea.overview.kpis.slower', { percent: -change, month }), good: false }
  return { text: t('userArea.overview.kpis.same', { month }), good: false }
})

const weekSummary = computed(() => {
  const w = activity.value.week
  return t('userArea.overview.activity.week', {
    solved: t('userArea.overview.activity.weekSolved', { count: w.solved }),
    rated: t('userArea.overview.activity.weekRated', { count: w.rated }),
    commented: t('userArea.overview.activity.weekCommented', { count: w.commented })
  })
})

const AMBER_TEXT = 'var(--lv-warning-text, #7a5200)'
const iconColor = item => (item.kind === 'rating' || item.kind === 'achievement' ? AMBER_TEXT : item.kind === 'ownSolved' ? 'var(--lv-success-text, #1f7a4d)' : item.puzzle.type === 'linelog' ? AMBER_TEXT : typeColor(item.puzzle.type))

const feedLink = item => (item.kind === 'achievement'
  ? { name: 'UserAchievements', params: { id: userId.value } }
  : puzzleLink(item.puzzle))

function feedTitle (item) {
  if (item.kind === 'achievement') {
    return t('userArea.overview.activity.achievement', { name: ach.name(item.key), tier: ach.tierName(item.tier) })
  }
  const n = name(item.puzzle)
  if (item.kind === 'solve') return t('userArea.overview.activity.solve', { name: n })
  if (item.kind === 'rating') return t('userArea.overview.activity.rating', { name: n })
  if (item.kind === 'comment') return t('userArea.overview.activity.comment', { name: n })
  return t('userArea.overview.activity.ownSolved', { name: n })
}

function feedRest (item) {
  if (item.kind === 'achievement') {
    const def = achievementByKey(item.key)
    return def ? ach.goalText(def, item.tier - 1) : ''
  }
  if (item.kind === 'solve') return item.seconds ? t('userArea.overview.activity.solveTime', { time: clock(item.seconds) }) : ''
  if (item.kind === 'rating') return t('userArea.overview.activity.ratingRest', { count: item.rating })
  if (item.kind === 'comment') return item.text ? `– „${item.text}${item.text.length >= 80 ? '…' : ''}“` : ''
  return t('userArea.overview.activity.ownSolvedRest', { count: item.count })
}

const restarting = ref(false)
async function restart (game) {
  if (!window.confirm(t('userArea.overview.restartConfirm', { name: name(game.puzzle) }))) return
  restarting.value = true
  try {
    clearProgress(game.puzzle.type, game.puzzle.id)
    await PuzzleService.deleteProgress(game.puzzle.id)
    router.push(puzzleLink(game.puzzle))
  } catch {
    restarting.value = false
  }
}
</script>

<style lang="scss" scoped>
@use '../../styles/user-area-vars' as ua;

.overview { display: flex; flex-direction: column; gap: 24px; }

.section-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;

  h2 { margin: 0; }
}

.section-title { margin: 0; font-size: 22px; font-weight: 800; color: var(--lv-heading, #262664); }
.card-title { margin: 0 0 14px !important; font-size: 18px !important; font-weight: 700 !important; }
.small { font-size: 13px; }
.strong { font-weight: 700; }
.error-text { color: var(--lv-danger-text, #b42318); }

.link-button {
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  color: ua.$ua-purple;
  background: none;
  border: none;
  padding: 8px 0;
  cursor: pointer;

  &:hover { color: var(--lv-heading, #262664); }
}

.type-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 2px;
  margin-right: 6px;
  flex-shrink: 0;
}

// --- Weiterspielen ---------------------------------------------------------
.no-games p { margin: 0 0 12px; }
.browse-links { display: flex; flex-wrap: wrap; gap: 10px; }

.continue-row { display: flex; flex-wrap: wrap; gap: 16px; }

.featured {
  flex: 3 1 520px;
  min-width: 0;
  padding: 0;
  overflow: hidden;
  display: flex;
  flex-wrap: wrap;
}

.featured-visual {
  flex: 1 1 220px;
  padding: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.preview-grid {
  display: grid;
  gap: 2px;

  span { border-radius: 2px; }
}

.featured-body {
  flex: 2 1 280px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  justify-content: center;
}

.featured-meta { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.stars-pill { background: var(--lv-warning-soft, #fdf1d6); color: var(--lv-warning-text, #7a5200); }
.featured-name { margin: 0; font-size: 26px; font-weight: 800; color: var(--lv-heading, #262664); overflow-wrap: anywhere; }

.progress-text {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 14px;
  margin-bottom: 6px;
}

.bar-track { height: 10px; background: var(--lv-surface-3, #ece9f6); border-radius: 999px; overflow: hidden; }
.bar-fill { height: 100%; border-radius: 999px; }
.actions { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 4px; }

.small-games {
  flex: 2 1 300px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.small-game {
  padding: 16px;
  display: flex;
  gap: 14px;
  align-items: center;
  flex-grow: 1;
}

.percent-badge {
  flex-shrink: 0;
  width: 52px;
  height: 52px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 15px;
}

.small-game-text { flex-grow: 1; min-width: 0; }
.small-game-name { font-weight: 700; font-size: 16px; overflow-wrap: anywhere; }

// --- Kennzahlen --------------------------------------------------------------
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.kpi {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kpi-label { font-size: 14px; font-weight: 600; color: var(--lv-muted, #5b5f7a); }
.kpi-value { font-size: 34px; font-weight: 800; line-height: 1.1; }
.kpi-sub { font-size: 14px; font-weight: 600; }
.is-good { color: var(--lv-success-text, #1f7a4d); }

.week-days { display: flex; gap: 5px; margin-top: 2px; }

.week-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 11px;
  font-weight: 700;
  color: var(--lv-muted, #5b5f7a);
}

.day-box {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  box-sizing: border-box;
  border: 2px solid var(--lv-border-strong, #d6d1ea);
  background: var(--lv-surface, #ffffff);

  &.solved { background: ua.$ua-purple; border-color: ua.$ua-purple; }
  &.future { border-style: dashed; }
}

// Phones: two tiles per row instead of four stacked ones.
@media (max-width: 560px) {
  .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .kpi { padding: 14px; }
  .kpi-label, .kpi-sub { font-size: 13px; }
  .kpi-value { font-size: 28px; }
  .week-days { gap: 3px; }
  .week-day { font-size: 10px; }
  .day-box { width: 14px; height: 14px; border-radius: 4px; border-width: 1.5px; }
}

// --- Aktivitäten und Seitenleiste ----------------------------------------------
.lower { display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start; }
.activity { flex: 999 1 560px; min-width: 0; }

.activity .section-head h2 { font-size: 18px; font-weight: 700; }

.feed { list-style: none; margin: 0; padding: 0; }

.feed-item {
  display: flex;
  gap: 14px;
  padding: 12px 0;
  border-top: 1px solid var(--lv-border, #efedf7);
  align-items: flex-start;
}

.feed-icon {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--lv-bg, #f4f2fb);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 15px;
}

.feed-text { flex-grow: 1; min-width: 0; font-size: 15px; overflow-wrap: anywhere; }
.feed-title { font-weight: 700; color: var(--lv-heading, #262664); text-decoration: none; }
.feed-title:hover { text-decoration: underline; }
.more-link { display: inline-block; margin-top: 8px; font-weight: 700; font-size: 14px; }
.feed-badge { flex-shrink: 0; align-self: center; }

// Nächster Erfolg: a navy card in both themes, like the profile header.
.next-card {
  background: ua.$ua-navy;
  color: #fff;

  .card-title { color: #fff; }
}

[data-theme='dark'] .next-card { background: #24245a; }

.next-row { display: flex; gap: 14px; align-items: center; }
.next-name { font-size: 16px; }
.next-sub { font-size: 14px; color: #e4ddfb; }
.next-foot { font-size: 13px; margin-top: 8px; }

.next-track {
  height: 8px;
  background: rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  overflow: hidden;
  margin-top: 14px;
}

.next-fill { height: 100%; background: ua.$ua-amber; border-radius: 999px; }

.next-link {
  display: inline-block;
  margin-top: 12px;
  color: ua.$ua-amber;
  font-weight: 700;
  font-size: 14px;

  &:hover { color: #fff; }
}

.sidebar {
  flex: 1 1 320px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.catalogue { display: flex; flex-direction: column; gap: 16px; }
.catalogue-row { display: flex; gap: 14px; align-items: center; font-size: 14px; }
.catalogue-row .strong { font-size: 16px; }

.recs-intro { margin: -6px 0 12px; }
.recs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }

.rec {
  display: flex;
  gap: 10px;
  align-items: center;
  text-decoration: none;
  color: var(--lv-heading, #262664);
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--lv-border, #efedf7);
  min-height: 44px;

  &:hover { border-color: var(--lv-border-strong, #d6d1ea); color: var(--lv-heading, #262664); }
}

.rec-text { flex-grow: 1; min-width: 0; display: flex; flex-direction: column; font-size: 15px; }
.rating { font-size: 13px; font-weight: 700; color: var(--lv-warning-text, #7a5200); white-space: nowrap; }
</style>
