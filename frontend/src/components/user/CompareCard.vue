<template>
  <section v-if="data" class="ua-card compare-card" data-testid="compare">
    <div class="compare-head">
      <h2>{{ t('userArea.compare.title', { name: data.them.username }) }}</h2>
      <span class="ua-muted only-you">{{ t('userArea.compare.onlyYou') }}</span>
    </div>
    <div class="compare-grid">
      <div class="side me"><UserAvatar :avatar="data.me.avatar" :size="28" />{{ t('userArea.compare.you') }}</div>
      <span></span>
      <div class="side them">{{ data.them.username }}<UserAvatar :avatar="data.them.avatar" :size="28" /></div>

      <div v-for="row in rows" :key="row.label" class="compare-row">
        <div class="bar-cell">
          <div class="track reverse"><div class="fill" :class="row.meWins ? 'me-win' : 'me-lose'" :style="{ width: row.meW }"></div></div>
          <span class="value">{{ row.me }}</span>
        </div>
        <span class="ua-muted row-label">{{ row.label }}</span>
        <div class="bar-cell">
          <span class="value">{{ row.them }}</span>
          <div class="track"><div class="fill" :class="row.themWins ? 'them-win' : 'them-lose'" :style="{ width: row.themW }"></div></div>
        </div>
      </div>
    </div>
    <p v-if="data.shared && data.shared.count" class="ua-muted shared">
      <i18n-t keypath="userArea.compare.shared" scope="global">
        <template #count><strong>{{ t('userArea.compare.sharedCount', { n: integer(data.shared.count) }, data.shared.count) }}</strong></template>
        <template #faster>{{ integer(data.shared.meFaster) }}</template>
      </i18n-t>
    </p>
    <p v-else-if="data.shared" class="ua-muted shared">{{ t('userArea.compare.noShared') }}</p>
  </section>
  <p v-else-if="error" class="ua-card ua-muted" role="alert">{{ error }}</p>
</template>

<script setup>
// "Du vs. X" on someone else's public profile, for logged-in players (design:
// Public artboard). Data from GET /users/:id/compare; only shown while the
// other player's stats flag is on. Bars: the better value is full and in the
// player's colour (purple for you, navy for them), the other one muted.
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '@/i18n'
import UserService from '@/services/UserService'
import { PUZZLE_TYPES } from '@/puzzles/typeColors'
import UserAvatar from '@/components/UserAvatar.vue'
import { clock, integer as formatInteger } from './format'

const props = defineProps({
  userId: { type: [Number, String], required: true }
})

const { t, locale } = useI18n()
const integer = n => formatInteger(n, locale.value)

const data = ref(null)
const error = ref('')

async function load () {
  data.value = null
  error.value = ''
  try {
    data.value = (await UserService.compare(props.userId)).data
  } catch (err) {
    // 403: the player hides their statistics – then there is no card.
    if (err?.response?.status !== 403) error.value = apiErrorMessage(err)
  }
}

watch(() => props.userId, load, { immediate: true })

function row (label, me, them, meText, themText, lowerIsBetter = false) {
  const a = Number(me) || 0
  const b = Number(them) || 0
  const max = Math.max(a, b)
  const min = Math.min(a, b)
  const share = n => {
    if (!n) return '0%'
    return `${Math.round((lowerIsBetter ? min / n : n / max) * 100)}%`
  }
  const meWins = lowerIsBetter ? a > 0 && (a < b || !b) : a > b
  const themWins = lowerIsBetter ? b > 0 && (b < a || !a) : b > a
  return { label, me: meText, them: themText, meW: share(a), themW: share(b), meWins, themWins }
}

const days = n => t('userArea.compare.days', { n: integer(n) }, n)

const rows = computed(() => {
  const d = data.value
  if (!d) return []
  const list = PUZZLE_TYPES.map(type => row(
    t('userArea.compare.solvedOf', { type: t(`userArea.typePlural.${type}`) }),
    d.solved.me[type], d.solved.them[type], integer(d.solved.me[type]), integer(d.solved.them[type])
  ))
  if (d.bestTime) {
    list.push(row(
      t('userArea.compare.bestTime', { category: t(`userArea.stats.categories.${d.bestTime.category}`) }),
      d.bestTime.me, d.bestTime.them, clock(d.bestTime.me), clock(d.bestTime.them), true
    ))
  }
  list.push(row(t('userArea.compare.streak'), d.longestStreak.me, d.longestStreak.them, days(d.longestStreak.me), days(d.longestStreak.them)))
  list.push(row(t('userArea.compare.gold'), d.gold.me, d.gold.them, integer(d.gold.me), integer(d.gold.them)))
  return list
})
</script>

<style lang="scss" scoped>
.compare-card { border: 2px solid var(--lv-accent-soft, #cdbff3); }

.compare-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 8px;
  margin-bottom: 14px;

  h2 { margin: 0; font-size: 22px; font-weight: 800; color: var(--lv-heading, #262664); }
}

.only-you { font-size: 14px; }

.compare-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 10px 16px;
  align-items: center;
  color: var(--lv-heading, #262664);
}

.side {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 800;
  min-width: 0;
  overflow-wrap: anywhere;

  &.them { justify-content: flex-end; }
}

.compare-row { display: contents; }

.bar-cell { display: flex; align-items: center; gap: 8px; min-width: 0; }

.track {
  flex-grow: 1;
  height: 10px;
  border-radius: 999px;
  background: var(--lv-surface-3, #ece9f6);
  overflow: hidden;
  display: flex;

  &.reverse { justify-content: flex-end; }
}

.fill { height: 100%; border-radius: 999px; }
.me-win { background: #7957d5; }
.me-lose { background: #b9addf; }
.them-win { background: var(--lv-heading, #262664); }
.them-lose { background: #9a97ab; }

.value { font-weight: 800; min-width: 52px; font-variant-numeric: tabular-nums; }
.bar-cell:first-child .value { text-align: right; }

.row-label { font-size: 13px; font-weight: 700; text-align: center; max-width: 150px; }

.shared { margin: 16px 0 0; font-size: 14px; strong { color: var(--lv-heading, #262664); } }

@media (max-width: 600px) {
  .compare-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); > span:empty { display: none; } }
  .compare-row { display: grid; grid-column: 1 / -1; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 4px 28px; }
  .row-label { grid-column: 1 / -1; grid-row: 1; text-align: center; max-width: none; }
  .value { min-width: 40px; }
}
</style>
