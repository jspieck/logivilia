<template>
  <section class="ua-card">
    <h2>{{ t('userArea.settings.sections.profil.label') }}</h2>
    <p class="ua-muted ua-intro">{{ t('userArea.settings.profileIntro') }}</p>

    <form @submit.prevent="save">
      <div id="avatar-label" class="group-label">{{ t('userArea.settings.profile.picture') }}</div>
      <div role="radiogroup" aria-labelledby="avatar-label" class="avatar-grid">
        <button
          v-for="key in SETTING_OPTIONS.avatars"
          :key="key"
          type="button"
          role="radio"
          class="avatar-option"
          :class="{ selected: form.avatar === key }"
          :aria-checked="form.avatar === key ? 'true' : 'false'"
          @click="form.avatar = key"
        >
          <img :src="avatarUrl(key)" alt="" width="46" height="46" />
          <span>{{ t(`userArea.settings.avatars.${key}`) }}</span>
        </button>
      </div>

      <div id="color-label" class="group-label">{{ t('userArea.settings.profile.headerColor') }}</div>
      <div role="radiogroup" aria-labelledby="color-label" class="color-row">
        <button
          v-for="(hex, key) in SETTING_OPTIONS.headerColors"
          :key="key"
          type="button"
          role="radio"
          class="color-option"
          :class="{ selected: form.headerColor === key }"
          :style="{ background: hex }"
          :aria-checked="form.headerColor === key ? 'true' : 'false'"
          :aria-label="t(`userArea.settings.headerColors.${key}`)"
          :title="t(`userArea.settings.headerColors.${key}`)"
          @click="form.headerColor = key"
        ></button>
      </div>

      <div class="fields">
        <label class="ua-field">
          {{ t('userArea.settings.profile.username') }}
          <input :value="store.user?.username" disabled />
          <span class="ua-muted hint">{{ t('userArea.settings.profile.usernameFixed') }}</span>
        </label>
        <label class="ua-field">
          {{ t('user.city') }}
          <input v-model="form.city" :maxlength="SETTING_OPTIONS.cityMax" :placeholder="t('user.cityPlaceholder')" />
        </label>
        <label class="ua-field">
          {{ t('user.gender') }}
          <select v-model="form.gender">
            <option v-for="g in SETTING_OPTIONS.genders" :key="g" :value="g">{{ genderLabel(g) }}</option>
          </select>
        </label>
        <label class="ua-field">
          {{ t('user.birthyear') }}
          <select v-model="form.birthyear">
            <option :value="null">{{ t('user.genders.unspecified') }}</option>
            <option v-for="year in years" :key="year" :value="year">{{ year }}</option>
          </select>
        </label>
        <label class="ua-field">
          {{ t('userArea.settings.profile.favoriteType') }}
          <select v-model="form.favoriteType">
            <option :value="null">{{ t('userArea.settings.profile.noFavorite') }}</option>
            <option v-for="type in SETTING_OPTIONS.favoriteTypes" :key="type" :value="type">{{ t(`userArea.typePlural.${type}`) }}</option>
          </select>
        </label>
        <label class="ua-field">
          {{ t('userArea.settings.profile.title') }}
          <select v-model="form.titleKey" :disabled="!titleChoices.length" data-field="titleKey">
            <option :value="null">{{ t('userArea.settings.profile.noTitle') }}</option>
            <option v-for="key in titleChoices" :key="key" :value="key">{{ t(`userArea.achievements.titles.${key}`) }}</option>
          </select>
          <span class="ua-muted hint">
            {{ titleChoices.length ? t('userArea.settings.profile.titleHintUnlocked', { count: titleChoices.length }) : t('userArea.settings.profile.titleHint') }}
          </span>
        </label>
      </div>

      <label class="ua-field bio">
        {{ t('user.about') }}
        <textarea v-model="form.bio" rows="3" :maxlength="SETTING_OPTIONS.bioMax" :placeholder="t('user.aboutPlaceholder')"></textarea>
        <span class="ua-muted hint count">{{ t('userArea.settings.profile.bioCount', { count: form.bio.length, max: SETTING_OPTIONS.bioMax }) }}</span>
      </label>

      <div class="actions">
        <button type="button" class="ua-btn" :disabled="!dirty || saving" @click="reset">{{ t('userArea.settings.profile.discard') }}</button>
        <button type="submit" class="ua-btn is-primary" :disabled="!dirty || saving">{{ t('userArea.settings.profile.save') }}</button>
      </div>
    </form>
  </section>
</template>

