<template>
  <div class="creator">
    <div class="creator-head">
      <div>
        <h1 class="page-title">{{ t('creator.title') }}</h1>
        <p class="ua-muted page-sub">{{ t('userArea.creator.subtitle') }}</p>
      </div>
      <div class="new-buttons">
        <router-link
          v-for="type in NEW_ORDER" :key="type" :to="createPath(type)" class="new-btn"
          :style="{ background: TYPE_COLORS[type].main, color: TYPE_COLORS[type].text }"
        >+ {{ t(`creator.type.${type}`) }}</router-link>
      </div>
    </div>

    <p v-if="error" class="ua-card error-text" role="alert">{{ error }}</p>
    <LoadingBlocks v-else-if="loading" :rows="[[92, 92, 92, 92], [300]]" />

    <template v-else>
      <section :aria-label="t('userArea.creator.kpisLabel')" class="kpis">
        <div class="ua-card kpi">
          <div class="kpi-label">{{ t('userArea.creator.kpi.published') }}</div>
          <div class="kpi-value">{{ count('published') }}</div>
          <div class="kpi-sub ua-muted">{{ waitingText }}</div>
        </div>
        <div class="ua-card kpi">
          <div class="kpi-label">{{ t('userArea.creator.kpi.solved') }}</div>
          <div class="kpi-value">{{ integer(totals.solves, locale) }}</div>
          <div class="kpi-sub" :class="totals.thisWeek ? 'is-up' : 'ua-muted'">{{ t('userArea.creator.thisWeek', { n: integer(totals.thisWeek, locale) }) }}</div>
        </div>
        <div class="ua-card kpi">
          <div class="kpi-label">{{ t('userArea.creator.kpi.rating') }}</div>
          <div class="kpi-value">{{ totals.rating.count ? decimal(totals.rating.average, locale) : '–' }}</div>
          <div class="kpi-sub ua-muted">{{ t('userArea.creator.ratingCount', { n: integer(totals.rating.count, locale) }, totals.rating.count) }}</div>
        </div>
        <div class="ua-card kpi">
          <div class="kpi-label">{{ t('userArea.creator.kpi.comments') }}</div>
          <div class="kpi-value">{{ integer(totals.comments, locale) }}</div>
          <div class="kpi-sub" :class="totals.unanswered ? 'is-open' : 'ua-muted'">{{ t('userArea.creator.unanswered', { n: totals.unanswered }) }}</div>
        </div>
      </section>

      <section v-for="p in rejected" :key="p.id" class="ua-card sent-back">
        <span class="sent-back-icon" aria-hidden="true">!</span>
        <div class="sent-back-text">
          <div class="strong">{{ t('userArea.creator.sentBack', { name: puzzleName(p) }) }}</div>
          <p v-if="p.reviewNote" class="ua-muted">{{ t('userArea.creator.reviewNote', { note: p.reviewNote }) }}</p>
        </div>
        <router-link :to="editPath(p)" class="ua-btn is-navy">{{ t('userArea.creator.revise') }}</router-link>
      </section>

      <section class="ua-card">
        <div class="table-head">
          <div role="group" :aria-label="t('userArea.creator.statusLabel')" class="filter-group">
            <button
              v-for="f in FILTERS" :key="f" type="button" class="filter"
              :aria-pressed="String(filter === f)" @click="filter = f"
            >{{ t(`userArea.creator.filter.${f}`) }} <span class="filter-count">{{ filterCount(f) }}</span></button>
          </div>
          <label class="sort ua-muted">{{ t('userArea.creator.sortLabel') }}
            <select v-model="sort">
              <option v-for="s in SORTS" :key="s" :value="s">{{ t(`userArea.creator.sort.${s}`) }}</option>
            </select>
          </label>
        </div>

        <p v-if="!rows.length" class="ua-muted empty">{{ filter === 'all' ? t('userArea.creator.emptyAll') : t('userArea.creator.empty') }}</p>
        <div v-else class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{{ t('userArea.creator.col.puzzle') }}</th>
                <th>{{ t('userArea.creator.col.status') }}</th>
                <th>{{ t('userArea.creator.col.solves') }}</th>
                <th>{{ t('userArea.creator.col.trend') }}</th>
                <th>{{ t('userArea.creator.col.average') }}</th>
                <th>{{ t('userArea.creator.col.rating') }}</th>
                <th>{{ t('userArea.creator.col.comments') }}</th>
                <th><span class="sr-only">{{ t('userArea.creator.col.actions') }}</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in rows" :key="r.key">
                <td>
                  <div class="name-cell">
                    <span class="type-mark" :style="{ background: typeColor(r.type) }" aria-hidden="true"></span>
                    <div>
                      <div class="strong name">{{ r.name }}</div>
                      <div class="ua-muted small">{{ r.meta }}</div>
                    </div>
                  </div>
                </td>
                <td><span class="status" :class="`is-${r.status}`">{{ t(`userArea.creator.status.${r.status}`) }}</span></td>
                <template v-if="r.stats">
                  <td class="strong">{{ integer(r.stats.solves, locale) }}</td>
                  <td>
                    <svg role="img" :aria-label="sparkLabel(r)" width="96" height="28" viewBox="0 0 96 28">
                      <polyline :points="spark(r.stats.trend)" fill="none" stroke="#7957d5" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
                    </svg>
                  </td>
                  <td>{{ clock(r.stats.averageSeconds) }}</td>
                  <td class="rating-cell">{{ r.stats.rating.count ? `★ ${decimal(r.stats.rating.average, locale)}` : '–' }}</td>
                  <td>
                    {{ r.stats.comments }}
                    <span v-if="r.stats.unanswered" class="open-count" :title="t('userArea.creator.unanswered', { n: r.stats.unanswered })">
                      ({{ t('userArea.creator.openShort', { n: r.stats.unanswered }) }})
                    </span>
                  </td>
                </template>
                <template v-else>
                  <td v-for="n in 5" :key="n" class="ua-muted">–</td>
                </template>
                <td>
                  <div class="actions">
                    <router-link :to="r.action.to" class="action">{{ t(`userArea.creator.action.${r.action.label}`) }}</router-link>
                    <router-link v-if="r.edit" :to="r.edit" class="action secondary">{{ t('creator.edit') }}</router-link>
                    <button v-if="r.draft" type="button" class="action secondary danger" @click="removeDraft(r.draft)">{{ t('creator.deleteDraft') }}</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="filter === 'published' && !isAdmin && count('published')" class="ua-muted small locked">{{ t('creator.lockedHint') }}</p>
      </section>

      <div class="two-cols">
        <section class="ua-card">
          <div class="card-head">
            <h2 class="card-title">{{ t('userArea.creator.feedbackTitle') }}</h2>
            <span v-if="feedback.unanswered" class="ua-pill is-small is-warning">{{ t('userArea.creator.unanswered', { n: feedback.unanswered }) }}</span>
          </div>
          <p v-if="!feedback.items.length" class="ua-muted">{{ t('userArea.creator.feedbackEmpty') }}</p>
          <ul v-else class="plain-list">
            <CommentItem
              v-for="c in feedback.items" :key="c.id" :comment="c" :puzzle="c.puzzle" :puzzle-id="c.puzzle.id"
            />
          </ul>
        </section>

        <section class="ua-card">
          <h2 class="card-title">{{ t('userArea.creator.ratingsTitle') }}</h2>
          <RatingBreakdown :rating="totals.rating" />
          <p v-if="bestType" class="ua-muted note">
            <i18n-t keypath="userArea.creator.bestType" tag="span">
              <template #type><strong class="navy">{{ t(`userArea.typePlural.${bestType.type}`) }} ({{ decimal(bestType.average, locale) }})</strong></template>
            </i18n-t>
          </p>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup>
