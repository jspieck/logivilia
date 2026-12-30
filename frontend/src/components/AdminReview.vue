<template>
  <div class="admin-review">
    <h1 class="page-title">{{ t('review.title') }}</h1>

    <p v-if="!isAdmin" class="muted">{{ t('review.adminOnly') }}</p>
    <template v-else>
      <div class="tabs-bar" role="tablist" :aria-label="t('review.tabs.label')">
        <button
          v-for="tab in TABS" :id="`tab-${tab}`" :key="tab" type="button" role="tab" class="tab"
          :class="{ 'is-active': activeTab === tab }" :aria-selected="activeTab === tab ? 'true' : 'false'"
          :aria-controls="`panel-${tab}`" @click="selectTab(tab)"
        >
          {{ t(`review.tabs.${tab}`) }}
          <span v-if="tab === 'puzzles' && queue.length" class="count">{{ queue.length }}</span>
        </button>
      </div>

      <div :id="`panel-${activeTab}`" role="tabpanel" :aria-labelledby="`tab-${activeTab}`">
        <!-- Puzzles waiting for review, with the review assistant -->
        <template v-if="activeTab === 'puzzles'">
          <p class="muted intro">{{ t('review.intro') }}</p>
          <p v-if="loading" class="muted">{{ t('common.loading') }}</p>
          <p v-else-if="error" class="error-text">{{ error }}</p>
          <p v-else-if="!queue.length" class="empty">{{ t('review.empty') }}</p>

          <ul v-else class="queue">
            <li v-for="item in queue" :id="`review-${item.id}`" :key="item.id" class="review-card">
              <div class="review-head">
                <div class="review-title">
                  <span class="item-line">
                    <router-link :to="`/puzzle/${item.id}`" class="item-name">{{ puzzleName(item) }}</router-link>
                    <span v-if="item.aiGenerated" class="ai-tag">{{ t('review.aiTag') }}</span>
                  </span>
                  <span class="item-meta">
                    {{ typeLabel(item.type) }}<template v-if="item.width"> · {{ item.width }}×{{ item.height }}</template>
                    <template v-if="!item.aiGenerated">
                      · {{ t('review.by', { name: item.creator ? item.creator.username : t('review.unknownCreator') }) }}
                    </template>
                    · {{ t('review.submittedAt', { date: formatDate(item.updatedAt) }) }}
                  </span>
                  <span v-if="item.aiGenerated" class="ai-note">{{ t('review.aiText') }}</span>
                  <span v-if="item.reviewNote" class="previous-note">{{ t('review.previousNote') }} „{{ item.reviewNote }}“</span>
                </div>
                <div class="buttons">
                  <button
                    type="button" class="button is-small" :aria-expanded="String(!!assistantOpen[item.id])"
                    @click="assistantOpen[item.id] = !assistantOpen[item.id]"
                  >
                    <ion-icon name="analytics-outline" aria-hidden="true"></ion-icon>
                    <span>{{ t(assistantOpen[item.id] ? 'review.assistant.hide' : 'review.assistant.show') }}</span>
                  </button>
                  <button
                    v-if="hasSolutionPicture(item)" type="button" class="button is-small"
                    :aria-expanded="String(!!pictureOpen[item.id])" @click="pictureOpen[item.id] = !pictureOpen[item.id]"
                  >
                    <ion-icon name="image-outline" aria-hidden="true"></ion-icon>
                    <span>{{ t(pictureOpen[item.id] ? 'review.picture.hide' : 'review.picture.show') }}</span>
                  </button>
                  <router-link :to="`/puzzle/${item.id}`" class="button is-small">
                    <ion-icon name="eye-outline" aria-hidden="true"></ion-icon>
                    <span>{{ t('review.open') }}</span>
                  </router-link>
                  <router-link :to="editPath(item)" class="button is-small">
                    <ion-icon name="create-outline" aria-hidden="true"></ion-icon>
                    <span>{{ t('review.edit') }}</span>
                  </router-link>
                </div>
              </div>

              <SolutionPicture v-if="pictureOpen[item.id]" :puzzle-id="item.id" />
              <ReviewAssistant v-if="assistantOpen[item.id]" :puzzle-id="item.id" />

              <div class="review-actions">
                <textarea
                  v-model="notes[item.id]"
                  class="note"
                  rows="2"
                  maxlength="2000"
                  :aria-label="t('review.notePlaceholder')"
                  :placeholder="t('review.notePlaceholder')"
                ></textarea>
                <div class="buttons">
                  <button class="button is-success" type="button" :disabled="busy === item.id" @click="decide(item, 'approve')">
                    {{ t('review.approve') }}
                  </button>
                  <button
                    class="button is-danger is-outlined"
                    type="button"
                    :disabled="busy === item.id || !(notes[item.id] || '').trim()"
                    @click="decide(item, 'reject')"
                  >
                    {{ t('review.reject') }}
                  </button>
                </div>
              </div>
            </li>
          </ul>
        </template>

        <AdminReports v-else-if="activeTab === 'reports'" @open-user="openUser" @notify="notify" />
        <AdminUsers v-else-if="activeTab === 'users'" :focus-user-id="focusUserId" @notify="notify" />
        <AdminFilterWords v-else-if="activeTab === 'filter'" @notify="notify" />
        <AdminAuditLog v-else-if="activeTab === 'audit'" />
        <AdminStoryPreview v-else-if="activeTab === 'story'" />
      </div>
    </template>
  </div>
