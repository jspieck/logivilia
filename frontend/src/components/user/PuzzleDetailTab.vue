<template>
  <div class="detail">
    <router-link :to="{ name: 'UserPuzzles', params: { id: route.params.id } }" class="back-link">
      ← {{ t('creator.title') }}
    </router-link>

    <p v-if="error" class="ua-card error-text" role="alert">{{ error }}</p>
    <LoadingBlocks v-else-if="!data" :rows="[[140], [92, 92, 92, 92], [220, 220]]" />

    <template v-else>
      <section class="ua-card head">
        <div
          v-if="data.preview" class="preview" role="img"
          :aria-label="t('userArea.puzzleStats.previewAlt', { name: name })"
          :style="previewStyle"
        >
          <span v-for="(cell, i) in data.preview.cells" :key="i" :style="{ background: previewColor(cell) }"></span>
        </div>
        <div class="head-text">
          <div class="pills">
            <span class="pill" :class="`is-${data.puzzle.status}`">{{ t(`userArea.creator.status.${data.puzzle.status}`) }}</span>
            <span class="pill" :style="{ background: TYPE_COLORS[data.puzzle.type].soft }">{{ typeAndSize }}</span>
            <span v-if="data.puzzle.difficulty && data.puzzle.type !== 'linelog'" class="pill is-stars">{{ stars(data.puzzle.difficulty) }}</span>
          </div>
          <h1 class="page-title">{{ name }}</h1>
          <p class="ua-muted sub">{{ headLine }}</p>
        </div>
        <div class="head-actions">
          <router-link :to="`/puzzle/${data.puzzle.id}`" class="ua-btn is-primary">{{ t('userArea.puzzles.open') }}</router-link>
          <button type="button" class="ua-btn" @click="copyLink">{{ copied ? t('userArea.puzzleStats.copied') : t('userArea.puzzleStats.copyLink') }}</button>
        </div>
      </section>

      <section :aria-label="t('userArea.creator.kpisLabel')" class="kpis">
        <div class="ua-card kpi">
          <div class="kpi-label">{{ t('userArea.puzzleStats.kpi.solves') }}</div>
          <div class="kpi-value">{{ integer(data.kpis.solves, locale) }}</div>
          <div class="kpi-sub" :class="data.kpis.solvesThisWeek ? 'is-up' : 'ua-muted'">{{ t('userArea.creator.thisWeek', { n: data.kpis.solvesThisWeek }) }}</div>
        </div>
        <div class="ua-card kpi">
          <div class="kpi-label">{{ t('userArea.puzzleStats.kpi.rate') }}</div>
          <div class="kpi-value">{{ data.kpis.solveRate == null ? '–' : `${data.kpis.solveRate} %` }}</div>
          <div class="kpi-sub ua-muted">{{ t('userArea.puzzleStats.kpi.rateSub') }}</div>
        </div>
        <div class="ua-card kpi">
          <div class="kpi-label">{{ t('userArea.puzzleStats.kpi.average') }}</div>
          <div class="kpi-value">{{ clock(data.kpis.averageSeconds) }}</div>
          <div class="kpi-sub ua-muted">{{ data.kpis.fastestSeconds ? t('userArea.puzzleStats.kpi.fastest', { time: clock(data.kpis.fastestSeconds) }) : '' }}</div>
        </div>
        <div class="ua-card kpi">
          <div class="kpi-label">{{ t('userArea.puzzleStats.kpi.rating') }}</div>
          <div class="kpi-value">{{ data.rating.count ? decimal(data.rating.average, locale) : '–' }}</div>
          <div class="kpi-sub ua-muted">{{ t('userArea.creator.ratingCount', { n: data.rating.count }, data.rating.count) }}</div>
        </div>
        <div class="ua-card kpi">
          <div class="kpi-label">{{ t('userArea.creator.kpi.comments') }}</div>
          <div class="kpi-value">{{ data.comments.total }}</div>
          <div class="kpi-sub" :class="data.comments.unanswered ? 'is-open' : 'ua-muted'">{{ t('userArea.creator.unanswered', { n: data.comments.unanswered }) }}</div>
        </div>
      </section>

      <div class="row">
        <section class="ua-card wide">
          <div class="card-head">
            <h2 class="card-title">{{ t('userArea.puzzleStats.perWeek') }}</h2>
            <span class="ua-muted small">{{ t('userArea.puzzleStats.lastWeeks', { n: data.weeks.length }) }}</span>
          </div>
          <p v-if="!weekTotal" class="ua-muted">{{ t('userArea.puzzleStats.noSolvesYet') }}</p>
          <template v-else>
            <div class="chart" role="list">
              <div
                v-for="(w, i) in data.weeks" :key="w.start" class="bar-slot" role="listitem"
                :aria-label="weekTitle(w)" :title="weekTitle(w)"
              >
                <span v-if="w.count" class="bar-count">{{ w.count }}</span>
                <div class="bar" :class="{ current: i === data.weeks.length - 1 }" :style="{ height: barHeight(w.count, weekMax, 150) }"></div>
              </div>
            </div>
            <div class="week-labels ua-muted" aria-hidden="true">
              <span>{{ t('userArea.puzzleStats.week', { n: isoWeek(data.weeks[0].start) }) }}</span>
              <span>{{ t('userArea.puzzleStats.week', { n: isoWeek(data.weeks[Math.floor(data.weeks.length / 2)].start) }) }}</span>
              <span>{{ t('userArea.puzzleStats.week', { n: isoWeek(data.weeks[data.weeks.length - 1].start) }) }}</span>
            </div>
          </template>
        </section>

        <section class="ua-card narrow">
          <h2 class="card-title">{{ t('userArea.puzzleStats.funnelTitle') }}</h2>
          <p v-if="!data.funnel.started" class="ua-muted">{{ t('userArea.puzzleStats.funnelEmpty') }}</p>
          <div v-else class="funnel">
            <div>
              <div class="funnel-head"><strong>{{ t('userArea.puzzleStats.started') }}</strong><span class="strong">{{ integer(data.funnel.started, locale) }}</span></div>
              <div class="track big"><div class="fill light" style="width: 100%"></div></div>
              <div class="ua-muted small">{{ t('userArea.puzzleStats.startedNote') }}</div>
            </div>
            <div>
              <div class="funnel-head"><strong>{{ t('userArea.puzzleStats.solved') }}</strong><span class="strong">{{ integer(data.funnel.solved, locale) }}</span></div>
              <div class="track big"><div class="fill" :style="{ width: `${(data.funnel.solved / data.funnel.started) * 100}%` }"></div></div>
              <div class="ua-muted small">{{ openNote }}</div>
            </div>
          </div>
        </section>
      </div>

      <div class="two-cols">
        <section class="ua-card">
          <h2 class="card-title">{{ t('userArea.puzzleStats.timesTitle') }}</h2>
          <p v-if="!data.times" class="ua-muted">{{ t('userArea.puzzleStats.noTimes') }}</p>
          <template v-else>
            <div class="chart short" role="list">
              <div
                v-for="(n, i) in data.times.counts" :key="i" class="bar-slot" role="listitem"
                :aria-label="t('userArea.puzzleStats.timeBar', { range: timeLabel(i), n })"
              >
                <span v-if="n" class="bar-count">{{ n }}</span>
                <div class="bar" :class="{ current: i === data.times.peak }" :style="{ height: barHeight(n, timeMax, 110) }"></div>
              </div>
            </div>
            <div class="time-labels ua-muted" aria-hidden="true">
              <span v-for="(n, i) in data.times.counts" :key="i">{{ timeLabel(i) }}</span>
            </div>
            <p class="ua-muted note">
              {{ t('userArea.puzzleStats.timesNote', { range: timeLabel(data.times.peak, true), median: clock(data.times.median) }) }}
              <template v-if="compareText"> {{ compareText }}</template>
            </p>
          </template>
        </section>

        <section class="ua-card">
          <h2 class="card-title">{{ t('userArea.puzzleStats.ratingsTitle') }}</h2>
          <RatingBreakdown :rating="data.rating" />
        </section>
      </div>

      <div class="row">
        <section class="ua-card wide">
          <div class="card-head">
            <h2 class="card-title">{{ t('userArea.creator.kpi.comments') }}</h2>
            <span class="ua-muted small">{{ t('userArea.puzzleStats.commentsCount', { total: data.comments.total, open: data.comments.unanswered }) }}</span>
          </div>
          <p v-if="!data.comments.items.length" class="ua-muted">{{ t('userArea.puzzleStats.noComments') }}</p>
          <template v-else>
            <ul class="plain-list">
              <CommentItem v-for="c in data.comments.items" :key="c.id" :comment="c" :puzzle-id="data.puzzle.id" />
            </ul>
            <router-link :to="{ path: `/puzzle/${data.puzzle.id}`, hash: '#comment-area' }" class="more-link">
              {{ t('userArea.puzzleStats.allComments', { n: data.comments.total }) }}
            </router-link>
          </template>
        </section>

        <section class="ua-card narrow">
          <h2 class="card-title">{{ t('userArea.puzzleStats.fastestTitle') }}</h2>
          <p v-if="!data.fastest.length" class="ua-muted">{{ t('userArea.puzzleStats.noTimes') }}</p>
          <table v-else>
            <thead><tr><th>#</th><th>{{ t('userArea.puzzleStats.player') }}</th><th>{{ t('userArea.puzzleStats.time') }}</th></tr></thead>
            <tbody>
              <tr v-for="f in data.fastest" :key="f.rank">
                <td class="strong">{{ f.rank }}</td>
                <td>{{ f.user || t('userArea.creator.deletedUser') }}</td>
                <td class="strong">{{ clock(f.seconds) }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup>
// Statistics of one own puzzle (/user/:id/raetsel/:puzzleId, owner only):
// numbers, solves per week, started vs. solved with the give-up point of
// open games, solve times, ratings, comments and the fastest players.
// Counts other players only (see backend/controllers/CreatorController.js).
import { ref, computed, watch } from 'vue'
import LoadingBlocks from './LoadingBlocks.vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '@/i18n'
import PuzzleService from '@/services/PuzzleService'
import { usePuzzleName } from '@/puzzles/puzzleName'
import { TYPE_COLORS } from '@/puzzles/typeColors'
import { clock, decimal, integer, isoWeek, relativeTime, shortDate, stars } from './format'
import CommentItem from './CommentItem.vue'
import RatingBreakdown from './RatingBreakdown.vue'

const { t, locale } = useI18n()
const route = useRoute()
const puzzleName = usePuzzleName()

const data = ref(null)
const error = ref('')
const copied = ref(false)

watch(() => route.params.puzzleId, async (id) => {
  data.value = null
  error.value = ''
  try {
    data.value = (await PuzzleService.puzzleStats(id)).data
  } catch (err) {
    error.value = apiErrorMessage(err)
  }
}, { immediate: true })

const name = computed(() => puzzleName(data.value.puzzle))

const typeAndSize = computed(() => {
  const p = data.value.puzzle
  const type = t(`creator.type.${p.type}`)
  return p.width && p.height ? `${type} · ${p.width}×${p.height}` : type
})

const headLine = computed(() => {
  const p = data.value.puzzle
  const parts = [t('userArea.puzzleStats.publishedOn', { date: shortDate(p.date || p.createdAt, locale.value) })]
  parts.push(data.value.lastSolvedAt
    ? t('userArea.puzzleStats.lastSolved', { when: relativeTime(data.value.lastSolvedAt, locale.value) })
    : t('userArea.puzzleStats.neverSolved'))
  return parts.join(' · ')
})

const previewStyle = computed(() => {
  const { width, height } = data.value.preview
  const cell = Math.max(3, Math.min(10, Math.floor(150 / Math.max(width, height))))
  return { gridTemplateColumns: `repeat(${width}, ${cell}px)`, gridAutoRows: `${cell}px` }
})
const previewColor = value => (value > 0 ? data.value.preview.colors[value - 1] || '#262664' : '#ffffff')

const weekTotal = computed(() => data.value.weeks.reduce((n, w) => n + w.count, 0))
const weekMax = computed(() => Math.max(1, ...data.value.weeks.map(w => w.count)))
const timeMax = computed(() => Math.max(1, ...(data.value.times?.counts || [])))
const barHeight = (n, max, px) => `${n ? Math.max(3, (n / max) * px) : 0}px`

const weekTitle = w => t('userArea.puzzleStats.weekTitle', { week: isoWeek(w.start), n: w.count }, w.count)

const openNote = computed(() => {
  const { open } = data.value.funnel
  if (!open) return t('userArea.puzzleStats.noOpen')
  const from = data.value.giveUp.mostFrom
  return t('userArea.puzzleStats.openNote', { n: open, from, to: from + 10 }, open)
})

/** Short label of a time bin: minutes when the bins are whole minutes, else m:ss. */
function timeLabel (index, long = false) {
  const { edges, step } = data.value.times
  const fmt = s => (step % 60 === 0 ? String(s / 60) : clock(s))
  const unit = step % 60 === 0 && long ? ` ${t('userArea.puzzleStats.minutes')}` : ''
  if (index === 0) return `< ${fmt(edges[0] || step)}${unit}`
  if (index >= edges.length) return `≥ ${fmt(edges[edges.length - 1])}${unit}`
  return `${fmt(edges[index - 1])}–${fmt(edges[index])}${unit}`
}

const compareText = computed(() => {
  const avg = data.value.kpis.averageSeconds
  const other = data.value.categoryAverage
  if (!avg || !other || !other.seconds) return ''
  const category = t(`userArea.stats.categories.${other.category}`)
  const diff = Math.round((1 - avg / other.seconds) * 100)
  if (Math.abs(diff) < 10) return t('userArea.puzzleStats.compareSame', { category, other: clock(other.seconds) })
  return diff > 0
    ? t('userArea.puzzleStats.compareFaster', { pct: diff, category, other: clock(other.seconds) })
    : t('userArea.puzzleStats.compareSlower', { pct: -diff, category, other: clock(other.seconds) })
})

async function copyLink () {
  const url = `${window.location.origin}/puzzle/${data.value.puzzle.id}`
  try {
    await navigator.clipboard.writeText(url)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  } catch {
    window.prompt(t('userArea.puzzleStats.copyLink'), url)
  }
}
</script>

<style lang="scss" scoped>
@use '../../styles/user-area-vars' as ua;

.detail { display: flex; flex-direction: column; gap: 24px; width: 100%; }
.small { font-size: 13px; }
.strong { font-weight: 700; }
.error-text { color: var(--lv-danger-text, #b42318); }

.back-link {
  font-weight: 700;
  font-size: 15px;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  align-self: flex-start;
}

// --- Head ------------------------------------------------------------------
.head { display: flex; gap: 24px; align-items: center; flex-wrap: wrap; }

.preview {
  flex-shrink: 0;
  display: grid;
  gap: 1px;
  padding: 10px;
  background: var(--lv-accent-soft, #efeafc);
  border-radius: 12px;

  span { border-radius: 1px; }
}

.head-text { flex: 1 1 320px; min-width: 0; }
.pills { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }

.pill {
  font-size: 13px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
  color: var(--lv-heading, #262664);

  &.is-published { background: var(--lv-success-soft, #e6f4ec); color: var(--lv-success-text, #1f6b45); }
  &.is-pending { background: var(--lv-warning-soft, #fdf1d6); color: var(--lv-warning-text, #7a5200); }
  &.is-rejected { background: var(--lv-danger-soft, #fdecea); color: var(--lv-danger-text, #b42318); }
  &.is-stars { background: var(--lv-warning-soft, #fdf1d6); color: var(--lv-warning-text, #7a5200); }
}

.page-title { margin: 0; font-size: 30px; font-weight: 800; color: var(--lv-heading, #262664); overflow-wrap: anywhere; }
.sub { margin: 4px 0 0; font-size: 15px; }
.head-actions { display: flex; gap: 8px; flex-wrap: wrap; }

// --- KPIs ------------------------------------------------------------------
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 16px;
}

.kpi { padding: 16px 18px; }
.kpi-label { font-size: 14px; font-weight: 600; color: var(--lv-muted, #5b5f7a); }
.kpi-value { font-size: 28px; font-weight: 800; margin-top: 2px; }
.kpi-sub { font-size: 13px; font-weight: 600; min-height: 1em; }
.is-up { color: var(--lv-success-text, #1f7a4d); }
.is-open { color: var(--lv-warning-text, #7a5200); }

// Phones: two tiles per row instead of four stacked ones.
@media (max-width: 560px) {
  .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .kpi { padding: 14px; }
  .kpi-label, .kpi-sub { font-size: 13px; }
  .kpi-value { font-size: 24px; }
  .kpi:last-child:nth-child(odd) { grid-column: 1 / -1; }
}

// --- Layout ------------------------------------------------------------------
.row { display: flex; flex-wrap: wrap; gap: 24px; align-items: stretch; }
.wide { flex: 999 1 560px; min-width: 0; }
.narrow { flex: 1 1 320px; min-width: 0; }

.two-cols {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
  gap: 24px;

  @media (max-width: 400px) { grid-template-columns: 1fr; }
}

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.card-title { margin: 0 0 14px !important; font-size: 18px !important; font-weight: 700 !important; color: var(--lv-heading, #262664); }
.card-head .card-title { margin-bottom: 0 !important; }

// --- Bar charts ----------------------------------------------------------------
.chart {
  display: flex;
  gap: 6px;
  align-items: flex-end;
  height: 180px;
  border-bottom: 1px solid var(--lv-border, #e6e3f2);

  &.short { height: 140px; }
}

.bar-slot {
  flex: 1 1 0;
  min-width: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  gap: 4px;
}

.bar { width: 100%; background: #cdbff3; border-radius: 4px 4px 0 0; }
.bar.current { background: ua.$ua-purple; }
.bar-count { font-size: 12px; font-weight: 700; color: var(--lv-muted, #5b5f7a); }

.week-labels {
  display: flex;
  justify-content: space-between;
  margin-top: 6px;
  font-size: 12px;
}

.time-labels {
  display: flex;
  gap: 6px;
  margin-top: 6px;

  span { flex: 1 1 0; min-width: 0; text-align: center; font-size: 12px; white-space: nowrap; }
}

.note { margin: 12px 0 0; font-size: 14px; }

// --- Funnel --------------------------------------------------------------------
.funnel { display: flex; flex-direction: column; gap: 14px; }
.funnel-head { display: flex; justify-content: space-between; font-size: 15px; margin-bottom: 4px; }
.track { height: 10px; background: var(--lv-surface-3, #ece9f6); border-radius: 999px; overflow: hidden; }
.track.big { height: 14px; }
.fill { height: 100%; background: ua.$ua-purple; border-radius: 999px; }
.fill.light { background: #9d85e3; }
.funnel .small { margin-top: 3px; }

// --- Comments and fastest ---------------------------------------------------------
.plain-list { list-style: none; margin: 0; padding: 0; }
.more-link { display: inline-block; margin-top: 8px; font-weight: 700; font-size: 14px; }

table { width: 100%; border-collapse: collapse; }

th, td {
  text-align: left;
  padding: 10px 8px;
  border-top: 1px solid var(--lv-border, #efedf7);
  font-size: 15px;
  white-space: nowrap;
}

th { font-size: 13px; color: var(--lv-muted, #5b5f7a); font-weight: 700; border-top: none; }
</style>
