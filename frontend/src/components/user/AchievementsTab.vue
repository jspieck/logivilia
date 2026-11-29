<template>
  <p v-if="achievementsError" class="ua-card error-text" role="alert">{{ achievementsError }}</p>
  <LoadingBlocks v-else-if="!achievements" :rows="[[160, 160], [190, 190, 190]]" />
  <div v-else class="achievements">
    <div class="top-row">
      <!-- Deine Stufen -->
      <section class="ua-card tiers-card">
        <div class="card-head">
          <h2>{{ t('userArea.achievements.yourTiers') }}</h2>
          <span class="ua-muted small">{{ t('userArea.achievements.earned', { earned: achievements.earned, total: achievements.total }) }}</span>
        </div>
        <div class="medal-counts">
          <div v-for="tier in [3, 2, 1]" :key="tier" class="medal-count" :class="`ua-tier-${tier}`">
            <span class="count-dot" aria-hidden="true"></span>
            <div>
              <div class="count-value">{{ tierCounts[tier - 1] }}</div>
              <div class="count-label">{{ tierName(tier) }}</div>
            </div>
          </div>
        </div>
        <div>
          <div
            class="bar-track" role="progressbar"
            :aria-label="t('userArea.achievements.earned', { earned: achievements.earned, total: achievements.total })"
            :aria-valuenow="achievements.earned" aria-valuemin="0" :aria-valuemax="achievements.total"
          >
            <div class="bar-fill" :style="{ width: `${(achievements.earned / achievements.total) * 100}%` }"></div>
          </div>
          <p class="ua-muted small xp-note">
            {{ t('userArea.achievements.xpFromTiers', { xp: integer(level.fromTiers, locale) }) }}
            {{ t('userArea.achievements.xpFromSolves', { xp: integer(level.fromSolves, locale), count: level.fromSolves / SOLVE_XP }) }}
          </p>
        </div>
      </section>

      <!-- Fast geschafft -->
      <section class="ua-card almost-card">
        <h2>{{ t('userArea.achievements.almost') }}</h2>
        <p v-if="!almost.length" class="ua-muted">{{ t('userArea.achievements.almostNone') }}</p>
        <div v-else class="almost-grid">
          <div v-for="{ badge, def } in almost" :key="badge.key" class="almost-item">
            <div class="almost-head">
              <span class="ua-medal is-small" :class="`ua-tier-${badge.tier}`" aria-hidden="true">{{ glyph(def, badge) }}</span>
              <div>
                <div class="strong">{{ t('userArea.achievements.toTier', { name: name(def.key), tier: tierName(badge.tier + 1) }) }}</div>
                <div class="ua-muted small">{{ missingText(def, badge) }}</div>
              </div>
            </div>
            <div class="bar-track thin"><div class="bar-fill" :style="{ width: pct(def, badge) }"></div></div>
          </div>
        </div>
      </section>
    </div>

    <div class="filter-row">
      <div role="group" :aria-label="t('userArea.achievements.category')" class="filters">
        <button
          v-for="cat in ['all', ...CATEGORIES]" :key="cat" type="button" class="filter"
          :aria-pressed="String(category === cat)" @click="category = cat"
        >
          {{ t(`userArea.achievements.categories.${cat}`) }}
        </button>
      </div>
      <span class="ua-muted small">{{ t('userArea.achievements.pinnedCount', { count: pinned.length, max: SETTING_OPTIONS.pinnedMax }) }}</span>
    </div>
    <p v-if="pinError" class="error-text small" role="alert">{{ pinError }}</p>

    <!-- Alle Erfolge -->
    <section :aria-label="t('userArea.tabs.achievements')" class="badge-grid">
      <article v-for="{ badge, def } in shown" :key="badge.key" class="ua-card badge-card" :data-badge="badge.key">
        <div class="badge-head">
          <span class="ua-medal" :class="`ua-tier-${badge.tier}`" aria-hidden="true">{{ glyph(def, badge) }}</span>
          <div class="badge-name">
            <div class="name-row">
              <strong>{{ name(def.key) }}</strong>
              <span class="ua-tier-pill" :class="`ua-tier-${badge.tier}`">{{ tierName(badge.tier) }}</span>
              <span v-if="isRare(badge)" class="rare-pill">{{ t('userArea.achievements.rare') }}</span>
            </div>
            <div class="ua-muted desc">{{ desc(def.key) }}</div>
          </div>
          <button
            type="button" class="pin-button"
            :aria-pressed="String(pinned.includes(badge.key))"
            :aria-label="t(pinned.includes(badge.key) ? 'userArea.achievements.unpin' : 'userArea.achievements.pin', { name: name(def.key) })"
            :title="pinTitle(badge)"
            :disabled="pinDisabled(badge)"
            @click="togglePin(badge.key)"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" :fill="pinned.includes(badge.key) ? '#f2b544' : 'none'" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
              <path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z"></path>
            </svg>
          </button>
        </div>

        <ol class="tier-list">
          <li v-for="(goal, i) in def.goals" :key="i" class="tier-box" :class="[`ua-tier-${i + 1}`, { reached: i < badge.tier }]">
            <div class="tier-label"><span class="tier-dot" aria-hidden="true"></span>{{ tierName(i + 1) }}</div>
            <div class="tier-goal">{{ goalText(def, i) }}</div>
            <div v-if="achievements.rarity?.players" class="ua-muted tier-rarity">{{ t('userArea.achievements.ofPlayers', { share: percentText(share(badge.key, i), locale) }) }}</div>
          </li>
        </ol>

        <div v-if="badge.tier < 3">
          <div class="progress-row">
            <span class="ua-muted">{{ progressText(def, badge) }}</span>
            <span class="strong">+{{ def.xp[badge.tier] }} XP</span>
          </div>
          <div class="bar-track thin"><div class="bar-fill" :style="{ width: pct(def, badge) }"></div></div>
        </div>
        <div v-else class="maxed">{{ t('userArea.achievements.maxed', { note: maxedText(def, badge) }) }}</div>
      </article>
    </section>

    <!-- Vitrine -->
    <section class="ua-card showcase">
      <div>
        <h2>{{ t('userArea.achievements.showcase') }}</h2>
        <p class="ua-muted showcase-text">{{ t('userArea.achievements.showcaseText', { max: SETTING_OPTIONS.pinnedMax }) }}</p>
      </div>
      <div class="showcase-slots">
        <template v-for="i in SETTING_OPTIONS.pinnedMax" :key="i">
          <span
            v-if="pinnedBadges[i - 1]"
            class="ua-medal is-medium" :class="`ua-tier-${pinnedBadges[i - 1].badge.tier}`"
            :title="name(pinnedBadges[i - 1].def.key)" role="img" :aria-label="name(pinnedBadges[i - 1].def.key)"
          >{{ glyph(pinnedBadges[i - 1].def, pinnedBadges[i - 1].badge) }}</span>
          <span v-else class="empty-slot" :title="t('userArea.achievements.freeSlot')" role="img" :aria-label="t('userArea.achievements.freeSlot')">+</span>
        </template>
      </div>
    </section>
  </div>