// "Meine Rätsel" tab of the own user area (/user/:id/raetsel; /my-puzzles
// redirects here): numbers over all own puzzles, a banner per sent-back
// puzzle, one table with puzzles and drafts (filter by status, sort), the
// newest comments of others and the ratings received. Owner-only route, so
// the logged-in user is the one shown. Numbers count other players only.

import { ref, computed, onMounted } from 'vue'
import LoadingBlocks from './LoadingBlocks.vue'
import { useI18n } from 'vue-i18n'
import { useMainStore } from '@/store/store'
import { apiErrorMessage } from '@/i18n'
import PuzzleService from '@/services/PuzzleService'
import { usePuzzleName } from '@/puzzles/puzzleName'
import { createPath, editPath, draftPath } from '@/puzzles/index'
import { TYPE_COLORS, typeColor } from '@/puzzles/typeColors'
import { clock, decimal, integer, relativeTime, stars } from './format'
import CommentItem from './CommentItem.vue'
import RatingBreakdown from './RatingBreakdown.vue'

const NEW_ORDER = ['logical', 'nonogram', 'linelog', 'blocklog', 'nonogram3d']
const FILTERS = ['all', 'published', 'pending', 'rejected', 'draft']
const SORTS = ['solves', 'rating', 'newest', 'comments']

