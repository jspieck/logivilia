<script setup>
// Bestenliste (/leaderboard): top 10 per puzzle type from GET /rankings,
// switchable by type (tabs) and period (Gesamt / Monat / Woche). Logged-in
// players also see their own place ("Dein Platz"), even when they are
// hidden from the public list (Einstellungen › Privatsphäre). Trends
// (places gained since last week) only exist for "Gesamt".
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMainStore } from '@/store/store'
import UserService from '@/services/UserService'
import UserAvatar from '@/components/UserAvatar.vue'
import { TYPE_COLORS, PUZZLE_TYPES } from '@/puzzles/typeColors'

const { t } = useI18n()
const store = useMainStore()

// Tab order on the page: the most played type first.
const TYPES = ['nonogram', 'logical', 'linelog'].filter(type => PUZZLE_TYPES.includes(type))
const PERIODS = ['all', 'month', 'week']

const type = ref(TYPES[0])
const period = ref('all')
const cache = ref({})
const loading = ref(true)
const failed = ref(false)

async function load (p) {
  if (cache.value[p]) return
  loading.value = true
  failed.value = false
  try {
    const { data } = await UserService.getRankings(p)
    cache.value = { ...cache.value, [p]: data }
  } catch (error) {
    console.error('Error fetching rankings:', error)
    failed.value = true
  } finally {
    loading.value = false
  }
}
watch(period, load, { immediate: true })
// A login or logout changes `me`: fetch again.
watch(() => store.isUserLoggedIn, () => { cache.value = {}; load(period.value) })

const data = computed(() => cache.value[period.value] || null)
const rows = computed(() => (data.value && data.value[type.value]) || [])
const showTrend = computed(() => period.value === 'all')
const me = computed(() => (data.value && data.value.me ? data.value.me[type.value] : null))
const typeName = computed(() => t(`userArea.typePlural.${type.value}`))

const others = computed(() => TYPES
  .filter(other => other !== type.value)
  .map(other => ({ type: other, top: ((data.value && data.value[other]) || []).slice(0, 3) })))

function trendOf (entry) {
  if (entry.trend === null || entry.trend === undefined) {
    return { text: t('leaderboard.trendNew'), label: t('leaderboard.trendNewHint'), kind: 'new' }
  }
  if (entry.trend > 0) return { text: `▲ ${entry.trend}`, label: t('leaderboard.trendUp', entry.trend), kind: 'up' }
  if (entry.trend < 0) return { text: `▼ ${-entry.trend}`, label: t('leaderboard.trendDown', -entry.trend), kind: 'down' }
  return { text: '–', label: t('leaderboard.trendSame'), kind: 'same' }
}

const meProgress = computed(() => {
  if (!me.value || !me.value.next) return '100%'
  return `${Math.round(me.value.solvedCount / me.value.next.solvedCount * 100)}%`
})

const settingsLink = computed(() => store.user
  ? { name: 'UserSettings', params: { id: store.user.id, section: 'privatsphaere' } }
  : '/login')
</script>