</template>

<script setup>
// Admin area (/admin/review), in tabs:
// - Rätsel: puzzles submitted by creators (status 'pending') wait here until
//   an Admin publishes them or sends them back with a note; the review
//   assistant shows the solver report, similar puzzles and text checks.
//   Linelogs and blocklogs can also show their finished picture.
//   Puzzles made by an AI (aiGenerated, added by migrations) wait here too,
//   marked, with a link into the editor to adjust them before approving.
// - Meldungen: comments held by the word filter, reported comments and
//   reported profiles.
// - Nutzer: measures with a reason the user sees (mute, block, lock).
// - Wortfilter, Protokoll (audit log of every Admin action).
// - Fall testen: the test version of the story case.
// The tab is in the URL (?tab=), and the old #reports anchor opens Meldungen.

import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useOruga } from '@oruga-ui/oruga-next'
import { useMainStore } from '@/store/store'
import { apiErrorMessage } from '@/i18n'
import PuzzleService from '@/services/PuzzleService'
import { usePuzzleName } from '@/puzzles/puzzleName'
import { editPath, hasSolutionPicture } from '@/puzzles/index'
import ReviewAssistant from '@/components/admin/ReviewAssistant.vue'
import SolutionPicture from '@/components/admin/SolutionPicture.vue'
import AdminReports from '@/components/admin/AdminReports.vue'
import AdminUsers from '@/components/admin/AdminUsers.vue'
import AdminFilterWords from '@/components/admin/AdminFilterWords.vue'
import AdminAuditLog from '@/components/admin/AdminAuditLog.vue'
import AdminStoryPreview from '@/components/admin/AdminStoryPreview.vue'

const TABS = ['puzzles', 'reports', 'users', 'filter', 'audit', 'story']

const { t, locale } = useI18n()
const store = useMainStore()
const route = useRoute()
const router = useRouter()
const oruga = useOruga()
const puzzleName = usePuzzleName()

const isAdmin = computed(() => store.user?.role === 'Admin')
const activeTab = ref(TABS.includes(route.query.tab) ? route.query.tab : route.hash === '#reports' ? 'reports' : 'puzzles')
const focusUserId = ref(null)
const queue = ref([])
const notes = reactive({})
const assistantOpen = reactive({})
const pictureOpen = reactive({})
const loading = ref(false)
const error = ref('')
const busy = ref(null)

const typeLabel = type => t(`creator.type.${type}`)
const formatDate = value => (value ? new Date(value).toLocaleDateString(locale.value) : '')
const notify = (message, variant = 'success') =>
  oruga.notification.open({ message, duration: 3000, variant, position: 'top-right' })

function selectTab (tab) {
  activeTab.value = tab
  router.replace({ query: tab === 'puzzles' ? {} : { tab } })
}