const { t, locale } = useI18n()
const store = useMainStore()
const puzzleName = usePuzzleName()

const drafts = ref([])
const puzzles = ref([])
const feedback = ref({ items: [], total: 0, unanswered: 0 })
const loading = ref(true)
const error = ref('')
const filter = ref('all')
const sort = ref('solves')

// Published puzzles are locked for their author; only Admins edit them.
const isAdmin = computed(() => store.user?.role === 'Admin')

const count = status => puzzles.value.filter(p => p.status === status).length
const filterCount = f => (f === 'all' ? puzzles.value.length + drafts.value.length : f === 'draft' ? drafts.value.length : count(f))
const rejected = computed(() => puzzles.value.filter(p => p.status === 'rejected'))

const waitingText = computed(() => {
  const parts = []
  if (count('pending')) parts.push(t('userArea.creator.inReview', { n: count('pending') }))
  if (count('rejected')) parts.push(t('userArea.creator.sentBackCount', { n: count('rejected') }))
  return parts.length ? parts.join(' · ') : t('userArea.creator.nothingWaiting')
})

const totals = computed(() => {
  const counts = [0, 0, 0, 0, 0]
  let solves = 0
  let thisWeek = 0
  let comments = 0
  let unanswered = 0
  for (const p of puzzles.value) {
    solves += p.stats.solves
    thisWeek += p.stats.solvesThisWeek
    comments += p.stats.comments
    unanswered += p.stats.unanswered
    p.stats.rating.counts.forEach((n, i) => { counts[i] += n })
  }
  return { solves, thisWeek, comments, unanswered, rating: ratingOf(counts) }
})

function ratingOf (counts) {
  const n = counts.reduce((a, b) => a + b, 0)
  const sum = counts.reduce((a, c, i) => a + c * (i + 1), 0)
  return { average: n ? Math.round((sum / n) * 10) / 10 : null, count: n, counts }
}

/** The type with the best average rating, when ratings exist for at least two types. */
const bestType = computed(() => {
  const byType = new Map()
  for (const p of puzzles.value) {
    const list = byType.get(p.type) || [0, 0, 0, 0, 0]
    p.stats.rating.counts.forEach((n, i) => { list[i] += n })
    byType.set(p.type, list)
  }
  const rated = [...byType].map(([type, c]) => ({ type, ...ratingOf(c) })).filter(r => r.count)
  if (rated.length < 2) return null
  return rated.sort((a, b) => b.average - a.average)[0]
})

function metaOf (item, extra) {
  const parts = [t(`creator.type.${item.type}`)]
  if (item.width && item.height) parts.push(`${item.width}×${item.height}`)
  if (item.difficulty && item.type !== 'linelog') parts.push(stars(item.difficulty))
  if (extra) parts.push(extra)
  return parts.join(' · ')
}

