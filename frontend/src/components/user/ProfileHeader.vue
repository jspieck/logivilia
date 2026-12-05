<template>
  <header class="profile-header" :class="{ 'has-xp': xp }" :style="{ '--header-bg': headerBg }">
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
          <span class="xp-level">{{ t('userArea.header.level', { level }) }}</span>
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
          <ion-icon name="flame-outline" class="tile-icon is-amber" aria-hidden="true"></ion-icon>
          <div class="tile-value">{{ streak }}</div>
          <div class="tile-label">
            <span class="label-long">{{ t('userArea.header.streak') }}</span>
            <span class="label-short">{{ t('userArea.header.streakShort') }}</span>
          </div>
        </div>
        <div class="stat-tile">
          <ion-icon name="checkmark-outline" class="tile-icon" aria-hidden="true"></ion-icon>
          <div class="tile-value">{{ loading ? '–' : solvedTotal }}</div>
          <div class="tile-label">{{ t('userArea.header.solved') }}</div>
        </div>
        <div v-if="bestRank != null" class="stat-tile">
          <ion-icon name="trophy-outline" class="tile-icon is-amber" aria-hidden="true"></ion-icon>
          <div class="tile-value">#{{ bestRank }}</div>
          <div class="tile-label">
            <span class="label-long">{{ t('userArea.header.bestRank') }}</span>
            <span class="label-short">{{ t('userArea.header.bestRankShort') }}</span>
          </div>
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

</script>

<style lang="scss" scoped>
.profile-header {
  background: var(--header-bg, #262664);
  color: #fff;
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

// Only shown on phones (next to the XP bar there).
.xp-level, .tile-icon, .label-short { display: none; }

// Phones (design: "Profilkopf mobil · B Schlank"): small avatar next to the
// name, level badge before the XP bar, the numbers as one line with icons.
// .identity dissolves so its rows can sit in the header grid.
@media (max-width: 600px) {
  .header-row {
    display: grid;
    grid-template-columns: 56px minmax(0, 1fr);
    column-gap: 12px;
    row-gap: 4px;
    padding-top: 18px;
    padding-bottom: 14px;
  }

  .avatar { grid-column: 1; grid-row: 1 / span 2; align-self: center; }
  .identity { display: contents; }
  .name-row, .pills { grid-column: 2; }
  .name-row { align-self: end; }
  .pills { align-self: start; }
  .xp-row, .tiles { grid-column: 1 / -1; }

  .avatar-circle { width: 56px; height: 56px; border-width: 3px; }
  .level-badge { font-size: 11px; padding: 0 6px; bottom: -8px; }
  .has-xp .level-badge { display: none; }

  .name-row {
    gap: 0 8px;

    h1 { font-size: 22px; line-height: 1.15; min-height: 0; }
    .header-sub { font-size: 14px; }
  }

  // The details as one line of text: "Hamburg · 34 Jahre · Mitglied seit …"
  .pills { gap: 0; font-size: 14px; color: #cfc4f7; }
  .pill {
    background: none;
    padding: 0;
    border-radius: 0;

    & + .pill::before { content: '·'; margin: 0 6px; }
  }

  .xp-row { max-width: none; margin-top: 12px; gap: 10px; }
  .xp-track { height: 8px; }
  .xp-level {
    display: inline-block;
    flex-shrink: 0;
    background: #f2b544;
    color: #262664;
    font-weight: 800;
    font-size: 13px;
    padding: 2px 10px;
    border-radius: 999px;
  }

  .tiles {
    flex-wrap: nowrap;
    justify-content: space-between;
    gap: 8px;
    margin-top: 10px;
    padding-top: 12px;
    border-top: 1px solid rgba(255, 255, 255, 0.14);
  }

  .stat-tile {
    display: flex;
    align-items: center;
    gap: 5px;
    background: none;
    padding: 0;
    min-width: 0;
    border-radius: 0;
    font-size: 15px;

    .tile-value { font-size: 15px; line-height: inherit; }
    .tile-label { font-size: 15px; margin-top: 0; white-space: nowrap; }
  }

  .tile-icon { display: inline-block; flex-shrink: 0; font-size: 17px; color: #a48ced; }
  .tile-icon.is-amber { color: #f2b544; }
  .label-long { display: none; }
  .label-short { display: inline; }
}
</style>
