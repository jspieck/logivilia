<template>
  <div>
    <div class="section-head">
      <p class="muted">{{ t('review.audit.intro') }}</p>
      <label class="filter">
        {{ t('review.audit.filter') }}
        <select v-model="group" class="input" @change="load(true)">
          <option value="">{{ t('review.audit.all') }}</option>
          <option v-for="g in GROUPS" :key="g" :value="g">{{ t(`review.audit.groups.${g}`) }}</option>
        </select>
      </label>
    </div>
    <p v-if="error" class="error-text">{{ error }}</p>
    <p v-else-if="!actions.length && loading" class="muted">{{ t('common.loading') }}</p>
    <p v-else-if="!actions.length" class="empty">{{ t('review.audit.empty') }}</p>
    <table v-else class="audit" data-testid="audit-log">
      <tbody>
        <tr v-for="a in actions" :key="a.id">
          <td class="when">{{ formatDateTime(a.createdAt) }}</td>
          <td class="who">{{ a.admin ? a.admin.username : t('review.audit.deletedAdmin') }}</td>
          <td>
            <span class="what">{{ t(`review.audit.actions.${a.action}`) }}</span>
            <template v-if="target(a)">
              ·
              <router-link v-if="target(a).to" :to="target(a).to">{{ target(a).label }}</router-link>
              <span v-else>{{ target(a).label }}</span>
            </template>
            <span v-for="(d, i) in details(a)" :key="i" class="detail">{{ d }}</span>
          </td>
        </tr>
      </tbody>
    </table>
    <button v-if="more" type="button" class="button is-small more" :disabled="loading" @click="load(false)">{{ t('review.audit.more') }}</button>
  </div>
</template>

<script setup>
// Admin "Protokoll" tab: the audit log (backend utils/auditLog.js), newest
// first, filtered by kind of action, paged with "Ältere laden".

import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '@/i18n'
import ModerationService from '@/services/ModerationService'

const { t, locale } = useI18n()
const GROUPS = ['puzzle', 'report', 'commentReport', 'comment', 'user', 'filter']
const PAGE = 50

const actions = ref([])
const more = ref(false)
const loading = ref(false)
const error = ref('')
const group = ref('')

const formatDateTime = value => new Date(value).toLocaleString(locale.value, { dateStyle: 'medium', timeStyle: 'short' })

function target (a) {
  const d = a.details || {}
  if (a.targetType === 'puzzle') return { to: `/puzzle/${a.targetId}`, label: d.name || `#${a.targetId}` }
  if (a.targetType === 'user') return { to: `/user/${a.targetId}`, label: d.username || `#${a.targetId}` }
  if (a.targetType === 'comment' && d.puzzleId) return { to: `/puzzle/${d.puzzleId}#comment-area`, label: `#${a.targetId}` }
  if (a.targetType === 'filterWord') return { label: d.word }
  return null
}

function details (a) {
  const d = a.details || {}
  const out = []
  if (d.note) out.push(t('review.audit.details.note', { note: d.note }))
  if (d.fields) out.push(t('review.audit.details.fields', { fields: d.fields.join(', ') }))
  if (d.days) out.push(t('review.audit.details.days', { days: d.days }))
  if (d.reason && a.targetType === 'user') out.push(t('review.audit.details.reason', { reason: d.reason }))
  if (d.resolution) out.push(t('review.audit.details.resolution', { resolution: t(`review.comments.resolution.${d.resolution}`) }))
  if (d.text) out.push(t('review.audit.details.text', { text: d.text.length > 120 ? `${d.text.slice(0, 120)}…` : d.text }))
  return out
}

async function load (reset) {
  loading.value = true
  error.value = ''
  try {
    const before = !reset && actions.value.length ? actions.value[actions.value.length - 1].id : undefined
    const res = (await ModerationService.audit({ limit: PAGE, before, action: group.value || undefined })).data
    actions.value = reset ? res.actions : [...actions.value, ...res.actions]
    more.value = res.more
  } catch (err) {
    error.value = apiErrorMessage(err)
  } finally {
    loading.value = false
  }
}

onMounted(() => load(true))
</script>

<style lang="scss" scoped>
.filter { display: inline-flex; align-items: center; gap: 6px; font-size: 0.875rem; }
.filter .input { width: auto; }

.audit {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
  background: var(--lv-surface, #ffffff);

  td {
    padding: 8px 10px;
    border-bottom: 1px solid var(--lv-border, #e5e7eb);
    vertical-align: top;
  }
}

.when { white-space: nowrap; color: var(--lv-muted, #6b7280); }
.who { font-weight: 600; white-space: nowrap; }
.detail {
  display: block;
  color: var(--lv-muted, #6b7280);
  font-size: 0.85rem;
  overflow-wrap: anywhere;
}
.more { margin-top: 12px; }

@media (max-width: 600px) {
  .audit tr { display: grid; grid-template-columns: auto 1fr; }
  .audit td { border: none; padding: 2px 6px; }
  .audit td:last-child { grid-column: 1 / -1; padding-bottom: 10px; border-bottom: 1px solid var(--lv-border, #e5e7eb); }
}
</style>
