<template>
  <section class="ua-card">
    <h2>{{ t('user.myData') }}</h2>
    <p class="ua-muted intro">
      {{ t('user.myDataText') }}
      <router-link to="/datenschutz">{{ t('user.myDataMore') }}</router-link>
    </p>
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
// Settings › Meine Daten: JSON export and account deletion (moved from the
// old User.vue).
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useOruga } from '@oruga-ui/oruga-next'
import { apiErrorMessage } from '@/i18n'
import { useMainStore } from '@/store/store'
import UserService from '@/services/UserService'

const { t } = useI18n()
const oruga = useOruga()
const router = useRouter()
const store = useMainStore()

const exporting = ref(false)
const deleting = ref(false)
const password = ref('')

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

.download { border-color: #7957d5; color: #5a3fb8; }

.danger-zone {
  margin-top: 26px;
  padding: 18px;
  border: 1px solid #f3c7c2;
  background: #fff7f6;
  border-radius: 12px;

  h3 { margin: 0; font-weight: 700; color: #b42318; font-size: 17px; }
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
