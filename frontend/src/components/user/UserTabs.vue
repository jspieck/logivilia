<template>
  <div class="tab-bar">
    <div ref="row" class="ua-container tab-row">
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
import { ref, watch, nextTick, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'

defineProps({ userId: { type: String, required: true } })

const { t } = useI18n()
const route = useRoute()

// On phones the bar scrolls sideways: keep the active tab visible (set
// scrollLeft directly, so the page itself does not jump).
const row = ref(null)
function showActive () {
  const box = row.value
  const tab = box?.querySelector('.tab.active')
  if (!box || !tab || box.scrollWidth <= box.clientWidth) return
  const left = tab.getBoundingClientRect().left - box.getBoundingClientRect().left + box.scrollLeft
  if (left < box.scrollLeft || left + tab.offsetWidth > box.scrollLeft + box.clientWidth) {
    box.scrollLeft = Math.max(0, left - (box.clientWidth - tab.offsetWidth) / 2)
  }
}
onMounted(showActive)
watch(() => route.name, () => nextTick(showActive))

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
  background: var(--lv-surface, #ffffff);
  border-bottom: 1px solid var(--lv-border, #e6e3f2);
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
  color: var(--lv-muted, #5b5f7a);
  border-bottom: 3px solid transparent;

  &:hover { color: var(--lv-heading, #262664); }

  &.active {
    color: var(--lv-heading, #262664);
    border-bottom-color: #7957d5;
  }
}

.public-link {
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  text-decoration: none;
  padding: 8px 14px;
  border: 1px solid var(--lv-border-strong, #d6d1ea);
  border-radius: 8px;
  color: var(--lv-heading, #262664) !important;
}

// Phones: tighter tabs, no scrollbar under them, and a fade on the right
// that shows there is more to swipe to.
@media (max-width: 600px) {
  .tab-bar { position: relative; }

  .tab-bar::after {
    content: '';
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    width: 40px;
    pointer-events: none;
    background: linear-gradient(90deg, transparent, var(--lv-surface, #ffffff));
  }

  .tab-row {
    gap: 12px;
    padding-right: 40px;
    scrollbar-width: none;
    &::-webkit-scrollbar { display: none; }
  }

  .tabs-nav { gap: 0; }
  .tab { padding: 14px 12px 11px; }
}
</style>
