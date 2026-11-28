<template>
  <div class="ua-page">
    <ProfileHeader
      :user="user"
      :loading="loading"
      :solved-total="solvedTotal"
      :streak="ownerHeader ? dashboard?.streak?.current ?? null : null"
      :best-rank="ownerHeader ? dashboard?.kpis?.bestRank?.rank ?? null : null"
    />

    <UserTabs v-if="isOwner && !visitorView" :user-id="userId" />
    <VisitorBar v-else :user="user" :created-total="createdTotal" />

    <div v-if="isOwner && visitorView" class="ua-public-banner">
      <div class="ua-container banner-row">
        <span>{{ t('userArea.publicPreview') }}</span>
        <router-link :to="{ name: 'UserProfile', params: { id: userId } }">{{ t('userArea.backToOwn') }}</router-link>
      </div>
    </div>

    <main class="ua-container ua-main">
      <p v-if="error" class="ua-card error-text" role="alert">{{ error }}</p>
      <router-view v-else />
    </main>
  </div>
</template>

<script setup>
// Frame of the user area: profile header, then the tab bar (owner) or the
// follow/report bar (visitors), then the current tab. Loads the shown user
// once per :id and hands it to the tabs via provide/inject (see userArea.js).
// For the owner it also loads GET /users/me/dashboard (streak and best rank
// for the header, everything else for the Übersicht tab).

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

const emptyCounts = () => ({ logical: 0, nonogram: 0, linelog: 0 })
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
    user.value = (await UserService.show(userId.value)).data
  } catch (err) {
    error.value = apiErrorMessage(err)
  } finally {
    loading.value = false
  }
}

const updateUser = changes => { user.value = { ...user.value, ...changes } }

watch(userId, reload, { immediate: true })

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

provide(USER_AREA, {
  user, loading, error, isOwner, visitorView, updateUser, reload,
  dashboard, dashboardLoading, dashboardError, reloadDashboard
})
</script>

<style lang="scss">
@use '../../styles/user-area';
</style>

<style lang="scss" scoped>
.ua-public-banner {
  background: #fdf3dc;
  border-bottom: 1px solid #f2dca6;
  font-size: 15px;
  font-weight: 600;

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

.error-text { color: #b42318; }
</style>
