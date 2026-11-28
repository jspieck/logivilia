<template>
  <header class="profile-header" :style="{ '--header-bg': headerBg }">
    <svg class="header-pattern" aria-hidden="true" width="520" height="220" viewBox="0 0 520 220">
      <g fill="#ffffff">
        <rect v-for="(cell, i) in PATTERN" :key="i" :x="cell[0]" :y="cell[1]" width="26" height="26" rx="4" />
      </g>
    </svg>

    <div class="ua-container header-row">
      <div class="avatar">
        <div class="avatar-circle">
          <img :src="avatarUrl(user.avatar)" :alt="t('user.avatar')" />
        </div>
        <span v-if="level != null" class="level-badge">{{ t('userArea.header.level', { level }) }}</span>
      </div>

      <div class="identity">
        <div class="name-row">
          <h1>{{ user.username }}</h1>
          <span v-if="subtitle" class="header-sub">{{ subtitle }}</span>
        </div>
        <div v-if="!loading" class="pills">
          <span v-if="user.city" class="pill">
            <ion-icon name="location-outline" aria-hidden="true"></ion-icon>{{ user.city }}
          </span>
          <span v-if="user.gender && genderLabel(user.gender)" class="pill">{{ genderLabel(user.gender) }}</span>
          <span v-if="user.birthyear" class="pill">{{ t('user.age', { age }) }}</span>
          <span v-if="user.joined" class="pill">{{ t('userArea.header.memberSince', { date: memberSince }) }}</span>
        </div>
        <div v-if="xp" class="xp-row">
          <div
            class="xp-track" role="progressbar"
            :aria-label="t('userArea.header.xpLabel')"
            :aria-valuenow="xp.current" :aria-valuemin="xp.start || 0" :aria-valuemax="xp.next"
          >
            <div class="xp-fill" :style="{ width: `${xpPercent}%` }"></div>
          </div>
          <span class="xp-text">{{ t('userArea.header.xp', { current: number(xp.current), next: number(xp.next), level: (level || 0) + 1 }) }}</span>
        </div>
      </div>

      <div class="tiles">
        <div v-if="streak != null" class="stat-tile">
          <div class="tile-value">{{ streak }}</div>
          <div class="tile-label">{{ t('userArea.header.streak') }}</div>
        </div>
        <div class="stat-tile">
          <div class="tile-value">{{ loading ? '–' : solvedTotal }}</div>
          <div class="tile-label">{{ t('userArea.header.solved') }}</div>
        </div>
        <div v-if="bestRank != null" class="stat-tile">
          <div class="tile-value">#{{ bestRank }}</div>
          <div class="tile-label">{{ t('userArea.header.bestRank') }}</div>
        </div>
      </div>
    </div>
  </header>
</template>

<script setup>
// Navy profile header of the user area (design: ProfileHeader artboard).
// Level and XP come from the achievements (Phase 4), streak and best rank
// from the dashboard; whatever is null is left out (visitors see only the
// level). The subtitle is the chosen title (Gold tiers), else the role.

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { avatarUrl } from '@/settings/avatars'
import { SETTING_OPTIONS, DEFAULTS } from '@/settings/account'

const props = defineProps({
  user: { type: Object, required: true },
  loading: { type: Boolean, default: false },
  solvedTotal: { type: Number, default: 0 },
  level: { type: Number, default: null },
  // { current, start, next }: total XP, XP where this level began and where
  // the next one begins
  xp: { type: Object, default: null },
  streak: { type: Number, default: null },
  bestRank: { type: Number, default: null }
})

const { t, locale } = useI18n()

const number = n => Number(n || 0).toLocaleString(locale.value)
const xpPercent = computed(() => {
  const { current, start = 0, next } = props.xp || {}
  return next > start ? Math.max(0, Math.min(100, ((current - start) / (next - start)) * 100)) : 0
})
const subtitle = computed(() => (SETTING_OPTIONS.titles.includes(props.user.titleKey)
  ? t(`userArea.achievements.titles.${props.user.titleKey}`)
  : props.user.role || ''))