</template>

<script setup>
// Erfolge (design: Achievements artboard): reached tiers, the badges closest
// to their next tier, all 15 badges with goals, rarity and progress, and the
// Vitrine (up to 3 pinned badges, saved as pinnedAchievements via
// PATCH /users/:id). Data: GET /users/:id/achievements, loaded by UserLayout.

import { ref, computed } from 'vue'
import LoadingBlocks from './LoadingBlocks.vue'
import { CATEGORIES, SOLVE_XP } from '@shared/achievements.js'
import { useUserArea } from './userArea'
import { useAchievementText, achievementByKey, progressShare, closest, percentText, RARE_PERCENT } from './achievementText'
import { integer } from './format'
import { SETTING_OPTIONS, saveSettings } from '@/settings/account'
import { apiErrorMessage } from '@/i18n'
import { useMainStore } from '@/store/store'

const store = useMainStore()
const { achievements, achievementsError, setPinned } = useUserArea()
const { t, locale, tierName, name, desc, goalText, glyph, progressText, missingText, maxedText } = useAchievementText()

const category = ref('all')
const pinError = ref('')
const saving = ref(false)

const level = computed(() => achievements.value.level)
const badges = computed(() => achievements.value.badges
  .map(badge => ({ badge, def: achievementByKey(badge.key) }))
  .filter(b => b.def))
