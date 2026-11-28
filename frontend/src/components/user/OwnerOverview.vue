<template>
  <p v-if="dashboardError" class="ua-card error-text" role="alert">{{ dashboardError }}</p>
  <p v-else-if="!dashboard" class="ua-muted">{{ t('common.loading') }}</p>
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
              <circle cx="32" cy="32" r="26" fill="none" stroke="#ffffff" stroke-width="7" />
              <circle
                cx="32" cy="32" r="26" fill="none" :stroke="typeColor(featured.puzzle.type)" stroke-width="7"
                stroke-linecap="round" :stroke-dasharray="ringDash(featured.percent / 100)" transform="rotate(-90 32 32)"
              />
              <text x="32" y="37" text-anchor="middle" font-size="13" font-weight="800" fill="#262664">{{ featured.percent }} %</text>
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
                <router-link :to="puzzleLink(item.puzzle)" class="feed-title">{{ feedTitle(item) }}</router-link>
                {{ feedRest(item) }}
              </div>
              <div class="ua-muted small">
                {{ when(item.at) }}<template v-if="item.kind === 'solve'"> · {{ typeName(item.puzzle.type) }} {{ puzzleSize(item.puzzle) }}</template>
              </div>
            </div>
          </li>
        </ol>
        <router-link :to="{ name: 'UserStats', params: { id: userId }, hash: '#verlauf' }" class="more-link">
          {{ t('userArea.overview.activity.history') }}
        </router-link>
      </section>

      <aside class="sidebar">
        <!-- Fortschritt im Katalog -->
        <section class="ua-card">
          <h2 class="card-title">{{ t('userArea.overview.catalogue.title') }}</h2>
          <div class="catalogue">
            <div v-for="entry in catalogue" :key="entry.type" class="catalogue-row">
              <svg
                role="img" width="64" height="64" viewBox="0 0 64 64"
                :aria-label="t('userArea.overview.catalogue.aria', { type: t(`userArea.typePlural.${entry.type}`), solved: entry.solved, total: entry.total })"
              >
                <circle cx="32" cy="32" r="26" fill="none" stroke="#ece9f6" stroke-width="8" />
                <circle
                  v-if="entry.solved"
                  cx="32" cy="32" r="26" fill="none" :stroke="typeColor(entry.type)" stroke-width="8"
                  stroke-linecap="round" :stroke-dasharray="ringDash(entry.total ? entry.solved / entry.total : 0)" transform="rotate(-90 32 32)"
                />
                <text x="32" y="37" text-anchor="middle" font-size="14" font-weight="700" fill="#262664">{{ percentOf(entry) }} %</text>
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
// GET /users/me/dashboard (loaded by UserLayout). "Nächster Erfolg" comes
// with achievements in Phase 4.

import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useUserArea } from './userArea'
import { TYPE_COLORS, PUZZLE_TYPES, typeColor } from '@/puzzles/typeColors'
import { usePuzzleName } from '@/puzzles/puzzleName'
import { clearProgress } from '@/puzzles/engine/progress'
import PuzzleService from '@/services/PuzzleService'
import { useRouter } from 'vue-router'
import { clock, stars, puzzleSize, puzzleLink, relativeTime, decimal, ringDash } from './format'

const { t, locale } = useI18n()
const router = useRouter()
const name = usePuzzleName()
const { user, dashboard, dashboardError } = useUserArea()

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
const ICONS = { solve: '✓', rating: '★', comment: '“', ownSolved: '◆' }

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
const typePill = type => ({ background: TYPE_COLORS[type].soft, color: '#262664' })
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

const iconColor = item => (item.kind === 'rating' ? '#7a5200' : item.kind === 'ownSolved' ? '#1f7a4d' : typeColor(item.puzzle.type) === '#f2b544' ? '#7a5200' : typeColor(item.puzzle.type))

function feedTitle (item) {
  const n = name(item.puzzle)
  if (item.kind === 'solve') return t('userArea.overview.activity.solve', { name: n })
  if (item.kind === 'rating') return t('userArea.overview.activity.rating', { name: n })
  if (item.kind === 'comment') return t('userArea.overview.activity.comment', { name: n })
  return t('userArea.overview.activity.ownSolved', { name: n })
}

function feedRest (item) {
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

.section-title { margin: 0; font-size: 22px; font-weight: 800; color: ua.$ua-navy; }
.card-title { margin: 0 0 14px !important; font-size: 18px !important; font-weight: 700 !important; }
.small { font-size: 13px; }
.strong { font-weight: 700; }
.error-text { color: ua.$ua-danger; }

.link-button {
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  color: ua.$ua-purple;
  background: none;
  border: none;
  padding: 8px 0;
  cursor: pointer;

  &:hover { color: ua.$ua-navy; }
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
.stars-pill { background: #fdf1d6; color: #7a5200; }
.featured-name { margin: 0; font-size: 26px; font-weight: 800; color: ua.$ua-navy; overflow-wrap: anywhere; }

.progress-text {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 14px;
  margin-bottom: 6px;
}

.bar-track { height: 10px; background: #ece9f6; border-radius: 999px; overflow: hidden; }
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

.kpi-label { font-size: 14px; font-weight: 600; color: ua.$ua-muted; }
.kpi-value { font-size: 34px; font-weight: 800; line-height: 1.1; }
.kpi-sub { font-size: 14px; font-weight: 600; }
.is-good { color: #1f7a4d; }

.week-days { display: flex; gap: 5px; margin-top: 2px; }

.week-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 11px;
  font-weight: 700;
  color: ua.$ua-muted;
}

.day-box {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  box-sizing: border-box;
  border: 2px solid #d6d1ea;
  background: #fff;

  &.solved { background: ua.$ua-purple; border-color: ua.$ua-purple; }
  &.future { border-style: dashed; }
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
  border-top: 1px solid #efedf7;
  align-items: flex-start;
}

.feed-icon {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: ua.$ua-bg;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 15px;
}

.feed-text { flex-grow: 1; min-width: 0; font-size: 15px; overflow-wrap: anywhere; }
.feed-title { font-weight: 700; color: ua.$ua-navy; text-decoration: none; }
.feed-title:hover { text-decoration: underline; }
.more-link { display: inline-block; margin-top: 8px; font-weight: 700; font-size: 14px; }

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
  color: ua.$ua-navy;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid #efedf7;
  min-height: 44px;

  &:hover { border-color: ua.$ua-border-strong; color: ua.$ua-navy; }
}

.rec-text { flex-grow: 1; min-width: 0; display: flex; flex-direction: column; font-size: 15px; }
.rating { font-size: 13px; font-weight: 700; color: #7a5200; white-space: nowrap; }
</style>