// Chosen in Settings › Profil (shared/userSettings.json).
const headerBg = computed(() => SETTING_OPTIONS.headerColors[props.user.headerColor] ||
  SETTING_OPTIONS.headerColors[DEFAULTS.headerColor])

// Stored values stay German; only the displayed text is translated.
const GENDER_KEYS = { 'Männlich': 'male', 'Weiblich': 'female', 'Divers': 'diverse' }
const genderLabel = g => (GENDER_KEYS[g] ? t(`user.genders.${GENDER_KEYS[g]}`) : '')

const age = computed(() => new Date().getFullYear() - props.user.birthyear)
const memberSince = computed(() => new Date(props.user.joined)
  .toLocaleDateString(locale.value, { month: '2-digit', year: 'numeric' }))

// Decorative nonogram-like pattern on the right.
const PATTERN = [
  [200, 20], [232, 20], [328, 20], [392, 20], [424, 20],
  [232, 52], [264, 52], [296, 52], [456, 52],
  [168, 84], [296, 84], [328, 84], [360, 84], [424, 84],
  [200, 116], [264, 116], [392, 116], [488, 116],
  [232, 148], [328, 148], [360, 148], [456, 148],
  [296, 180], [392, 180], [424, 180]
]
</script>

<style lang="scss" scoped>
.profile-header {
  background: var(--header-bg, #262664);
  color: #fff;
  position: relative;
  overflow: hidden;
}

.header-pattern {
  position: absolute;
  right: -40px;
  top: 0;
  opacity: 0.18;
  pointer-events: none;
}

.header-row {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  align-items: center;
  padding-top: 32px;
  padding-bottom: 28px;
}

.avatar {
  position: relative;
  flex-shrink: 0;
}

.avatar-circle {
  width: 104px;
  height: 104px;
  border-radius: 50%;
  background: var(--lv-bg, #f4f2fb);
  border: 4px solid #a48ced;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  box-sizing: border-box;

  img { width: 100%; height: 100%; object-fit: cover; }
}

.level-badge {
  position: absolute;
  bottom: -6px;
  left: 50%;
  transform: translateX(-50%);
  background: #f2b544;
  color: #262664;
  font-weight: 800;
  font-size: 13px;
  padding: 2px 10px;
  border-radius: 999px;
  white-space: nowrap;
  border: 2px solid var(--header-bg, #262664);
}

.identity {
  flex: 1 1 320px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.name-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 12px;

  h1 {
    margin: 0;
    font-size: 32px;
    font-weight: 800;
    letter-spacing: -0.01em;
    min-height: 1.2em;
    color: #fff;
    overflow-wrap: anywhere;
  }

  .header-sub { font-size: 15px; font-weight: 600; color: #cfc4f7; }
}

.pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 14px;
}

.pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: rgba(255, 255, 255, 0.12);
  padding: 4px 12px;
  border-radius: 999px;
}

.xp-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 6px;
  max-width: 440px;
}

.xp-track {
  flex-grow: 1;
  height: 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  overflow: hidden;
}

.xp-fill { height: 100%; background: #f2b544; border-radius: 999px; }
.xp-text { font-size: 13px; color: #e4ddfb; white-space: nowrap; }

.tiles {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.stat-tile {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 14px;
  padding: 12px 18px;
  min-width: 96px;

  .tile-value { font-size: 26px; font-weight: 800; line-height: 1; }
  .tile-label { font-size: 13px; color: #e4ddfb; margin-top: 4px; }
}

@media (max-width: 600px) {
  .header-row { padding-top: 20px; padding-bottom: 20px; gap: 16px; }
  .avatar-circle { width: 80px; height: 80px; }
  .name-row h1 { font-size: 26px; }
}
</style>
