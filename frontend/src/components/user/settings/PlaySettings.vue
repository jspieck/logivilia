<template>
  <section class="ua-card">
    <h2>{{ t('userArea.settings.sections.raetsel.label') }}</h2>
    <p class="ua-muted ua-intro">{{ t('userArea.settings.play.intro') }}</p>

    <SwitchRow
      v-for="key in SWITCHES"
      :key="key"
      :label="t(`userArea.settings.play.${key}.label`)"
      :desc="t(`userArea.settings.play.${key}.desc`)"
      :model-value="preferences[key]"
      :disabled="saving"
      @update:model-value="value => save({ preferences: { [key]: value } })"
    />

    <div class="ua-setting-row">
      <div>
        <div id="language-label" class="ua-setting-label">{{ t('userArea.settings.play.language') }}</div>
        <div class="ua-muted ua-setting-desc">{{ t('userArea.settings.play.languageDesc') }}</div>
      </div>
      <select class="ua-select" aria-labelledby="language-label" :value="locale" :disabled="saving" @change="changeLocale($event.target.value)">
        <option v-for="l in SUPPORTED_LOCALES" :key="l" :value="l" :lang="l">{{ LOCALE_NAMES[l] }}</option>
      </select>
    </div>

    <div class="ua-setting-row">
      <div>
        <div id="theme-label" class="ua-setting-label">{{ t('userArea.settings.play.theme') }}</div>
        <div class="ua-muted ua-setting-desc">{{ t('userArea.settings.play.themeDesc') }}</div>
      </div>
      <div role="radiogroup" aria-labelledby="theme-label" class="segmented">
        <button
          v-for="theme in THEMES"
          :key="theme"
          type="button"
          role="radio"
          :aria-checked="themePreference === theme ? 'true' : 'false'"
          :disabled="saving"
          @click="changeTheme(theme)"
        >{{ t(`userArea.settings.play.themes.${theme}`) }}</button>
      </div>
    </div>
  </section>
</template>

<script setup>
// Settings › Rätsel-Einstellungen: timer, hiding solved puzzles in the
// overviews, language and light/dark mode – stored in User.preferences so
// they follow the player to every device. Saves each change at once.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { setLocale, SUPPORTED_LOCALES, LOCALE_NAMES } from '@/i18n'
import { settingsOf } from '@/settings/account'
import { setTheme, themePreference } from '@/settings/theme'
import SwitchRow from './SwitchRow.vue'
import { useSettingsSave } from './useSettingsSave'

const emit = defineEmits(['saved'])
const { t, locale } = useI18n()
const { store, saving, save } = useSettingsSave(emit)

const SWITCHES = ['timer', 'hideSolved']
const THEMES = ['light', 'dark', 'system']
const preferences = computed(() => settingsOf(store.user).preferences)

function changeLocale (l) {
  setLocale(l)
  save({ preferences: { locale: l } })
}

function changeTheme (theme) {
  setTheme(theme)
  save({ preferences: { theme } })
}
</script>

<style lang="scss" scoped>
.ua-select {
  font: inherit;
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid var(--lv-border-strong, #d6d1ea);
  min-height: 44px;
  color: inherit;
  background: var(--lv-surface, #fff);
}

.segmented {
  display: flex;
  gap: 4px;
  background: var(--lv-surface-3, #f1eff7);
  padding: 4px;
  border-radius: 10px;
  flex-shrink: 0;

  button {
    font: inherit;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    padding: 8px 12px;
    min-height: 40px;
    border-radius: 8px;
    border: none;
    color: inherit;
    background: transparent;

    &[aria-checked='true'] {
      background: var(--lv-surface, #fff);
      box-shadow: 0 1px 3px rgba(38, 38, 100, 0.15);
    }

    &:focus-visible { outline: 2px solid #7957d5; outline-offset: 1px; }
  }
}
</style>
