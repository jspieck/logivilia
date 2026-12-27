<template>
  <div class="ua-page">
    <div v-if="isOwner && visitorView" class="ua-public-banner" role="status">
      <div class="ua-container banner-row">
        <span>{{ t('userArea.publicPreview') }}</span>
        <span class="banner-links">
          <router-link :to="{ name: 'UserSettings', params: { id: userId, section: 'privatsphaere' } }">{{ t('userArea.changeVisibility') }}</router-link>
          <router-link :to="{ name: 'UserProfile', params: { id: userId } }">{{ t('userArea.backToOwn') }}</router-link>
        </span>
      </div>
    </div>

    <ProfileHeader
      :user="shownUser"
      :loading="loading"
      :solved-total="solvedTotal"
      :streak="ownerHeader ? dashboard?.streak?.current ?? null : null"
      :best-rank="ownerHeader ? dashboard?.kpis?.bestRank?.rank ?? null : null"
      :level="headerLevel"
      :xp="headerXp"
    />

    <UserTabs v-if="isOwner && !visitorView" :user-id="userId" />
    <VisitorBar v-else :user="user" :created-total="createdTotal" :preview="isOwner" @update="updateUser" />

    <main class="ua-container ua-main">
      <p v-if="error" class="ua-card error-text" role="alert">{{ error }}</p>
      <router-view v-else />
    </main>
  </div>
</template>

<script setup>
// Frame of the user area: profile header, then the tab bar (owner) or the
// follow/report bar (visitors, and the owner's "Öffentliches Profil
// ansehen" preview with its banner on top), then the current tab. Loads the shown user
// once per :id and hands it to the tabs via provide/inject (see userArea.js).
// For the owner it also loads GET /users/me/dashboard (streak and best rank
// for the header, everything else for the Übersicht tab) and
// GET /users/:id/achievements (level and XP bar, Nächster Erfolg, the Erfolge
// tab, the titles in Settings › Profil). Visitors see only the level.

import { ref, computed, watch, provide } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useMainStore } from '@/store/store'
import { apiErrorMessage } from '@/i18n'
import UserService from '@/services/UserService'
import { PUZZLE_TYPES } from '@/puzzles/typeColors'
import ProfileHeader from './ProfileHeader.vue'
import UserTabs from './UserTabs.vue'
import VisitorBar from './VisitorBar.vue'
import { USER_AREA, isOwnId } from './userArea'

const { t } = useI18n()
const route = useRoute()
const store = useMainStore()

const emptyCounts = () => ({ logical: 0, nonogram: 0, linelog: 0, blocklog: 0, nonogram3d: 0 })
const user = ref({ username: '', stats: { solved: emptyCounts(), created: emptyCounts() } })
const loading = ref(true)
const error = ref('')

const userId = computed(() => String(route.params.id))
const isOwner = computed(() => isOwnId(store, userId.value))
// The owner can look at the profile the way visitors see it.
const visitorView = computed(() => !isOwner.value || route.query.ansicht === 'oeffentlich')

const sum = counts => PUZZLE_TYPES.reduce((total, type) => total + (counts?.[type] || 0), 0)
const solvedTotal = computed(() => sum(user.value.stats?.solved))
const createdTotal = computed(() => sum(user.value.stats?.created))

async function reload () {
  loading.value = true
  error.value = ''
  try {
    // The owner's preview asks for exactly what visitors get.
    const params = isOwner.value && visitorView.value ? { view: 'public' } : undefined
    user.value = (await UserService.show(userId.value, params)).data
  } catch (err) {
    error.value = apiErrorMessage(err)
  } finally {
    loading.value = false
  }
}

const updateUser = changes => { user.value = { ...user.value, ...changes } }

// GET /users/:id hides what the privacy settings hide. The owner's own view
// shows everything, from the logged-in user in the store (refreshed by
// GET /users/me on start and after every settings change).
const OWN_FIELDS = ['city', 'gender', 'birthyear', 'bio', 'avatar', 'headerColor', 'titleKey', 'favoriteType']
const shownUser = computed(() => {
  if (!isOwner.value || visitorView.value || !store.user) return user.value
  const own = Object.fromEntries(OWN_FIELDS.filter(f => f in store.user).map(f => [f, store.user[f]]))
  return { ...user.value, ...own }
})

watch([userId, visitorView], reload, { immediate: true })

// The owner's dashboard; null for visitors, while loading, or on error.
const dashboard = ref(null)
const dashboardLoading = ref(false)
const dashboardError = ref('')
// Visitors (and the owner's public preview) do not see streak and rank yet.
const ownerHeader = computed(() => isOwner.value && !visitorView.value)

async function reloadDashboard () {
  if (!isOwner.value) {
    dashboard.value = null
    return
  }
  dashboardLoading.value = true
  dashboardError.value = ''
  try {
    dashboard.value = (await UserService.dashboard()).data
  } catch (err) {
    dashboardError.value = apiErrorMessage(err)
  } finally {
    dashboardLoading.value = false
  }
}

watch(isOwner, reloadDashboard, { immediate: true })

// The owner's achievements; null for visitors, while loading, or on error.
const achievements = ref(null)
const achievementsError = ref('')

async function reloadAchievements () {
  if (!isOwner.value) {
    achievements.value = null
    return
  }
  achievementsError.value = ''
  try {
    achievements.value = (await UserService.achievements(userId.value)).data
  } catch (err) {
    achievementsError.value = apiErrorMessage(err)
  }
}

watch(isOwner, reloadAchievements, { immediate: true })

/** After pinning: the Vitrine without reloading everything. */
const setPinned = pinned => {
  if (achievements.value) achievements.value = { ...achievements.value, pinned }
}

const headerLevel = computed(() => (ownerHeader.value
  ? achievements.value?.level?.level ?? null
  : user.value.level ?? null))
const headerXp = computed(() => {
  const level = ownerHeader.value ? achievements.value?.level : null
  return level ? { current: level.xp, start: level.levelStart, next: level.nextLevel } : null
})

provide(USER_AREA, {
  user: shownUser, loading, error, isOwner, visitorView, updateUser, reload,
  dashboard, dashboardLoading, dashboardError, reloadDashboard,
  achievements, achievementsError, reloadAchievements, setPinned
})
</script>

<style lang="scss">
@use '../../styles/user-area';
</style>

<style lang="scss" scoped>
.ua-public-banner {
  background: var(--lv-warning-soft, #fdf3dc);
  border-bottom: 1px solid rgba(160, 106, 0, 0.25);
  font-size: 15px;
  font-weight: 600;
  color: var(--lv-warning-text, #5c3d00);

  a { color: inherit; text-decoration: underline; }

  .banner-links { display: flex; flex-wrap: wrap; gap: 6px 16px; }

  .banner-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    justify-content: space-between;
    align-items: center;
    padding-top: 10px;
    padding-bottom: 10px;
  }
}

.error-text { color: var(--lv-danger-text, #b42318); }
</style>
