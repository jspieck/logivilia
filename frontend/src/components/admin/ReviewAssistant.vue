<template>
  <div class="assistant" data-testid="review-assistant">
    <p v-if="loading" class="muted">{{ t('review.assistant.loading') }}</p>
    <p v-else-if="error" class="error-text">{{ error }}</p>
    <template v-else-if="report">
      <!-- Solver -->
      <div class="assistant-block">
        <h3 class="assistant-title">{{ t('review.assistant.solver') }}</h3>
        <p class="solver-line">
          <span class="verdict" :class="verdictClass">
            <ion-icon :name="verdictIcon" aria-hidden="true"></ion-icon>
            {{ t(`review.assistant.status.${solver.status}`, solver.formalized || {}) }}
          </span>
          <span v-if="solverMeta" class="item-meta">{{ solverMeta }}</span>
        </p>
        <p class="item-meta">
          {{ t('review.assistant.difficulty') }}:
          <strong>{{ solver.difficulty ? `${solver.difficulty} / 5` : t('review.assistant.noEstimate') }}</strong>
          · {{ t('review.assistant.authorDifficulty') }}: {{ report.authorDifficulty ? `${report.authorDifficulty} / 5` : '–' }}
        </p>
      </div>

      <!-- Near-duplicates -->
      <div class="assistant-block">
        <h3 class="assistant-title">{{ t('review.assistant.duplicates') }}</h3>
        <p v-if="!report.duplicates.length" class="muted">{{ t('review.assistant.noDuplicates') }}</p>
        <ul v-else class="plain-list">
          <li v-for="d in report.duplicates" :key="d.id">
            <router-link :to="`/puzzle/${d.id}`">{{ d.name || `#${d.id}` }}</router-link>
            <span class="tag" :class="{ 'is-strong': d.score === 1 }">{{ t(`review.assistant.kind.${d.kind}`, { pct: Math.round(d.score * 100) }) }}</span>
            <span class="item-meta">{{ t(`review.assistant.puzzleStatus.${d.status}`) }}</span>
          </li>
        </ul>
      </div>

      <!-- Logikrätsel: translation state, mechanical text problems, spelling -->
      <div v-if="report.text" class="assistant-block">
        <h3 class="assistant-title">{{ t('review.assistant.texts') }}</h3>
        <ul class="plain-list">
          <li v-for="(tr, loc) in report.text.translations" :key="loc">
            {{ t('review.assistant.translation', { locale: loc.toUpperCase() }) }}:
            <strong :class="tr.state === 'complete' ? 'ok-text' : 'warn-text'">
              {{ t(`review.assistant.trState.${tr.state}`, { fields: tr.missing.map(f => t(`review.assistant.trFields.${f}`)).join(', ') }) }}
            </strong>
            <span v-if="tr.untranslated" class="item-meta"> · {{ t('review.assistant.untranslated', { n: tr.untranslated }, tr.untranslated) }}</span>
          </li>
        </ul>
        <p v-if="!report.text.issues.length" class="ok-text">{{ t('review.assistant.noIssues') }}</p>
        <template v-else>
          <h4 class="assistant-subtitle">{{ t('review.assistant.issues') }}</h4>
          <ul class="plain-list issues">
            <li v-for="(issue, i) in report.text.issues" :key="i">
              <span class="lang">{{ issue.lang.toUpperCase() }}</span>
              <span class="field">{{ fieldLabel(issue) }}:</span>
              {{ t(`review.assistant.issue.${issue.kind}`, { detail: issue.detail }) }}
              <q class="issue-text">{{ shorten(issue.text) }}</q>
            </li>
          </ul>
        </template>
        <details class="spell">
          <summary>{{ t('review.assistant.spellcheck') }}</summary>
          <div
            v-for="lang in langs" :key="lang" class="spell-text" contenteditable="true" spellcheck="true"
            :lang="lang" :aria-label="`${t('review.assistant.texts')} (${lang.toUpperCase()})`"
          ><p v-for="(entry, i) in textsOf(lang)" :key="i"><span class="field">{{ fieldLabel(entry) }}:</span> {{ entry.text }}</p></div>
        </details>
      </div>
    </template>
  </div>