const shown = computed(() => badges.value.filter(b => category.value === 'all' || b.def.category === category.value))
const almost = computed(() => closest(achievements.value.badges, 3))
const pinned = computed(() => achievements.value.pinned || [])
const pinnedBadges = computed(() => pinned.value.map(key => badges.value.find(b => b.badge.key === key)).filter(Boolean))

// Bronze, Silber, Gold: how many badges reached at least that tier.
const tierCounts = computed(() => [1, 2, 3].map(tier => achievements.value.badges.filter(b => b.tier >= tier).length))

const share = (key, index) => achievements.value.rarity?.shares?.[key]?.[index] ?? null
const isRare = badge => badge.tier > 0 && achievements.value.rarity?.players > 0 && share(badge.key, badge.tier - 1) < RARE_PERCENT
const pct = (def, badge) => `${(progressShare(def, badge) * 100).toFixed(1)}%`

const full = computed(() => pinned.value.length >= SETTING_OPTIONS.pinnedMax)
const pinDisabled = badge => saving.value || (!pinned.value.includes(badge.key) && (badge.tier === 0 || full.value))
function pinTitle (badge) {
  if (pinned.value.includes(badge.key)) return t('userArea.achievements.unpin', { name: name(badge.key) })
  if (badge.tier === 0) return t('userArea.achievements.pinLocked')
  if (full.value) return t('userArea.achievements.pinFull', { max: SETTING_OPTIONS.pinnedMax })
  return t('userArea.achievements.pin', { name: name(badge.key) })
}

async function togglePin (key) {
  const next = pinned.value.includes(key) ? pinned.value.filter(k => k !== key) : [...pinned.value, key]
  saving.value = true
  pinError.value = ''
  try {
    await saveSettings(store, { pinnedAchievements: next })
    setPinned(next)
  } catch (err) {
    pinError.value = apiErrorMessage(err)
  } finally {
    saving.value = false
  }
}
</script>

<style lang="scss" scoped>
@use '../../styles/user-area-vars' as ua;

