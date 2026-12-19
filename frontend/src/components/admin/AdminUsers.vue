<template>
  <div>
    <form class="search" role="search" @submit.prevent="search">
      <input v-model="query" type="search" class="input" maxlength="50" :placeholder="t('review.users.search')" :aria-label="t('review.users.search')" />
      <button type="submit" class="button">{{ t('review.users.searchButton') }}</button>
    </form>

    <div class="users-layout">
      <section class="block">
        <h2 class="subsection-title">{{ searched ? t('review.users.results') : t('review.users.active') }}</h2>
        <p v-if="error" class="error-text">{{ error }}</p>
        <p v-else-if="loading" class="muted">{{ t('common.loading') }}</p>
        <p v-else-if="!users.length" class="empty">{{ t(searched ? 'review.users.noMatch' : 'review.users.none') }}</p>
        <ul v-else class="user-list">
          <li v-for="u in users" :key="u.id">
            <button type="button" class="user-row" :class="{ 'is-active': selected && selected.id === u.id }" @click="open(u.id)">
              <span class="item-name">{{ u.username }}</span>
              <span class="badges">
                <span v-for="b in badges(u)" :key="b" class="badge">{{ b }}</span>
              </span>
            </button>
          </li>
        </ul>
      </section>

      <section v-if="selected" class="review-card detail" data-testid="user-detail" aria-live="polite">
        <div class="review-head">
          <div class="review-title">
            <router-link :to="`/user/${selected.id}`" class="item-name">{{ selected.username }}</router-link>
            <span class="item-meta">{{ t('review.users.counts', {
              comments: selected.counts.comments, held: selected.counts.heldComments,
              profileReports: selected.counts.profileReports, commentReports: selected.counts.commentReports
            }) }}</span>
          </div>
          <button type="button" class="button is-small" @click="selected = null">{{ t('review.users.close') }}</button>
        </div>

        <p v-if="selected.role === 'Admin'" class="muted">{{ t('review.users.adminNote') }}</p>
        <template v-else>
          <!-- Measures in force, each with its reason and a way to lift it -->
          <ul v-if="active.length" class="active-list">
            <li v-for="a in active" :key="a.kind">
              <span><strong>{{ a.label }}</strong> · „{{ a.reason }}“</span>
              <button type="button" class="button is-small" :disabled="busy" @click="lift(a.kind)">{{ t(`review.users.lift.${a.kind}`) }}</button>
            </li>
          </ul>

          <form class="sanction-form" @submit.prevent="apply">
            <label class="field-label kind">
              {{ t('review.users.action') }}
              <select v-model="kind" class="input">
                <option v-for="k in KINDS" :key="k" :value="k">{{ t(`review.users.kind.${k}`) }}</option>
              </select>
            </label>
            <label v-if="kind === 'mute'" class="field-label days">
              {{ t('review.users.days') }}
              <input v-model.number="days" type="number" min="1" max="365" class="input" required />
            </label>
            <label class="field-label reason">
              {{ t('review.users.reason') }}
              <input v-model="reason" type="text" maxlength="500" class="input" required />
            </label>
            <button type="submit" class="button is-danger is-outlined" :disabled="busy || !reason.trim()">{{ t('review.users.apply') }}</button>
          </form>
        </template>

        <h3 class="subsection-title">{{ t('review.users.history') }}</h3>
        <p v-if="!selected.history.length" class="muted">{{ t('review.users.noHistory') }}</p>
        <ul v-else class="history">
          <li v-for="h in selected.history" :key="h.id">
            <span class="item-meta">{{ formatDateTime(h.createdAt) }}</span>
            {{ t(`review.audit.actions.${h.action}`) }}
            <span v-if="h.details && h.details.reason" class="item-meta">„{{ h.details.reason }}“</span>
            <span class="item-meta"> · {{ h.admin ? h.admin.username : t('review.audit.deletedAdmin') }}</span>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<script setup>
// Admin "Nutzer" tab: find a user, see their measures (mute comments,
// block submissions, lock account) with reasons and history, and apply or
// lift one. The reason is shown to the user.

