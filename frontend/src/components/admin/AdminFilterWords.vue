<template>
  <div>
    <p class="muted intro">{{ t('review.filter.intro') }}</p>
    <form class="add" @submit.prevent="add">
      <input v-model="word" type="text" class="input" maxlength="61" :placeholder="t('review.filter.placeholder')" :aria-label="t('review.filter.placeholder')" />
      <button type="submit" class="button is-link" :disabled="busy || !word.trim()">{{ t('review.filter.add') }}</button>
    </form>
    <p v-if="error" class="error-text">{{ error }}</p>
    <p v-else-if="loading" class="muted">{{ t('common.loading') }}</p>
    <p v-else-if="!words.length" class="empty">{{ t('review.filter.empty') }}</p>
    <ul v-else class="words" data-testid="filter-words">
      <li v-for="w in words" :key="w.id" class="word">
        <span>{{ w.word }}</span>
        <button type="button" class="remove" :aria-label="t('review.filter.remove', { word: w.word })" :disabled="busy" @click="remove(w)">
          <ion-icon name="close" aria-hidden="true"></ion-icon>
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup>
// Admin "Wortfilter" tab: comments with one of these words are held for
// review (backend utils/wordFilter.js).

import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '@/i18n'
import ModerationService from '@/services/ModerationService'

const emit = defineEmits(['notify'])
const { t } = useI18n()

const words = ref([])
const word = ref('')
const loading = ref(false)
const busy = ref(false)
const error = ref('')

async function load () {
  loading.value = true
  try {
    words.value = (await ModerationService.filterWords()).data
  } catch (err) {
    error.value = apiErrorMessage(err)
  } finally {
    loading.value = false
  }
}

async function add () {
  busy.value = true
  try {
    const added = (await ModerationService.addFilterWord(word.value)).data
    if (!words.value.some(w => w.id === added.id)) {
      words.value = [...words.value, added].sort((a, b) => a.word.localeCompare(b.word))
    }
    word.value = ''
  } catch (err) {
    emit('notify', apiErrorMessage(err), 'danger')
  } finally {
    busy.value = false
  }
}

async function remove (w) {
  busy.value = true
  try {
    await ModerationService.removeFilterWord(w.id)
    words.value = words.value.filter(x => x.id !== w.id)
  } catch (err) {
    emit('notify', apiErrorMessage(err), 'danger')
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<style lang="scss" scoped>
.intro { margin-bottom: 12px; max-width: 70ch; }
.add { display: flex; gap: 8px; max-width: 420px; margin-bottom: 16px; }

.words { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }

.word {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 4px 2px 10px;
  border: 1px solid var(--lv-border-strong, #d1d5db);
  border-radius: 6px;
  background: var(--lv-surface, #ffffff);
}

.remove {
  display: inline-flex;
  padding: 2px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--lv-muted, #6b7280);
  cursor: pointer;

  &:hover { background: var(--lv-surface-2, #f3f4f6); color: var(--lv-danger-text, #b91c1c); }
}
</style>
