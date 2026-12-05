<template>
  <section class="times-section" data-testid="best-times">
    <div class="times-head">
      <h3>
        <ion-icon name="stopwatch-outline" aria-hidden="true"></ion-icon>
        {{ t('times.title') }}
        <span v-if="daily" class="daily-tag">{{ t('times.dailyTag') }}</span>
      </h3>
      <div v-if="daily" class="period-switch" role="tablist" :aria-label="t('times.period')">
        <button v-for="p in ['today', 'all']" :key="p" role="tab" :aria-selected="period === p"
                :class="{ active: period === p }" @click="choose(p)">{{ t(`times.periods.${p}`) }}</button>
      </div>
    </div>

    <p v-if="failed && !board" class="muted">{{ t('errors.TIMES_FETCH_FAILED') }}</p>
    <template v-else-if="board">
      <p v-if="!board.entries.length" class="muted">{{ t(period === 'today' ? 'times.emptyToday' : 'times.empty') }}</p>
      <ol v-else class="times-list">
        <li v-for="entry in board.entries" :key="entry.id" :class="{ mine: store.user && store.user.id === entry.id, [`place-${entry.rank}`]: entry.rank <= 3 }">
          <span class="rank">{{ entry.rank }}</span>
          <router-link :to="`/user/${entry.id}`" class="player">
            <UserAvatar :avatar="entry.avatar" :size="24" />
            <span>{{ entry.username }}</span>
          </router-link>
          <span class="time">{{ formatTime(entry.seconds) }}</span>
        </li>
      </ol>
      <p v-if="ownLine" class="own">{{ ownLine }}</p>
      <p class="muted note">{{ t('times.note') }}</p>
    </template>
  </section>
</template>

<script setup>
// Best-time board of one puzzle (GET /puzzles/:id/times): the ten fastest
// solvers and the viewer's own place. For the puzzle of the day it starts on
// today's board. Times set with "Tipp" or "Prüfen" never get here (the board
// sends no time then, see PuzzlePage). `refresh`: change it to reload, e.g.
// after a solve.

import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMainStore } from '@/store/store'
import PuzzleService from '@/services/PuzzleService'
import UserAvatar from '@/components/UserAvatar.vue'
import { formatTime } from './engine/progress'

const props = defineProps({
  puzzleId: { type: Number, required: true },
  refresh: { type: Number, default: 0 }
})

const { t } = useI18n()
const store = useMainStore()
const board = ref(null)
const failed = ref(false)
const daily = ref(false)
const period = ref('all')
// The player picked a period; until then the puzzle of the day opens on today.
let chosen = false

async function load () {
  const id = props.puzzleId
  failed.value = false
  try {
    const { data } = await PuzzleService.times(id, period.value)
    if (id !== props.puzzleId) return
    daily.value = data.daily
    if (data.daily && !chosen && period.value !== 'today') {
      period.value = 'today'
      return load()
    }
    board.value = data
  } catch (error) {
    console.error('Error loading best times:', error)
    failed.value = true
  }
}

function choose (p) {
  chosen = true
  if (period.value === p) return
  period.value = p
  load()
}

const ownLine = computed(() => {
  const me = board.value?.me
  if (!me) return ''
  const listed = board.value.entries.some(e => store.user && e.id === store.user.id)
  if (listed && !me.hidden) return ''
  const line = t('times.own', { rank: me.rank, time: formatTime(me.seconds) })
  return me.hidden ? `${line} ${t('times.ownHidden')}` : line
})

watch(() => props.puzzleId, () => {
  chosen = false
  period.value = 'all'
  board.value = null
  load()
}, { immediate: true })
watch(() => [props.refresh, store.isUserLoggedIn], load)
</script>

<style lang="scss" scoped>
.times-section {
  margin: 20px 0;
  padding-top: 20px;
  border-top: 1px solid var(--lv-border, #eeeeee);
}

.times-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;

  h3 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    font-size: 20px;
  }
}

.daily-tag {
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--lv-warning-soft, #fef3c7);
  color: var(--lv-warning-text, #92400e);
}

.period-switch {
  display: inline-flex;
  border: 1px solid var(--lv-border, #e5e7eb);
  border-radius: 8px;
  overflow: hidden;

  button {
    padding: 4px 12px;
    border: none;
    background: transparent;
    color: var(--lv-text, #374151);
    font: inherit;
    font-size: 14px;
    cursor: pointer;

    &.active {
      background: var(--lv-accent-soft, #e0e7ff);
      color: var(--lv-accent-text, #1e3a8a);
      font-weight: 600;
    }
  }
}

.times-list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-width: 460px;

  li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 8px;
    border-radius: 6px;

    &:nth-child(odd) { background: var(--lv-surface-2, #fafbfc); }
    &.mine { box-shadow: inset 0 0 0 2px var(--lv-accent-soft, #c7d2fe); }
  }

  .rank {
    width: 1.8em;
    text-align: right;
    font-weight: 700;
    color: var(--lv-muted, #6b7280);
    font-variant-numeric: tabular-nums;
  }

  .place-1 .rank { color: #b45309; }
  .place-2 .rank { color: #64748b; }
  .place-3 .rank { color: #9a3412; }

  .player {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex: 1;
    min-width: 0;
    color: var(--lv-text, #374151);

    span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  }

  .time {
    font-variant-numeric: tabular-nums;
    font-weight: 600;
  }
}

.own {
  margin: 10px 0 0;
  font-weight: 600;
}

.muted {
  color: var(--lv-muted, #6b7280);
}

.note {
  margin: 8px 0 0;
  font-size: 13px;
}
</style>
