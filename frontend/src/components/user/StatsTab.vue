<template>
  <div class="stats">
    <div class="filters">
      <div role="group" :aria-label="t('userArea.stats.rangeLabel')" class="filter-group">
        <button
          v-for="r in RANGES" :key="r" type="button" class="filter"
          :aria-pressed="String(range === r)" @click="range = r"
        >{{ t(`userArea.stats.ranges.${r}`) }}</button>
      </div>
      <div role="group" :aria-label="t('userArea.stats.typeLabel')" class="filter-group">
        <button type="button" class="filter" :aria-pressed="String(type === '')" @click="type = ''">{{ t('userArea.stats.allTypes') }}</button>
        <button
          v-for="tp in PUZZLE_TYPES" :key="tp" type="button" class="filter"
          :aria-pressed="String(type === tp)" @click="type = tp"
        >{{ t(`userArea.typePlural.${tp}`) }}</button>
      </div>
    </div>

    <p v-if="error" class="ua-card error-text" role="alert">{{ error }}</p>
    <LoadingBlocks v-else-if="!stats" :rows="[[92, 92, 92, 92], [240], [200, 200]]" />

    <template v-else>
      <section :aria-label="t('userArea.stats.summaryLabel')" class="summary" :class="{ stale: loading }">
        <div class="ua-card sum-tile">
          <div class="sum-label">{{ t('userArea.stats.solved') }}</div>
          <div class="sum-value">{{ stats.summary.solved }}</div>
          <div class="ua-muted small">{{ t(`userArea.stats.solvedSub.${stats.range}`) }}</div>
        </div>
        <div class="ua-card sum-tile">
          <div class="sum-label">{{ t('userArea.stats.average') }}</div>
          <div class="sum-value">{{ clock(stats.summary.averageSeconds) }}</div>
          <div class="ua-muted small">{{ t('userArea.stats.averageSub') }}</div>
        </div>
        <div class="ua-card sum-tile">
          <div class="sum-label">{{ t('userArea.stats.fastest') }}</div>
          <div class="sum-value">{{ stats.summary.fastest ? clock(stats.summary.fastest.seconds) : '–' }}</div>
          <div v-if="stats.summary.fastest" class="ua-muted small">{{ fastestText }}</div>
        </div>
        <div class="ua-card sum-tile">
          <div class="sum-label">{{ t('userArea.stats.longestStreak') }}</div>
          <div class="sum-value">
            {{ stats.summary.longestStreak ? t('userArea.overview.kpis.streakDays', { count: stats.summary.longestStreak.days }) : '–' }}
          </div>
          <div v-if="stats.summary.longestStreak" class="ua-muted small">
            {{ streakDates }}
          </div>
        </div>
      </section>

      <section class="ua-card" :class="{ stale: loading }">
        <div class="card-head">
          <h2 class="card-title">{{ stats.perPeriod.unit === 'week' ? t('userArea.stats.perWeek') : t('userArea.stats.perMonth') }}</h2>
          <div class="legend ua-muted">
            <span v-for="tp in chartTypes" :key="tp"><span class="swatch" :style="{ background: typeColor(tp) }"></span>{{ t(`userArea.typePlural.${tp}`) }}</span>
          </div>
        </div>
        <p v-if="!stats.summary.solved" class="ua-muted">{{ t('userArea.stats.chartEmpty') }}</p>
        <template v-else>
          <div class="chart" role="list">
            <div
              v-for="bucket in stats.perPeriod.buckets" :key="bucket.start" class="bar" role="listitem"
              :title="t('userArea.stats.barTitle', { period: periodLabel(bucket.start), count: bucket.total })"
              :aria-label="t('userArea.stats.barTitle', { period: periodLabel(bucket.start), count: bucket.total })"
            >
              <div v-for="tp in chartTypes" :key="tp" class="bar-part" :style="{ height: barHeight(bucket.counts[tp]), background: typeColor(tp) }"></div>
              <div v-if="bucket.total" class="bar-total">{{ bucket.total }}</div>
            </div>
          </div>
          <div class="chart-labels" aria-hidden="true">
            <span v-for="(bucket, i) in stats.perPeriod.buckets" :key="bucket.start" class="ua-muted">
              {{ i % labelEvery === 0 ? periodLabel(bucket.start) : '' }}
            </span>
          </div>
        </template>
      </section>

      <div class="row">
        <section class="ua-card records">
          <h2 class="card-title">{{ t('userArea.stats.records.title') }}</h2>
          <p class="ua-muted small note">{{ t('userArea.stats.records.note') }}</p>
          <p v-if="!stats.records.length" class="ua-muted">{{ t('userArea.stats.records.empty') }}</p>
          <div v-else class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">{{ t('userArea.stats.records.category') }}</th>
                  <th scope="col">{{ t('userArea.stats.records.best') }}</th>
                  <th scope="col">{{ t('userArea.stats.records.average') }}</th>
                  <th scope="col">{{ t('userArea.stats.records.everyone') }}</th>
                  <th scope="col">{{ t('userArea.stats.records.set') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in stats.records" :key="r.category">
                  <td><span class="swatch" :style="{ background: typeColor(r.type) }"></span>{{ t(`userArea.stats.categories.${r.category}`) }}</td>
                  <td class="strong">{{ clock(r.best) }}</td>
                  <td>{{ clock(r.average) }}</td>
                  <td class="ua-muted">{{ clock(r.everyoneAverage) }}</td>
                  <td class="ua-muted">{{ shortDate(r.bestAt, locale) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section class="ua-card ranks">
          <h2 class="card-title">{{ t('userArea.stats.ranks.title') }}</h2>
          <div class="rank-list">
            <div v-for="tp in chartTypes" :key="tp" class="rank">
              <span class="rank-number">{{ stats.ranks[tp] ? `#${stats.ranks[tp].rank}` : '–' }}</span>
              <div>
                <div class="strong"><span class="swatch" :style="{ background: typeColor(tp) }"></span>{{ t(`userArea.typePlural.${tp}`) }}</div>
                <div class="ua-muted small">{{ rankNote(stats.ranks[tp]) }}</div>
              </div>
            </div>
          </div>
          <router-link to="/leaderboard" class="more-link">{{ t('userArea.stats.ranks.link') }}</router-link>
        </section>
      </div>

      <div class="two-cols">
        <section class="ua-card">
          <h2 class="card-title">{{ t('userArea.stats.difficulty.title') }}</h2>
          <div class="difficulty">
            <div v-for="(n, i) in stats.difficulty" :key="i" class="difficulty-row">
              <span class="stars">{{ stars(i + 1) }}</span>
              <div class="hbar-track"><div class="hbar-fill" :style="{ width: `${difficultyMax ? (n / difficultyMax) * 100 : 0}%` }"></div></div>
              <span class="strong count">{{ n }}</span>
            </div>
          </div>
          <p class="ua-muted note-bottom">
            {{ difficultyMax ? t('userArea.stats.difficulty.mostly', { stars: stars(stats.difficulty.indexOf(difficultyMax) + 1) }) : t('userArea.stats.difficulty.none') }}
          </p>
        </section>

        <section class="ua-card">
          <h2 class="card-title">{{ t('userArea.stats.when.title') }}</h2>
          <div class="weekdays">
            <div v-for="(n, i) in stats.weekdays" :key="i" class="weekday">
              <div class="weekday-bar" :style="{ height: `${weekdayMax ? Math.max(4, (n / weekdayMax) * 110) : 4}px`, background: n && n === weekdayMax ? '#7957d5' : 'var(--lv-bar-soft, #cdbff3)' }"></div>
              <span class="ua-muted small strong">{{ t(`userArea.stats.weekdays.${DAYS[i]}`) }}</span>
            </div>
          </div>
          <p class="ua-muted note-bottom">{{ favouriteText }}</p>
        </section>
      </div>
    </template>

    <section id="verlauf" ref="historySection" class="ua-card">
      <div class="card-head">
        <h2 class="card-title">{{ t('userArea.stats.history.title') }}</h2>
        <span v-if="solves" class="ua-muted small">{{ t('userArea.stats.history.entries', { count: solves.total }) }}</span>
      </div>
      <div class="history-controls">
        <label class="ua-field search">{{ t('userArea.stats.history.search') }}
          <input v-model="query" type="search" :placeholder="t('userArea.stats.history.searchPlaceholder')" />
        </label>
        <label class="ua-field">{{ t('userArea.stats.history.sort') }}
          <select v-model="sort">
            <option v-for="s in SORTS" :key="s" :value="s">{{ t(`userArea.stats.history.sorts.${s}`) }}</option>
          </select>
        </label>
      </div>
      <p v-if="solvesError" class="error-text" role="alert">{{ solvesError }}</p>
      <template v-else-if="solves">
        <div v-if="solves.items.length" class="table-wrap" :class="{ stale: solvesLoading }">
          <table>
            <thead>
              <tr>
                <th scope="col">{{ t('userArea.stats.history.puzzle') }}</th>
                <th scope="col">{{ t('userArea.stats.history.type') }}</th>
                <th scope="col">{{ t('userArea.stats.history.size') }}</th>
                <th scope="col">{{ t('userArea.stats.history.date') }}</th>
                <th scope="col">{{ t('userArea.stats.history.best') }}</th>
                <th scope="col">{{ t('userArea.stats.history.everyone') }}</th>
                <th scope="col">{{ t('userArea.stats.history.rating') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in solves.items" :key="row.puzzle.id">
                <td><router-link :to="puzzleLink(row.puzzle)" class="puzzle-link">{{ name(row.puzzle) }}</router-link></td>
                <td><span class="swatch" :style="{ background: typeColor(row.puzzle.type) }"></span>{{ t(`creator.type.${row.puzzle.type}`) }}</td>
                <td class="ua-muted">{{ puzzleSize(row.puzzle) || '–' }}</td>
                <td class="ua-muted">{{ shortDate(row.solvedAt, locale) }}</td>
                <td class="strong">
                  {{ clock(row.bestSeconds) }}
                  <span v-if="row.record" class="ua-pill is-small record">{{ t('userArea.stats.history.record') }}</span>
                </td>
                <td class="ua-muted">{{ clock(row.everyoneAverage) }}</td>
                <td class="stars">{{ row.rating ? `★ ${row.rating}` : '–' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="ua-muted">{{ query || type ? t('userArea.stats.history.noResults') : t('userArea.stats.history.empty') }}</p>

        <nav v-if="pages > 1" :aria-label="t('userArea.stats.history.pagesLabel')" class="paging">
          <span class="ua-muted small">{{ t('userArea.stats.history.page', { page, pages }) }}</span>
          <div class="page-buttons">
            <button type="button" class="ua-btn" :disabled="page <= 1" @click="page--">{{ t('userArea.stats.history.prev') }}</button>
            <button
              v-for="p in pageNumbers" :key="p" type="button" class="ua-btn page-number"
              :class="{ 'is-primary': p === page }" :aria-current="p === page ? 'page' : undefined" @click="page = p"
            >{{ p }}</button>
            <button type="button" class="ua-btn" :disabled="page >= pages" @click="page++">{{ t('userArea.stats.history.next') }}</button>
          </div>
        </nav>
      </template>
    </section>
  </div>
</template>

<script setup>
// Statistiken (design: Stats artboard): filters for period and type,
// summary tiles, solves per week/month, personal records with everyone's
// average, leaderboard places, difficulty mix, weekdays, and the paged list
// of all solved puzzles. Data: GET /users/:id/stats and /users/:id/solves.
// "Zeit beim Rätseln" and "Beim ersten Versuch" are left out: the site does
// not record total playing time or wrong checks (decided in Phase 1).

import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import LoadingBlocks from './LoadingBlocks.vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import UserService from '@/services/UserService'
import { apiErrorMessage } from '@/i18n'
import { PUZZLE_TYPES, typeColor } from '@/puzzles/typeColors'
import { usePuzzleName } from '@/puzzles/puzzleName'
import { clock, stars, puzzleSize, puzzleLink, shortDate } from './format'

const { t, locale } = useI18n()
const route = useRoute()
const name = usePuzzleName()

const RANGES = ['30d', '90d', '1y', 'all']
const SORTS = ['date', 'time', 'name']
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

const userId = computed(() => String(route.params.id))
const range = ref('90d')
const type = ref('')
const chartTypes = computed(() => (type.value ? [type.value] : PUZZLE_TYPES))

// --- Statistics ----------------------------------------------------------
const stats = ref(null)
const loading = ref(false)
const error = ref('')
let statsRequest = 0

async function loadStats () {
  const id = ++statsRequest
  loading.value = true
  error.value = ''
  try {
    const { data } = await UserService.stats(userId.value, { range: range.value, type: type.value || undefined })
    if (id === statsRequest) stats.value = data
  } catch (err) {
    if (id === statsRequest) error.value = apiErrorMessage(err)
  } finally {
    if (id === statsRequest) loading.value = false
  }
}

watch([userId, range, type], loadStats, { immediate: true })

const barMax = computed(() => Math.max(1, ...stats.value.perPeriod.buckets.map(b => b.total)))
const barHeight = n => `${(n / barMax.value) * 180}px`
// Phones have room for about 5 labels under the chart, wider screens for 13.
const narrowQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(max-width: 560px)') : null
const narrow = ref(!!narrowQuery?.matches)
const onNarrow = e => { narrow.value = e.matches }
onMounted(() => narrowQuery?.addEventListener?.('change', onNarrow))
onBeforeUnmount(() => narrowQuery?.removeEventListener?.('change', onNarrow))
const labelEvery = computed(() => Math.ceil(stats.value.perPeriod.buckets.length / (narrow.value ? 5 : 13)))

/** ISO week number of a Monday (YYYY-MM-DD). */
function isoWeek (key) {
  const date = new Date(`${key}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + 3) // Thursday decides the year
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4))
  return 1 + Math.round(((date - firstThursday) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7)
}

function periodLabel (start) {
  if (stats.value.perPeriod.unit === 'week') return t('userArea.stats.weekLabel', { week: isoWeek(start) })
  const date = new Date(`${start}T00:00:00Z`)
  const sameYear = stats.value.perPeriod.buckets.every(b => b.start.slice(0, 4) === start.slice(0, 4))
  return date.toLocaleDateString(locale.value, { month: 'short', year: sameYear ? undefined : '2-digit', timeZone: 'UTC' })
}

const dayMonth = key => new Date(`${key}T00:00:00Z`).toLocaleDateString(locale.value, { day: 'numeric', month: 'long', timeZone: 'UTC' })

const streakDates = computed(() => {
  const { from, to } = stats.value.summary.longestStreak
  return from === to ? dayMonth(from) : t('userArea.stats.streakRange', { from: dayMonth(from), to: dayMonth(to) })
})

const fastestText = computed(() => {
  const f = stats.value.summary.fastest
  return `${t(`creator.type.${f.puzzle.type}`)} ${puzzleSize(f.puzzle)}`.trim()
})

const difficultyMax = computed(() => Math.max(0, ...stats.value.difficulty))
const weekdayMax = computed(() => Math.max(0, ...stats.value.weekdays))

const favouriteText = computed(() => {
  const slot = stats.value.favouriteSlot
  if (!weekdayMax.value || slot === null) return t('userArea.stats.when.none')
  const day = DAYS[stats.value.weekdays.indexOf(weekdayMax.value)]
  return t('userArea.stats.when.favourite', { day: t(`userArea.stats.weekdayAdverbs.${day}`), from: slot, to: slot + 2 })
})

function rankNote (r) {
  if (!r) return t('userArea.stats.ranks.none')
  if (r.ahead === null) return t('userArea.stats.ranks.top', { solved: r.solved })
  return t('userArea.stats.ranks.ahead', { solved: r.solved, ahead: r.ahead, place: r.rank - 1 })
}

// --- All solved puzzles --------------------------------------------------
const solves = ref(null)
const solvesLoading = ref(false)
const solvesError = ref('')
const query = ref('')
const sort = ref('date')
const page = ref(1)
const historySection = ref(null)
let solvesRequest = 0
let searchTimer = null

const pages = computed(() => (solves.value ? Math.max(1, Math.ceil(solves.value.total / solves.value.perPage)) : 1))
const pageNumbers = computed(() => {
  const from = Math.max(1, Math.min(page.value - 2, pages.value - 4))
  return Array.from({ length: Math.min(5, pages.value) }, (_, i) => from + i)
})

async function loadSolves () {
  const id = ++solvesRequest
  solvesLoading.value = true
  solvesError.value = ''
  try {
    const params = { q: query.value.trim() || undefined, sort: sort.value, type: type.value || undefined, page: page.value }
    const { data } = await UserService.solves(userId.value, params)
    if (id === solvesRequest) solves.value = data
  } catch (err) {
    if (id === solvesRequest) solvesError.value = apiErrorMessage(err)
  } finally {
    if (id === solvesRequest) solvesLoading.value = false
  }
}

watch([userId, sort, type], () => {
  if (page.value !== 1) page.value = 1
  else loadSolves()
})
watch(page, loadSolves)
watch(query, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    if (page.value !== 1) page.value = 1
    else loadSolves()
  }, 300)
})

loadSolves().then(async () => {
  // "Ganzen Verlauf ansehen" on the overview links to #verlauf.
  if (route.hash === '#verlauf') {
    await nextTick()
    historySection.value?.scrollIntoView({ block: 'start' })
  }
})
</script>

<style lang="scss" scoped>
@use '../../styles/user-area-vars' as ua;

.stats { display: flex; flex-direction: column; gap: 24px; }
.small { font-size: 13px; }
.strong { font-weight: 700; }
.error-text { color: var(--lv-danger-text, #b42318); }
.stale { opacity: 0.6; transition: opacity 0.15s; }

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.card-title { margin: 0 !important; font-size: 18px !important; font-weight: 700 !important; }

.swatch {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 2px;
  margin-right: 8px;
}

// --- Filters -------------------------------------------------------------
.filters { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
.filter-group { display: flex; gap: 6px; flex-wrap: wrap; }

.filter {
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  padding: 8px 14px;
  min-height: 40px;
  border-radius: 999px;
  border: 1px solid var(--lv-border-strong, #d6d1ea);
  background: var(--lv-surface, #ffffff);
  color: var(--lv-heading, #262664);
  cursor: pointer;

  &[aria-pressed='true'] { border-color: ua.$ua-navy; background: ua.$ua-navy; color: #fff; }
  &:focus-visible { outline: 2px solid ua.$ua-purple; outline-offset: 2px; }
}

// --- Summary ---------------------------------------------------------------
.summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}

.sum-tile { padding: 16px 18px; }
.sum-label { font-size: 14px; font-weight: 600; color: var(--lv-muted, #5b5f7a); }
.sum-value { font-size: 28px; font-weight: 800; margin-top: 2px; }

// Phones: two tiles per row instead of four stacked ones.
@media (max-width: 560px) {
  .summary { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .sum-tile { padding: 14px; }
  .sum-label { font-size: 13px; }
  .sum-value { font-size: 24px; }
}

// --- Chart -----------------------------------------------------------------
.legend { display: flex; gap: 14px; flex-wrap: wrap; font-size: 14px; }
.legend > span { display: inline-flex; align-items: center; }
.legend .swatch { width: 12px; height: 12px; border-radius: 3px; margin-right: 6px; }

.chart {
  display: flex;
  gap: 6px;
  align-items: flex-end;
  height: 220px;
  padding-top: 10px;
  border-bottom: 1px solid var(--lv-border, #e6e3f2);
}

.bar {
  flex: 1 1 0;
  min-width: 0;
  height: 100%;
  display: flex;
  flex-direction: column-reverse;
  gap: 2px;
}

.bar-part:first-child { border-radius: 0 0 3px 3px; }
.bar-part:nth-last-child(2) { border-radius: 3px 3px 0 0; }
.bar-total { font-size: 12px; font-weight: 700; text-align: center; color: var(--lv-muted, #5b5f7a); }

.chart-labels {
  display: flex;
  gap: 6px;
  margin-top: 6px;

  span { flex: 1 1 0; min-width: 0; text-align: center; font-size: 12px; white-space: nowrap; overflow: visible; }
}

// --- Records and ranks -------------------------------------------------------
.row { display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start; }
.records { flex: 999 1 560px; min-width: 0; }
.ranks { flex: 1 1 300px; min-width: 0; }
.note { margin: 4px 0 10px; }

.table-wrap { overflow-x: auto; }

table { width: 100%; border-collapse: collapse; }

th, td {
  text-align: left;
  padding: 10px 8px;
  border-top: 1px solid var(--lv-border, #efedf7);
  font-size: 15px;
  white-space: nowrap;
}

th { font-size: 13px; color: var(--lv-muted, #5b5f7a); font-weight: 700; border-top: none; }

.rank-list { display: flex; flex-direction: column; gap: 12px; margin-top: 12px; }

.rank {
  border: 1px solid var(--lv-border, #e6e3f2);
  border-radius: 12px;
  padding: 14px;
  display: flex;
  align-items: center;
  gap: 14px;
}

.rank-number { font-size: 28px; font-weight: 800; min-width: 60px; }
.more-link { display: inline-block; margin-top: 12px; font-weight: 700; font-size: 14px; }

// --- Difficulty and weekdays ---------------------------------------------------
.two-cols {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
  gap: 24px;

  @media (max-width: 400px) { grid-template-columns: 1fr; }
}

.difficulty { display: flex; flex-direction: column; gap: 10px; margin-top: 14px; }

.difficulty-row {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr) 40px;
  gap: 10px;
  align-items: center;
  font-size: 14px;
}

.stars { color: var(--lv-warning-text, #7a5200); font-weight: 700; }
.count { text-align: right; }
.hbar-track { height: 18px; background: var(--lv-surface-3, #ece9f6); border-radius: 6px; overflow: hidden; }
.hbar-fill { height: 100%; background: ua.$ua-purple; border-radius: 6px; }
.note-bottom { margin: 14px 0 0; font-size: 14px; }

.weekdays { display: flex; gap: 10px; align-items: flex-end; height: 140px; margin-top: 14px; }

.weekday {
  flex: 1 1 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  height: 100%;
  justify-content: flex-end;
}

.weekday-bar { width: 100%; border-radius: 6px 6px 2px 2px; }

// --- History -------------------------------------------------------------------
.history-controls { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
.history-controls .search { flex: 1 1 260px; }
.puzzle-link { font-weight: 700; color: var(--lv-heading, #262664); text-decoration: none; }
.puzzle-link:hover { text-decoration: underline; }
.record { background: var(--lv-warning-soft, #fdf1d6); color: var(--lv-warning-text, #7a5200); margin-left: 4px; }

.paging {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
  flex-wrap: wrap;
}

.page-buttons { display: flex; gap: 6px; flex-wrap: wrap; }
.page-number { min-width: 44px; padding: 8px 10px; }
</style>