const rows = computed(() => {
  const list = []
  if (filter.value !== 'draft') {
    for (const p of puzzles.value) {
      if (filter.value !== 'all' && p.status !== filter.value) continue
      const row = {
        key: `p${p.id}`,
        type: p.type,
        name: puzzleName(p),
        status: p.status,
        stats: p.status === 'published' ? p.stats : null,
        updatedAt: p.updatedAt,
        edit: null,
        draft: null
      }
      if (p.status === 'published') {
        row.meta = metaOf(p)
        row.action = { label: 'stats', to: { name: 'UserPuzzleDetail', params: { id: store.user.id, puzzleId: p.id } } }
        if (isAdmin.value) row.edit = editPath(p)
      } else if (p.status === 'pending') {
        row.meta = metaOf(p, t('userArea.creator.submitted', { when: relativeTime(p.updatedAt, locale.value) }))
        row.action = { label: 'preview', to: `/puzzle/${p.id}` }
        row.edit = editPath(p)
      } else {
        row.meta = metaOf(p, t('userArea.creator.changed', { when: relativeTime(p.updatedAt, locale.value) }))
        row.action = { label: 'revise', to: editPath(p) }
      }
      list.push(row)
    }
  }
  if (filter.value === 'all' || filter.value === 'draft') {
    for (const d of drafts.value) {
      list.push({
        key: `d${d.id}`,
        type: d.type,
        name: d.name || t('creator.untitled'),
        meta: `${t(`creator.type.${d.type}`)} · ${t('userArea.creator.saved', { when: relativeTime(d.updatedAt, locale.value) })}`,
        status: 'draft',
        stats: null,
        updatedAt: d.updatedAt,
        action: { label: 'continue', to: draftPath(d) },
        edit: null,
        draft: d
      })
    }
  }
  const newest = (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
  const by = {
    solves: (a, b) => (b.stats?.solves ?? -1) - (a.stats?.solves ?? -1) || newest(a, b),
    rating: (a, b) => (b.stats?.rating.average ?? -1) - (a.stats?.rating.average ?? -1) || newest(a, b),
    comments: (a, b) => (b.stats?.comments ?? -1) - (a.stats?.comments ?? -1) || newest(a, b),
    newest
  }
  return list.sort(by[sort.value])
})

/** Polyline points of a 96×28 sparkline for weekly counts. */
function spark (values) {
  const max = Math.max(...values, 1)
  const step = values.length > 1 ? 92 / (values.length - 1) : 0
  return values.map((v, i) => `${(2 + i * step).toFixed(1)},${(26 - (v / max) * 22).toFixed(1)}`).join(' ')
}

const sparkLabel = r => t('userArea.creator.sparkLabel', { name: r.name, counts: r.stats.trend.join(', ') })

async function load () {
  loading.value = true
  error.value = ''
  try {
    const [draftRes, puzzleRes, feedbackRes] = await Promise.all([PuzzleService.drafts(), PuzzleService.mine(), PuzzleService.feedback()])
    drafts.value = draftRes.data
    puzzles.value = puzzleRes.data
    feedback.value = feedbackRes.data
  } catch (err) {
    error.value = apiErrorMessage(err)
  } finally {
    loading.value = false
  }
}

async function removeDraft (draft) {
  if (!window.confirm(t('creator.confirmDelete', { name: draft.name || t('creator.untitled') }))) return
  try {
    await PuzzleService.deleteDraft(draft.id)
    drafts.value = drafts.value.filter(d => d.id !== draft.id)
  } catch (err) {
    error.value = apiErrorMessage(err)
  }
}

onMounted(load)
</script>

<style lang="scss" scoped>
@use '../../styles/user-area-vars' as ua;

.creator { display: flex; flex-direction: column; gap: 24px; width: 100%; }
.small { font-size: 13px; }
.strong { font-weight: 700; }
.navy { color: var(--lv-heading, #262664); }
.error-text { color: var(--lv-danger-text, #b42318); }

.creator-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
}

.page-title { margin: 0; font-size: 26px; font-weight: 800; color: var(--lv-heading, #262664); }
.page-sub { margin: 2px 0 0; font-size: 15px; }

.new-buttons { display: flex; gap: 8px; flex-wrap: wrap; }

.new-btn {
  display: inline-flex;
  align-items: center;
  font-weight: 700;
  font-size: 14px;
  text-decoration: none;
  padding: 10px 16px;
  border-radius: 8px;
  min-height: 44px;
  box-sizing: border-box;

  &:hover { filter: brightness(1.1); }
  &:focus-visible { outline: 2px solid ua.$ua-navy; outline-offset: 2px; }
}

// --- KPIs ------------------------------------------------------------------
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}

.kpi { padding: 18px 20px; }
.kpi-label { font-size: 14px; font-weight: 600; color: var(--lv-muted, #5b5f7a); }
.kpi-value { font-size: 32px; font-weight: 800; line-height: 1.15; }
.kpi-sub { font-size: 14px; font-weight: 600; }
.is-up { color: var(--lv-success-text, #1f7a4d); }
.is-open { color: var(--lv-warning-text, #7a5200); }

// Phones: two tiles per row instead of four stacked ones.
@media (max-width: 560px) {
  .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .kpi { padding: 14px; }
  .kpi-label, .kpi-sub { font-size: 13px; }
  .kpi-value { font-size: 24px; }
}

// --- Sent back ---------------------------------------------------------------
.sent-back {
  border: 2px solid var(--lv-danger-border, #f0c9c4);
  display: flex;
  gap: 16px;
  align-items: flex-start;
  flex-wrap: wrap;

  p { margin: 4px 0 0; font-size: 15px; }
}

.sent-back-icon {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--lv-danger-soft, #fdecea);
  color: var(--lv-danger-text, #b42318);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 20px;
}

.sent-back-text { flex: 1 1 360px; min-width: 0; font-size: 16px; overflow-wrap: anywhere; }
.ua-btn.is-navy { background: ua.$ua-navy; border-color: ua.$ua-navy; color: #fff; }

// --- Table -------------------------------------------------------------------
.table-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 14px;
}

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

.filter-count { opacity: 0.75; }

.sort {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;

  select {
    font: inherit;
    padding: 8px 10px;
    border-radius: 8px;
    border: 1px solid var(--lv-border-strong, #d6d1ea);
    color: var(--lv-heading, #262664);
    min-height: 44px;
    background: var(--lv-surface, #ffffff);
  }
}

.empty { margin: 8px 0; }
// relative: keeps the absolutely placed .sr-only header inside the scroll box.
.table-wrap { overflow-x: auto; position: relative; }

table { width: 100%; border-collapse: collapse; }

th, td {
  text-align: left;
  padding: 12px 10px;
  border-top: 1px solid var(--lv-border, #efedf7);
  font-size: 15px;
  white-space: nowrap;
  vertical-align: middle;
}

th { font-size: 13px; color: var(--lv-muted, #5b5f7a); font-weight: 700; border-top: none; }

.name-cell { display: flex; gap: 10px; align-items: center; }
.name { white-space: normal; min-width: 140px; }
.type-mark { flex-shrink: 0; width: 6px; height: 32px; border-radius: 3px; }

.status {
  font-size: 12px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;

  &.is-published { background: var(--lv-success-soft, #e6f4ec); color: var(--lv-success-text, #1f6b45); }
  &.is-pending { background: var(--lv-warning-soft, #fdf1d6); color: var(--lv-warning-text, #7a5200); }
  &.is-rejected { background: var(--lv-danger-soft, #fdecea); color: var(--lv-danger-text, #b42318); }
  &.is-draft { background: #eceaf4; color: var(--lv-text, #3b3f5c); }
}

.rating-cell { color: var(--lv-warning-text, #7a5200); font-weight: 700; }
.open-count { color: var(--lv-warning-text, #7a5200); font-size: 13px; font-weight: 600; }

.actions { display: flex; gap: 12px; align-items: center; }

.action {
  font: inherit;
  font-weight: 700;
  font-size: 14px;
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  background: none;
  border: none;
  padding: 0;
  color: ua.$ua-purple;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 2px;

  &.secondary { font-weight: 600; color: var(--lv-muted, #5b5f7a); }
  &.danger:hover { color: var(--lv-danger-text, #b42318); }
}

.locked { margin: 10px 0 0; }

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

// --- Feedback and ratings ------------------------------------------------------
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
  margin-bottom: 8px;
}

.card-title { margin: 0 0 14px !important; font-size: 18px !important; font-weight: 700 !important; color: var(--lv-heading, #262664); }
.card-head .card-title { margin-bottom: 0 !important; }
.plain-list { list-style: none; margin: 0; padding: 0; }
.note { margin: 14px 0 0; font-size: 14px; }
</style>