</template>

<script setup>
// Review assistant for one submitted puzzle (audit B10): solver report,
// near-duplicates and, for Logikrätsel, translation state and text checks.
// Everything is computed on our own server; spelling is left to the
// Admin's browser spellchecker (the "Rechtschreibung" box is editable only
// so the browser checks it; nothing is saved).

import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '@/i18n'
import ModerationService from '@/services/ModerationService'

const props = defineProps({
  puzzleId: { type: Number, required: true }
})

const { t } = useI18n()
const report = ref(null)
const loading = ref(false)
const error = ref('')

const solver = computed(() => report.value.solver)
const verdictClass = computed(() => (solver.value.unique === true ? 'ok-text' : solver.value.unique === false ? 'error-text' : 'warn-text'))
const verdictIcon = computed(() => (solver.value.unique === true ? 'checkmark-circle' : solver.value.unique === false ? 'close-circle' : 'help-circle'))
const solverMeta = computed(() => {
  const s = solver.value
  const parts = []
  if (s.technique) parts.push(t(`review.assistant.technique.${s.technique}`))
  if (s.steps) parts.push(t('review.assistant.steps', { n: s.steps }))
  if (s.guesses) parts.push(t('review.assistant.guesses', { n: s.guesses }))
  if (s.millis != null) parts.push(t('review.assistant.millis', { n: s.millis }))
  return parts.join(' · ')
})

const langs = computed(() => [...new Set(report.value.text.texts.map(e => e.lang))])
const textsOf = lang => report.value.text.texts.filter(e => e.lang === lang)
const fieldLabel = e => t(`review.assistant.field.${e.field}`, { n: (e.index ?? 0) + 1, m: (e.valueIndex ?? 0) + 1 })
const shorten = text => (text.length > 80 ? `${text.slice(0, 80)}…` : text)

onMounted(async () => {
  loading.value = true
  try {
    report.value = (await ModerationService.assistant(props.puzzleId)).data
  } catch (err) {
    error.value = apiErrorMessage(err)
  } finally {
    loading.value = false
  }
})
</script>

<style lang="scss" scoped>
.assistant {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--lv-border, #e5e7eb);
  display: grid;
  gap: 14px;
}

.assistant-title { font-size: 0.95rem; font-weight: 600; margin: 0 0 4px; }
.assistant-subtitle { font-size: 0.875rem; font-weight: 600; margin: 8px 0 4px; }

.solver-line { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; }
.verdict { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; }

.plain-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 4px;

  li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; }
}

.tag {
  font-size: 0.8rem;
  padding: 1px 8px;
  border-radius: 4px;
  background: var(--lv-surface-2, #f3f4f6);

  &.is-strong { background: var(--lv-danger-soft, #fee2e2); color: var(--lv-danger-text, #b91c1c); }
}

.issues { font-size: 0.875rem; }
.lang { font-size: 0.75rem; font-weight: 700; color: var(--lv-muted, #6b7280); }
.field { font-weight: 600; }
.issue-text { color: var(--lv-muted, #6b7280); overflow-wrap: anywhere; }

.spell summary { cursor: pointer; font-size: 0.875rem; color: var(--lv-muted, #6b7280); }
.spell-text {
  margin-top: 8px;
  padding: 8px 10px;
  border: 1px solid var(--lv-border-strong, #d1d5db);
  border-radius: 6px;
  font-size: 0.9rem;

  p { margin: 0 0 4px; }
}

.ok-text { color: var(--lv-success-text, #166534); }
.warn-text { color: var(--lv-warning-text, #92400e); }
</style>