import { ref, computed, watch, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '@/i18n'
import ModerationService from '@/services/ModerationService'

const props = defineProps({
  focusUserId: { type: Number, default: null }
})
const emit = defineEmits(['notify'])
const { t, locale } = useI18n()

const KINDS = ['mute', 'blockPublish', 'lock']

const query = ref('')
const searched = ref(false)
const users = ref([])
const loading = ref(false)
const error = ref('')
const selected = ref(null)
const busy = ref(false)
const kind = ref('mute')
const days = ref(7)
const reason = ref('')

const formatDate = value => new Date(value).toLocaleDateString(locale.value)
const formatDateTime = value => new Date(value).toLocaleString(locale.value, { dateStyle: 'medium', timeStyle: 'short' })

function badges (u) {
  const m = u.moderation
  return [
    m.mutedUntil && t('review.users.mutedUntil', { date: formatDate(m.mutedUntil) }),
    m.publishBlocked && t('review.users.publishBlocked'),
    m.locked && t('review.users.locked')
  ].filter(Boolean)
}

const active = computed(() => {
  const m = selected.value && selected.value.moderation
  if (!m) return []
  return [
    m.mutedUntil && { kind: 'mute', label: t('review.users.mutedUntil', { date: formatDateTime(m.mutedUntil) }), reason: m.muteReason },
    m.publishBlocked && { kind: 'blockPublish', label: t('review.users.publishBlocked'), reason: m.publishBlockReason },
    m.locked && { kind: 'lock', label: t('review.users.locked'), reason: m.lockReason }
  ].filter(Boolean)
})

async function search () {
  searched.value = Boolean(query.value.trim())
  loading.value = true
  error.value = ''
  try {
    users.value = (await ModerationService.users(query.value.trim())).data
  } catch (err) {
    error.value = apiErrorMessage(err)
  } finally {
    loading.value = false
  }
}

async function open (id) {
  try {
    selected.value = (await ModerationService.user(id)).data
    reason.value = ''
  } catch (err) {
    emit('notify', apiErrorMessage(err), 'danger')
  }
}

async function run (action) {
  busy.value = true
  try {
    await action()
    emit('notify', t('review.users.applied'))
    await open(selected.value.id)
    if (!searched.value) await search()
  } catch (err) {
    emit('notify', apiErrorMessage(err), 'danger')
  } finally {
    busy.value = false
  }
}

function apply () {
  if (kind.value === 'lock' && !window.confirm(t('review.users.confirmLock', { name: selected.value.username }))) return
  const body = { kind: kind.value, reason: reason.value.trim(), ...(kind.value === 'mute' ? { days: days.value } : {}) }
  return run(() => ModerationService.sanction(selected.value.id, body))
}

const lift = k => run(() => ModerationService.lift(selected.value.id, k))

watch(() => props.focusUserId, id => { if (id) open(id) }, { immediate: true })
onMounted(search)
</script>

<style lang="scss" scoped>
.search {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  max-width: 420px;
}

.users-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}

@media (min-width: 769px) {
  .users-layout:has(.detail) { grid-template-columns: minmax(0, 260px) minmax(0, 1fr); }
}

.user-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }

.user-row {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 8px;
  padding: 8px 10px;
  border: 1px solid var(--lv-border, #e5e7eb);
  border-radius: 6px;
  background: var(--lv-surface, #ffffff);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:hover, &.is-active { border-color: var(--lv-accent, #7957d5); }
}

.badges { display: inline-flex; flex-wrap: wrap; gap: 4px; }
.badge {
  font-size: 0.75rem;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--lv-warning-soft, #fef3c7);
  color: var(--lv-warning-text, #92400e);
}

.active-list {
  list-style: none;
  margin: 12px 0;
  padding: 0;
  display: grid;
  gap: 6px;

  li { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px 12px; }
}

.sanction-form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px;
  margin: 12px 0 16px;

  .field-label { display: grid; justify-items: start; gap: 2px; font-size: 0.85rem; color: var(--lv-muted, #6b7280); text-align: left; }
  .field-label .input { width: 100%; }
  .kind { flex: 0 0 auto; min-width: 210px; }
  .days { width: 90px; }
  .reason { flex: 1 1 220px; }
}

.history { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; font-size: 0.9rem; }
</style>
