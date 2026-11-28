<template>
  <div class="tab-bar">
    <div class="ua-container tab-row">
      <nav :aria-label="t('userArea.tabs.label')" class="tabs-nav">
        <router-link
          v-for="tab in TABS"
          :key="tab.key"
          :to="{ name: tab.route, params: { id: userId } }"
          class="tab"
          :class="{ active: tab.names.includes(String(route.name)) }"
          :aria-current="tab.names.includes(String(route.name)) ? 'page' : undefined"
        >{{ t(`userArea.tabs.${tab.key}`) }}</router-link>
      </nav>
      <router-link
        :to="{ name: 'UserProfile', params: { id: userId }, query: { ansicht: 'oeffentlich' } }"
        class="public-link"
      >{{ t('userArea.tabs.viewPublic') }}</router-link>
    </div>
  </div>
</template>

<script setup>
// Tab bar of the own user area. A tab is active for its own route and any
// route below it (e.g. "Meine Rätsel" also for a puzzle's detail page).
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'

defineProps({ userId: { type: String, required: true } })

const { t } = useI18n()
const route = useRoute()

const TABS = [
  { key: 'overview', route: 'UserProfile', names: ['UserProfile'] },
  { key: 'stats', route: 'UserStats', names: ['UserStats'] },
  { key: 'achievements', route: 'UserAchievements', names: ['UserAchievements'] },
  { key: 'puzzles', route: 'UserPuzzles', names: ['UserPuzzles', 'UserPuzzleDetail'] },
  { key: 'settings', route: 'UserSettings', names: ['UserSettings'] }
]
</script>

<style lang="scss" scoped>
.tab-bar {
  background: #fff;
  border-bottom: 1px solid #e6e3f2;
}

.tab-row {
  display: flex;
  align-items: center;
  gap: 16px;
  overflow-x: auto;
}

.tabs-nav {
  display: flex;
  gap: 4px;
  flex-grow: 1;
}

.tab {
  display: inline-block;
  padding: 16px 14px 13px;
  font-size: 15px;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  color: #5b5f7a;
  border-bottom: 3px solid transparent;

  &:hover { color: #262664; }

  &.active {
    color: #262664;
    border-bottom-color: #7957d5;
  }
}

.public-link {
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  text-decoration: none;
  padding: 8px 14px;
  border: 1px solid #d6d1ea;
  border-radius: 8px;
  color: #262664 !important;
}
</style>