<script setup>
// Settings › Profil: avatar, header colour, the profile fields and
// "Über mich". Saved together with "Profil speichern" (PATCH /users/:id).
// Titles: one per badge, unlocked by its Gold tier (shared/achievements.js);
// only unlocked ones can be chosen, the backend checks this too.
import { computed, reactive, watch } from 'vue'
import { ACHIEVEMENTS } from '@shared/achievements.js'
import { useUserArea } from '../userArea'
import { useI18n } from 'vue-i18n'
import { SETTING_OPTIONS, settingsOf } from '@/settings/account'
import { avatarUrl } from '@/settings/avatars'
import { useSettingsSave } from './useSettingsSave'
import { useUnsavedChanges } from '@/composables/useUnsavedChanges'

const emit = defineEmits(['saved'])
const { t } = useI18n()
const { store, saving, save: saveChanges } = useSettingsSave(emit)
const { achievements } = useUserArea()

// Titles of badges with Gold, in the order of the badges; the stored one
// stays listed even before the achievements have loaded.
const titleChoices = computed(() => {
  const gold = new Set((achievements.value?.badges || []).filter(b => b.tier === 3).map(b => b.key))
  const list = ACHIEVEMENTS.filter(a => gold.has(a.key)).map(a => a.title)
  const current = store.user?.titleKey
  return current && SETTING_OPTIONS.titles.includes(current) && !list.includes(current) ? [current, ...list] : list
})

// Stored values stay German; only the displayed text is translated.
const GENDER_KEYS = { '': 'unspecified', 'Männlich': 'male', 'Weiblich': 'female', 'Divers': 'diverse' }
const genderLabel = g => t(`user.genders.${GENDER_KEYS[g] || 'unspecified'}`)

const thisYear = new Date().getFullYear()
const years = Array.from({ length: thisYear - 1900 }, (_, i) => thisYear - i)

const FIELDS = ['avatar', 'headerColor', 'city', 'gender', 'birthyear', 'favoriteType', 'titleKey', 'bio']

function fromUser (u) {
  const s = settingsOf(u)
  return {
    avatar: s.avatar,
    headerColor: s.headerColor,
    city: u?.city || '',
    gender: GENDER_KEYS[u?.gender] ? u.gender : '',
    birthyear: u?.birthyear || null,
    favoriteType: u?.favoriteType || null,
    titleKey: u?.titleKey || null,
    bio: u?.bio || ''
  }
}

const form = reactive(fromUser(store.user))
const stored = computed(() => fromUser(store.user))
const dirty = computed(() => FIELDS.some(f => form[f] !== stored.value[f]))

const reset = () => Object.assign(form, fromUser(store.user))
// Another section, another page or closing the tab: ask first.
useUnsavedChanges(dirty, () => t('userArea.settings.profile.unsavedConfirm'))
// The store's user is replaced at any time (App.vue refreshes it on start,
// another tab changes it): fields the user has edited stay, the others follow.
watch(() => store.user, (user, old) => {
  if (user?.id !== old?.id) return reset()
  const before = fromUser(old)
  const now = fromUser(user)
  for (const f of FIELDS) if (form[f] === before[f]) form[f] = now[f]
})

async function save () {
  const changes = Object.fromEntries(FIELDS.filter(f => form[f] !== stored.value[f]).map(f => [f, form[f]]))
  if (!await saveChanges(changes)) return
  // Show what the server stored (it trims, for example), but keep what was
  // typed while saving.
  for (const f of Object.keys(changes)) if (form[f] === changes[f]) form[f] = stored.value[f]
}
</script>

<style lang="scss" scoped>
.group-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--lv-text-soft, #3b3f5c);
  margin-bottom: 10px;
}

.avatar-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 24px;
}

.avatar-option {
  width: 84px;
  height: 90px;
  border-radius: 16px;
  cursor: pointer;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  background: var(--lv-surface-2, #faf9fd);
  border: 2px solid var(--lv-border, #e6e3f2);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  color: var(--lv-text-soft, #3b3f5c);
  padding: 0;

  img { border-radius: 37%; }

  &.selected {
    background: var(--lv-accent-soft, #efeafc);
    border: 3px solid #7957d5;
  }

  &:focus-visible { outline: 2px solid #7957d5; outline-offset: 2px; }
}

.color-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 24px;
}

.color-option {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  cursor: pointer;
  border: 3px solid var(--lv-surface, #fff);
  box-shadow: 0 0 0 1px var(--lv-border-strong, #d6d1ea);

  &.selected { border-color: #f2b544; }
  &:focus-visible { outline: 2px solid #7957d5; outline-offset: 2px; }
}

.fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.hint { font-weight: 400; font-size: 13px; }
.bio { margin-top: 16px; }
.count { text-align: right; }

.actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 12px;
}
</style>
