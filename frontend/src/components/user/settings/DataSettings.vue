<template>
  <section class="ua-card">
    <h2>{{ t('user.myData') }}</h2>
    <p class="ua-muted intro">
      {{ t('user.myDataText') }}
      <router-link to="/datenschutz">{{ t('user.myDataMore') }}</router-link>
    </p>
    <div v-if="counts" class="counts">
      <div v-for="key in COUNT_KEYS" :key="key" class="count">
        <div class="count-value">{{ integer(counts[key], locale) }}</div>
        <div class="ua-muted count-label">{{ t(`userArea.settings.data.${key}`) }}</div>
      </div>
    </div>
    <button type="button" class="ua-btn download" :disabled="exporting" @click="downloadData">
      {{ t('user.download') }}
    </button>

    <div class="danger-zone">
      <h3>{{ t('user.deleteTitle') }}</h3>
      <p class="ua-muted">{{ t('user.deleteText') }}</p>
      <form class="delete-form" @submit.prevent="deleteAccount">
        <label class="ua-field">
          {{ t('user.deletePassword') }}
          <input v-model="password" type="password" autocomplete="current-password" />
        </label>
        <button type="submit" class="ua-btn is-danger" :disabled="!password || deleting">
          {{ t('user.deleteButton') }}
        </button>
      </form>
    </div>
  </section>
</template>

<script setup>
// Settings › Meine Daten: how much is stored (GET /users/me/data), the JSON
// export (with all settings and devices) and account deletion.
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useOruga } from '@oruga-ui/oruga-next'
import { apiErrorMessage } from '@/i18n'
import { useMainStore } from '@/store/store'
import UserService from '@/services/UserService'
import { integer } from '../format'

defineEmits(['saved'])
const { t, locale } = useI18n()
const oruga = useOruga()
const router = useRouter()
const store = useMainStore()

const exporting = ref(false)
const deleting = ref(false)
const password = ref('')

const COUNT_KEYS = ['solves', 'savedGames', 'ratings', 'comments', 'puzzles', 'drafts']
const counts = ref(null)
onMounted(async () => {
  try {
    counts.value = (await UserService.dataSummary()).data
  } catch (err) {
    console.error('Loading the data summary failed:', err)
  }
})

const notify = (message, variant) => oruga.notification.open({
  message, duration: 4000, variant, position: 'bottom-right'
})

async function downloadData () {
  exporting.value = true
  try {
    const { data } = await UserService.exportData(store.user.id)
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `logivilia-${store.user.username}.json`
    link.click()
    URL.revokeObjectURL(link.href)
  } catch (err) {
    notify(apiErrorMessage(err), 'danger')
  } finally {
    exporting.value = false
  }
}

async function deleteAccount () {
  if (!password.value || !window.confirm(t('user.deleteConfirm'))) return
  deleting.value = true
  try {
    await UserService.deleteAccount(store.user.id, password.value)
    store.logout()
    notify(t('user.deleted'), 'success')
    router.push('/')
  } catch (err) {
    notify(apiErrorMessage(err), 'danger')
  } finally {
    deleting.value = false
    password.value = ''
  }
}
</script>

<style lang="scss" scoped>
.intro { margin: 0 0 16px; font-size: 15px; }

.counts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}

.count {
  background: var(--lv-surface-2, #f6f5fa);
  border-radius: 10px;
  padding: 10px 12px;
}

.count-value { font-size: 20px; font-weight: 800; }
.count-label { font-size: 13px; }

.download { border-color: #7957d5; color: var(--lv-accent-text, #5a3fb8); }

.danger-zone {
  margin-top: 26px;
  padding: 18px;
  border: 1px solid var(--lv-danger-border, #f3c7c2);
  background: var(--lv-danger-soft, #fff7f6);
  border-radius: 12px;

  h3 { margin: 0; font-weight: 700; color: var(--lv-danger-text, #b42318); font-size: 17px; }
  p { margin: 4px 0 12px; font-size: 14px; }
}

.delete-form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px;

  .ua-field { flex: 1 1 240px; max-width: 320px; }
}
</style>