.achievements { display: flex; flex-direction: column; gap: 24px; }
.small { font-size: 14px; }
.strong { font-weight: 700; }
.error-text { color: var(--lv-danger-text, #b42318); }

h2 { margin: 0 0 14px; font-size: 18px; font-weight: 700; color: var(--lv-heading, #262664); }

.top-row { display: flex; flex-wrap: wrap; gap: 24px; }

.tiers-card { flex: 1 1 360px; display: flex; flex-direction: column; gap: 16px; }
.card-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.card-head h2 { margin: 0; }

.medal-counts { display: flex; gap: 12px; }

.medal-count {
  flex: 1 1 0;
  border-radius: 14px;
  background: var(--ua-tier-soft);
  padding: 14px;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.count-dot {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--ua-tier-metal);
  border: 2px solid var(--ua-tier-edge);
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.35), 0 1px 3px rgba(20, 16, 60, 0.18);
  box-sizing: border-box;
}

.count-value { font-size: 24px; font-weight: 800; line-height: 1; color: var(--lv-heading, #262664); }
.count-label { font-size: 13px; font-weight: 700; color: var(--ua-tier-text); }

.bar-track {
  height: 10px;
  background: var(--lv-surface-3, #ece9f6);
  border-radius: 999px;
  overflow: hidden;

  &.thin { height: 8px; }
}

.bar-fill { height: 100%; background: ua.$ua-purple; border-radius: 999px; }
.xp-note { margin: 6px 0 0; font-size: 13px; }

.almost-card { flex: 2 1 480px; }

.almost-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 14px;
}

.almost-item {
  border: 1px solid var(--lv-border, #e6e3f2);
  border-radius: 12px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.almost-head { display: flex; gap: 10px; align-items: center; }

.filter-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.filters { display: flex; gap: 6px; flex-wrap: wrap; }

.filter {
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  padding: 8px 14px;
  border-radius: 999px;
  cursor: pointer;
  min-height: 40px;
  border: 1px solid var(--lv-border-strong, #d6d1ea);
  background: var(--lv-surface, #fff);
  color: var(--lv-heading, #262664);

  &[aria-pressed='true'] { border-color: ua.$ua-navy; background: ua.$ua-navy; color: #fff; }
  &:focus-visible { outline: 2px solid ua.$ua-purple; outline-offset: 2px; }
}

[data-theme='dark'] .filter[aria-pressed='true'] { border-color: ua.$ua-purple; background: ua.$ua-purple; }

.badge-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 16px;
}

.badge-card { padding: 18px; display: flex; flex-direction: column; gap: 14px; }
.badge-head { display: flex; gap: 14px; align-items: center; }
.badge-name { flex-grow: 1; min-width: 0; }
.name-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.name-row strong { font-size: 17px; color: var(--lv-heading, #262664); }
.desc { font-size: 14px; }

.rare-pill {
  font-size: 12px;
  font-weight: 700;
  padding: 1px 8px;
  border-radius: 999px;
  background: ua.$ua-navy;
  color: #fff;
}

[data-theme='dark'] .rare-pill { background: var(--lv-accent-soft); color: var(--lv-accent-text); }

.pin-button {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--lv-border-strong, #d6d1ea);
  background: var(--lv-surface, #fff);
  color: var(--lv-muted, #5b5f7a);

  &[aria-pressed='true'] { border-color: #a06a00; background: var(--lv-warning-soft, #fdf1d6); color: var(--lv-warning-text, #6e4a00); }
  &:disabled { opacity: 0.4; cursor: not-allowed; }
  &:focus-visible { outline: 2px solid ua.$ua-purple; outline-offset: 2px; }
}

.tier-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.tier-box {
  border-radius: 10px;
  padding: 8px 10px;
  background: var(--lv-surface-2, #faf9fd);
  border: 1px solid var(--lv-border, #e6e3f2);

  .tier-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--lv-border-strong, #d6d1ea); }
  .tier-label { display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 800; color: var(--lv-muted, #5b5f7a); }

  &.reached {
    background: var(--ua-tier-soft);
    border-color: var(--ua-tier-edge);

    .tier-dot { background: var(--ua-tier-metal); box-shadow: 0 0 0 1px var(--ua-tier-edge); }
    .tier-label { color: var(--ua-tier-text); }
  }
}

.tier-goal { font-size: 14px; font-weight: 700; margin-top: 2px; color: var(--lv-heading, #262664); overflow-wrap: anywhere; }
.tier-rarity { font-size: 12px; }

.progress-row { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; margin-bottom: 4px; }
.maxed { font-size: 13px; font-weight: 700; color: var(--lv-success-text, #1f6b45); }

.showcase { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
.showcase h2 { margin-bottom: 4px; }
.showcase-text { margin: 0; font-size: 15px; }
.showcase-slots { display: flex; gap: 10px; }

.empty-slot {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  border: 2px dashed var(--lv-border-strong, #b9addf);
  color: var(--lv-muted, #5b5f7a);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 18px;
  box-sizing: border-box;
}

@media (max-width: 420px) {
  .badge-grid { grid-template-columns: minmax(0, 1fr); }
  .medal-counts { gap: 8px; }
  .medal-count { padding: 10px; flex-direction: column; align-items: flex-start; }
}
</style>