<template>
  <div class="lb-page">
    <header class="lb-header">
      <div class="lb-container lb-header-inner">
        <div class="lb-heading">
          <div>
            <h1>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" /><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" /></svg>
              {{ t('nav.leaderboard') }}
            </h1>
            <p>{{ t('leaderboard.intro') }} {{ t(`leaderboard.periodHint.${period}`) }}</p>
          </div>
          <div class="periods" role="group" :aria-label="t('leaderboard.periodLabel')">
            <button
              v-for="p in PERIODS"
              :key="p"
              type="button"
              class="period"
              :class="{ active: p === period }"
              :aria-pressed="p === period"
              @click="period = p"
            >{{ t(`leaderboard.period.${p}`) }}</button>
          </div>
        </div>
        <div class="tabs-row" role="tablist" :aria-label="t('leaderboard.typeLabel')">
          <button
            v-for="ty in TYPES"
            :key="ty"
            type="button"
            role="tab"
            class="type-tab"
            :class="{ active: ty === type }"
            :aria-selected="ty === type"
            @click="type = ty"
          >
            <span class="dot" :style="{ background: TYPE_COLORS[ty].main }"></span>
            {{ t(`userArea.typePlural.${ty}`) }}
          </button>
        </div>
      </div>
    </header>

    <main class="lb-container lb-main">
      <div class="lb-content">
        <section class="lb-card" data-testid="leaderboard-table">
          <h2>{{ t('leaderboard.topTitle', { type: typeName }) }}</h2>

          <div v-if="loading && !data" class="loading" aria-busy="true"><div class="spinner"></div></div>
          <p v-else-if="failed && !data" class="muted">{{ t('errors.RANKING_FETCH_FAILED') }}</p>
          <p v-else-if="!rows.length" class="muted empty">{{ t('leaderboard.empty') }}</p>
          <div v-else class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col" class="col-rank">{{ t('leaderboard.col.rank') }}</th>
                  <th scope="col">{{ t('leaderboard.col.player') }}</th>
                  <th v-if="showTrend" scope="col" class="col-trend">{{ t('leaderboard.col.trend') }}</th>
                  <th scope="col" class="col-solved">{{ t('leaderboard.col.solved') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(entry, index) in rows"
                  :key="entry.id"
                  :class="[`place-${index + 1}`, { mine: store.user && store.user.id === entry.id }]"
                >
                  <td class="col-rank"><span>{{ index + 1 }}</span></td>
                  <td>
                    <router-link :to="`/user/${entry.id}`" class="player">
                      <UserAvatar :avatar="entry.avatar" :size="30" />
                      <span>{{ entry.username }}</span>
                    </router-link>
                  </td>
                  <td v-if="showTrend" class="col-trend">
                    <span :class="['trend', trendOf(entry).kind]" :title="trendOf(entry).label">
                      <span aria-hidden="true">{{ trendOf(entry).text }}</span>
                      <span class="sr-only">{{ trendOf(entry).label }}</span>
                    </span>
                  </td>
                  <td class="col-solved">{{ entry.solvedCount }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section v-if="store.isUserLoggedIn && data && data.me" class="lb-card me-card" data-testid="own-rank">
          <UserAvatar :avatar="store.user && store.user.avatar" :size="56" />
          <div class="me-body">
            <div class="muted me-label">{{ t('leaderboard.me.title', { type: typeName }) }}</div>
            <template v-if="me">
              <div class="me-rank">#{{ me.rank }} <span class="muted">· {{ t('leaderboard.me.solved', { n: me.solvedCount }) }}</span></div>
              <div class="bar"><div :style="{ width: meProgress }"></div></div>
              <div class="muted me-next">
                <template v-if="me.next">{{ t('leaderboard.me.toNext', { n: me.next.solvedCount - me.solvedCount + 1, rank: me.next.rank, name: me.next.username }) }}</template>
                <template v-else>{{ t('leaderboard.me.first') }}</template>
              </div>
              <div v-if="me.hidden" class="muted me-next">{{ t('leaderboard.me.hidden') }}</div>
            </template>
            <div v-else class="me-next">{{ t(period === 'all' ? 'leaderboard.me.none' : 'leaderboard.me.nonePeriod', { type: typeName }) }}</div>
          </div>
          <router-link :to="`/${type}-overview`" class="play">{{ t('leaderboard.me.play') }}</router-link>
        </section>
        <p v-else-if="!store.isUserLoggedIn" class="muted login-hint">
          <router-link to="/login">{{ t('leaderboard.me.login') }}</router-link>
        </p>
      </div>

      <aside class="lb-side">
        <section class="lb-card">
          <h2>{{ t('leaderboard.others') }}</h2>
          <div v-for="other in others" :key="other.type" class="other">
            <button type="button" class="other-title" @click="type = other.type">
              <span class="dot" :style="{ background: TYPE_COLORS[other.type].main }"></span>
              {{ t(`userArea.typePlural.${other.type}`) }}
            </button>
            <ol v-if="other.top.length">
              <li v-for="(entry, index) in other.top" :key="entry.id">
                <span><span class="muted other-rank">{{ index + 1 }}</span><router-link :to="`/user/${entry.id}`">{{ entry.username }}</router-link></span>
                <strong>{{ entry.solvedCount }}</strong>
              </li>
            </ol>
            <p v-else class="muted other-empty">{{ t('leaderboard.empty') }}</p>
          </div>
        </section>
        <i18n-t keypath="leaderboard.privacy" tag="p" class="muted privacy" scope="global">
          <template #link><router-link :to="settingsLink">{{ t('leaderboard.privacyLink') }}</router-link></template>
        </i18n-t>
      </aside>
    </main>
  </div>
</template>

<style lang="scss" scoped>
@use '../styles/user-area-vars' as ua;

.lb-page {
  font-family: ua.$ua-font;
  color: var(--lv-heading, #{ua.$ua-navy});
  background: var(--lv-bg, #{ua.$ua-bg});
  min-height: 100%;
  // .bodyContainer is a flex row: without this the page shrinks to its
  // content and leaves a white strip on the right.
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
}

.lb-container {
  padding: 0 32px;
  box-sizing: border-box;

  @media (max-width: 600px) { padding: 0 14px; }
}

.muted { color: var(--lv-muted, #{ua.$ua-muted}); }

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

// Header: navy band with title, period pills and type tabs.
.lb-header {
  background: ua.$ua-navy;
  color: #ffffff;
}

.lb-header-inner {
  padding-top: 28px;
  padding-bottom: 22px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.lb-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 16px;
  flex-wrap: wrap;

  h1 {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 32px;
    font-weight: 800;
    color: #ffffff;
    svg { color: ua.$ua-amber; }
  }

  p { margin: 6px 0 0; font-size: 17px; color: #d6d1ea; }
}

.periods, .tabs-row { display: flex; gap: 6px; flex-wrap: wrap; }
.tabs-row { gap: 8px; }

.period, .type-tab {
  font: inherit;
  font-weight: 700;
  border-radius: 999px;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.35);
  background: transparent;
  color: #ffffff;

  &:focus-visible { outline: 3px solid ua.$ua-amber; outline-offset: 2px; }
}

.period {
  font-size: 14px;
  min-height: 40px;
  padding: 8px 14px;

  &.active { background: ua.$ua-amber; border-color: ua.$ua-amber; color: ua.$ua-navy; }
}

.type-tab {
  font-size: 16px;
  min-height: 44px;
  padding: 10px 18px;
  display: inline-flex;
  align-items: center;
  gap: 8px;

  &.active { background: #ffffff; border-color: #ffffff; color: ua.$ua-navy; }

  // The navy Logikrätsel dot would vanish on the navy header.
  .dot { box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.85); }
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  display: inline-block;
  flex-shrink: 0;
}

// Content: table + own place on the left, side column on the right.
.lb-main {
  padding-top: 28px;
  padding-bottom: 56px;
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  align-items: flex-start;
}

.lb-content {
  flex: 999 1 520px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.lb-side {
  flex: 1 1 280px;
  max-width: 340px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 24px;

  @media (max-width: 900px) { max-width: none; }
}

.lb-card {
  background: var(--lv-surface, #ffffff);
  border-radius: 16px;
  padding: 20px 22px;
  box-shadow: 0 1px 2px rgba(38, 38, 100, 0.06), 0 4px 16px rgba(38, 38, 100, 0.06);

  h2 {
    margin: 0 0 12px;
    font-size: 20px;
    font-weight: 800;
    color: var(--lv-heading, #{ua.$ua-navy});
  }

  @media (max-width: 600px) { padding: 16px; }
}

.table-wrap { overflow-x: auto; }

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 15px;
}

th {
  padding: 6px 12px 10px;
  border-bottom: 1px solid var(--lv-border, #{ua.$ua-border});
  font-size: 13px;
  font-weight: 700;
  text-align: left;
  color: var(--lv-muted, #{ua.$ua-muted});
}

td {
  padding: 10px 12px;
  vertical-align: middle;
  border-bottom: 1px solid var(--lv-border-soft, #{ua.$ua-border-soft});
}

tbody tr:last-child td { border-bottom: 0; }

.col-rank { width: 56px; font-weight: 800; color: var(--lv-muted, #{ua.$ua-muted}); }
.col-trend { width: 90px; }
.col-solved { text-align: right; font-weight: 800; }
th.col-solved { font-weight: 700; }

tbody tr:hover td { background: var(--lv-surface-hover, #f6f4fc); }

// Gold, silver, bronze: a round badge on the place number.
td.col-rank span {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
}

$medals: (
  1: (#f6d27a, #5a3c00),
  2: (#d9dde6, #343a4c),
  3: (#ecc2a0, #5e3412)
);

@each $place, $c in $medals {
  tr.place-#{$place} td.col-rank span { background: nth($c, 1); color: nth($c, 2); }
}

tr.mine td { background: var(--lv-surface-hover, #f1eefb); }
tr.mine .player span { color: var(--lv-accent-text, #{ua.$ua-purple}); }

.player {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-weight: 700;
  color: var(--lv-heading, #{ua.$ua-navy});
  text-decoration: none;

  &:hover span { text-decoration: underline; }
}

.trend {
  font-size: 14px;
  font-weight: 700;
  &.up { color: var(--lv-success-text, #1f6b45); }
  &.down { color: var(--lv-danger-text, #a04545); }
  &.same { color: var(--lv-muted, #{ua.$ua-muted}); }
  &.new { color: var(--lv-accent-text, #{ua.$ua-purple}); }
}

.empty { margin: 8px 4px; }

.loading { display: flex; justify-content: center; padding: 48px 0; }
.spinner {
  width: 36px;
  height: 36px;
  border: 3px solid var(--lv-border, #{ua.$ua-border});
  border-top-color: ua.$ua-purple;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

// Dein Platz
.me-card {
  display: flex;
  gap: 18px;
  align-items: center;
  flex-wrap: wrap;
}

.me-body { flex: 1 1 260px; min-width: 0; }
.me-label { font-size: 14px; font-weight: 700; }
.me-rank {
  font-size: 28px;
  font-weight: 800;
  line-height: 1.15;
  .muted { font-size: 17px; font-weight: 600; }
}
.me-next { font-size: 14px; margin-top: 6px; }

.bar {
  height: 8px;
  margin-top: 8px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--lv-surface-3, #ece9f6);
  div { height: 100%; background: ua.$ua-purple; }
}

.play {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 18px;
  border-radius: 999px;
  background: ua.$ua-purple;
  color: #ffffff;
  font-weight: 700;
  text-decoration: none;

  &:hover { background: ua.$ua-navy; color: #ffffff; }
}

.login-hint { margin: 0; font-size: 15px; }

// Side column
.other + .other { margin-top: 16px; }

.other-title {
  font: inherit;
  font-weight: 700;
  color: inherit;
  background: none;
  border: 0;
  padding: 0;
  margin-bottom: 4px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;

  &:hover { text-decoration: underline; }
}

.other ol {
  list-style: none;
  margin: 0;
  padding: 0;

  li {
    display: flex;
    justify-content: space-between;
    font-size: 15px;
    padding: 3px 0;
  }

  a { color: var(--lv-heading, #{ua.$ua-navy}); text-decoration: none; }
  a:hover { text-decoration: underline; }
}

.other-rank { display: inline-block; width: 22px; font-weight: 700; }
.other-empty { margin: 0; font-size: 14px; }

.privacy {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  a { color: var(--lv-accent-text, #{ua.$ua-purple}); }
}
</style>