function openUser (id) {
  focusUserId.value = id
  selectTab('users')
}

async function load () {
  if (!isAdmin.value) return
  loading.value = true
  error.value = ''
  try {
    queue.value = (await PuzzleService.reviewQueue()).data
  } catch (err) {
    error.value = apiErrorMessage(err)
  } finally {
    loading.value = false
  }
}

async function decide (item, decision) {
  busy.value = item.id
  try {
    await PuzzleService.review(item.id, decision, (notes[item.id] || '').trim())
    queue.value = queue.value.filter(p => p.id !== item.id)
    notify(t(decision === 'approve' ? 'review.approved' : 'review.rejected', { name: puzzleName(item) }))
  } catch (err) {
    notify(apiErrorMessage(err), 'danger')
  } finally {
    busy.value = null
  }
}

onMounted(load)
</script>

<style lang="scss">
// Not scoped: the tab components (components/admin) share these styles;
// everything is under .admin-review.
.admin-review {
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
  padding: 20px;

  .page-title { font-size: 1.6rem; margin-bottom: 12px; }
  .intro { margin-bottom: 16px; }

  .tabs-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-bottom: 20px;
    border-bottom: 1px solid var(--lv-border, #e5e7eb);
  }

  .tab {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    margin-bottom: -1px;
    border: none;
    border-bottom: 2px solid transparent;
    background: transparent;
    color: var(--lv-muted, #6b7280);
    font: inherit;
    font-weight: 600;
    cursor: pointer;

    &:hover { color: var(--lv-heading, #262664); }
    &.is-active { color: var(--lv-accent-text, #5b3fb8); border-bottom-color: currentColor; }
    &:focus-visible { outline: 2px solid #7957d5; outline-offset: -2px; }
  }

  .count {
    font-size: 0.75rem;
    min-width: 20px;
    padding: 0 6px;
    border-radius: 999px;
    background: var(--lv-accent-soft, #efeafd);
    color: var(--lv-accent-text, #5b3fb8);
    text-align: center;
  }

  .queue {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .review-card {
    background: var(--lv-surface, #ffffff);
    border-radius: 8px;
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
    padding: 16px 20px;
    margin-bottom: 14px;
  }

  .review-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10px 16px;

    .buttons { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; }
    .button { display: inline-flex; align-items: center; gap: 4px; margin: 0; }
  }

  .review-title {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .item-name { font-weight: 600; font-size: 1.05rem; overflow-wrap: anywhere; }
  .item-meta { color: var(--lv-muted, #6b7280); font-size: 0.875rem; }
  .previous-note { color: var(--lv-warning-text, #92400e); font-size: 0.875rem; }
  .item-line { display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .ai-tag {
    padding: 1px 8px;
    border-radius: 4px;
    background: var(--lv-info-soft, #e0f2fe);
    color: var(--lv-info-text, #075985);
    font-size: 0.75rem;
    font-weight: 600;
  }
  .ai-note { color: var(--lv-muted, #6b7280); font-size: 0.875rem; }

  .review-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 12px;

    .note {
      flex: 1 1 280px;
      min-width: 0;
      padding: 8px 10px;
      border: 1px solid var(--lv-border-strong, #d1d5db);
      border-radius: 6px;
      font: inherit;
      resize: vertical;
    }

    .buttons {
      display: flex;
      gap: 8px;
      align-items: flex-start;
    }
  }

  .section-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 8px 16px;
    margin-bottom: 12px;

    .buttons { margin: 0; }
  }

  .block { margin-bottom: 28px; }
  .section-title { font-size: 1.3rem; font-weight: 600; margin: 0; }
  .subsection-title { font-size: 1.1rem; font-weight: 600; margin: 0 0 8px; }
  .report-text { font-size: 0.95rem; overflow-wrap: anywhere; }
  .small { font-size: 0.875rem; margin-bottom: 8px; }

  .empty { color: var(--lv-success-text, #166534); }
  .muted { color: var(--lv-muted, #6b7280); }
  .error-text { color: var(--lv-danger-text, #b91c1c); }

  @media (max-width: 768px) {
    padding: 8px 0;

    .review-card { padding: 12px; }
  }
}
</style>
