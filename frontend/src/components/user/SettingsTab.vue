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
      <ProfileSettings v-if="current === 'profil'" />
      <DataSettings v-else-if="current === 'daten'" />
      <ComingSoon v-else :title="t(`userArea.settings.sections.${current}.label`)" />
    </div>
  </div>
</template>

<script setup>
// Einstellungen: side menu, one section at a time (/einstellungen/:section).
// Profil and Meine Daten work now; the others arrive in Phase 3.
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { SETTINGS_SECTIONS } from './userArea'
import ProfileSettings from './settings/ProfileSettings.vue'
import DataSettings from './settings/DataSettings.vue'
import ComingSoon from './ComingSoon.vue'

const { t } = useI18n()
const route = useRoute()

const current = computed(() => String(route.params.section || SETTINGS_SECTIONS[0]))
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
  color: #262664 !important;
  text-decoration: none;

  &:hover { background: #faf9fd; }

  &.active {
    background: #efeafc;
    box-shadow: inset 3px 0 0 #7957d5;
  }
}

.section-name { display: block; font-weight: 700; font-size: 15px; }
.section-hint { display: block; font-size: 13px; }

.settings-body {
  flex: 999 1 560px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
</style>
