<template>
  <div class="settings">
    <nav :aria-label="t('userArea.settings.menuLabel')" class="ua-card settings-menu">
      <router-link
        v-for="section in SETTINGS_SECTIONS"
        :key="section"
        :to="{ name: 'UserSettings', params: { id: route.params.id, section } }"
        class="menu-item"
        :class="{ active: section === current }"
        :aria-current="section === current ? 'page' : undefined"
      >
        <span class="section-name">{{ t(`userArea.settings.sections.${section}.label`) }}</span>
        <span class="section-hint ua-muted">{{ t(`userArea.settings.sections.${section}.hint`) }}</span>
      </router-link>
    </nav>

    <div class="settings-body">
      <div v-if="saved" class="saved-bar" role="status">
        <span>{{ t('userArea.settings.saved') }}</span>
        <button type="button" @click="saved = false">{{ t('userArea.settings.close') }}</button>
      </div>
      <component :is="SECTION_COMPONENTS[current]" @saved="saved = true" />
    </div>
  </div>
</template>

<script setup>
// Einstellungen: side menu, one section at a time (/einstellungen/:section).
// Every section saves through PATCH /users/:id (or its own account
// endpoint) and emits 'saved', which shows the green bar on top.
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { SETTINGS_SECTIONS } from './userArea'
import ProfileSettings from './settings/ProfileSettings.vue'
import AccountSettings from './settings/AccountSettings.vue'
import PrivacySettings from './settings/PrivacySettings.vue'
import PlaySettings from './settings/PlaySettings.vue'
import NotificationSettings from './settings/NotificationSettings.vue'
import DataSettings from './settings/DataSettings.vue'

const { t } = useI18n()
const route = useRoute()

const SECTION_COMPONENTS = {
  profil: ProfileSettings,
  konto: AccountSettings,
  privatsphaere: PrivacySettings,
  raetsel: PlaySettings,
  benachrichtigungen: NotificationSettings,
  daten: DataSettings
}

const current = computed(() => {
  const section = String(route.params.section || SETTINGS_SECTIONS[0])
  return SECTION_COMPONENTS[section] ? section : SETTINGS_SECTIONS[0]
})

const saved = ref(false)
watch(current, () => { saved.value = false })
</script>

<style lang="scss" scoped>
.settings {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  align-items: flex-start;
}

.settings-menu {
  flex: 1 1 240px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.menu-item {
  display: block;
  padding: 10px 14px;
  border-radius: 10px;
  min-height: 52px;
  color: var(--lv-heading, #262664) !important;
  text-decoration: none;

  &:hover { background: var(--lv-surface-hover, #faf9fd); }

  &.active {
    background: var(--lv-accent-soft, #efeafc);

    .section-name { color: var(--lv-accent-text, #5b3fb8); }
  }
}

.section-name { display: block; font-weight: 700; font-size: 15px; }
.section-hint { display: block; font-size: 13px; }

// Phones: the six sections as a compact two-column grid without hints, so the
// chosen section starts near the top of the screen.
@media (max-width: 560px) {
  .settings { gap: 16px; }
  .settings-menu { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; padding: 8px; }
  .menu-item {
    min-height: 44px;
    padding: 8px 10px;
    display: flex;
    align-items: center;

    &.active { box-shadow: inset 0 0 0 2px #7957d5; }
  }
  .section-name { font-size: 14px; line-height: 1.25; }
  .section-hint { display: none; }
}

.settings-body {
  flex: 999 1 560px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.saved-bar {
  background: var(--lv-success-soft, #e6f4ec);
  color: var(--lv-success-text, #1f6b45);
  font-weight: 700;
  padding: 4px 8px 4px 16px;
  border-radius: 12px;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;

  button {
    font: inherit;
    font-weight: 700;
    background: none;
    border: none;
    color: inherit;
    cursor: pointer;
    min-height: 44px;
    padding: 0 10px;
  }
}
</style>
