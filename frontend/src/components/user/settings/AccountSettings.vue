<template>
  <section class="ua-card">
    <h2>{{ t('userArea.settings.sections.konto.label') }}</h2>
    <p class="ua-muted ua-intro">{{ t('userArea.settings.account.intro') }}</p>

    <!-- E-Mail-Adresse -->
    <div class="ua-setting-row">
      <div>
        <div class="ua-setting-label">{{ t('userArea.settings.account.email') }}</div>
        <div class="ua-muted ua-setting-desc">
          {{ maskedEmail }}
          <span :class="user.emailVerified ? 'state-ok' : 'state-open'">
            · {{ t(user.emailVerified ? 'userArea.settings.account.verified' : 'userArea.settings.account.unverified') }}
          </span>
        </div>
      </div>
      <button v-if="!emailOpen" type="button" class="ua-btn" @click="openEmail">{{ t('userArea.settings.account.change') }}</button>
    </div>
    <p v-if="user.pendingEmail" class="pending" role="status">
      {{ t('userArea.settings.account.pending', { email: user.pendingEmail }) }}
      <button type="button" class="link-button" :disabled="busy" @click="cancelEmail">{{ t('userArea.settings.account.cancelPending') }}</button>
    </p>
    <form v-if="emailOpen" class="inline-form" @submit.prevent="submitEmail">
      <label class="ua-field">
        {{ t('userArea.settings.account.newEmail') }}
        <input v-model="newEmail" type="email" autocomplete="email" required />
      </label>
      <label class="ua-field">
        {{ t('userArea.settings.account.currentPassword') }}
        <input v-model="emailPassword" type="password" autocomplete="current-password" required />
      </label>
      <div class="form-actions">
        <button type="button" class="ua-btn" @click="emailOpen = false">{{ t('userArea.settings.account.cancel') }}</button>
        <button type="submit" class="ua-btn is-primary" :disabled="busy || !newEmail || !emailPassword">{{ t('userArea.settings.account.sendLink') }}</button>
      </div>
    </form>

    <!-- Passwort -->
    <div class="ua-setting-row">
      <div>
        <div class="ua-setting-label">{{ t('userArea.settings.account.password') }}</div>
        <div class="ua-muted ua-setting-desc">
          {{ user.passwordChangedAt
            ? t('userArea.settings.account.passwordChangedOn', { date: shortDate(user.passwordChangedAt, locale) })
            : t('userArea.settings.account.passwordUnknown') }}
        </div>
      </div>
      <button v-if="!passwordOpen" type="button" class="ua-btn" @click="passwordOpen = true">{{ t('userArea.settings.account.changePassword') }}</button>
    </div>
    <form v-if="passwordOpen" class="inline-form" @submit.prevent="submitPassword">
      <label class="ua-field">
        {{ t('userArea.settings.account.currentPassword') }}
        <input v-model="currentPassword" type="password" autocomplete="current-password" required />
      </label>
      <label class="ua-field">
        {{ t('userArea.settings.account.newPassword') }}
        <input v-model="newPassword" type="password" autocomplete="new-password" required />
        <span class="ua-muted hint">{{ t('userArea.settings.account.passwordRule') }}</span>
      </label>
      <label class="ua-field">
        {{ t('userArea.settings.account.newPasswordRepeat') }}
        <input v-model="newPasswordRepeat" type="password" autocomplete="new-password" required />
      </label>
      <p v-if="passwordError" class="form-error" role="alert">{{ passwordError }}</p>
      <div class="form-actions">
        <button type="button" class="ua-btn" @click="closePassword">{{ t('userArea.settings.account.cancel') }}</button>
        <button type="submit" class="ua-btn is-primary" :disabled="busy || !currentPassword || !newPassword">{{ t('userArea.settings.account.savePassword') }}</button>
      </div>
    </form>

    <!-- Geräte -->
    <div class="devices-head">
      <h3>{{ t('userArea.settings.account.devices') }}</h3>
      <button type="button" class="ua-btn is-danger-outline" :disabled="busy" @click="signOutAll">{{ t('userArea.settings.account.signOutAll') }}</button>
    </div>
    <p v-if="devicesError" class="form-error" role="alert">{{ devicesError }}</p>
    <ul class="devices">
      <li v-for="device in devices" :key="device.id" class="ua-setting-row">
        <div class="device">
          <span class="device-icon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path :d="device.device === 'desktop' ? LAPTOP : PHONE" />
            </svg>
          </span>
          <div>
            <div class="ua-setting-label">
              {{ deviceName(device) }}
              <span v-if="device.current" class="ua-pill is-small is-success">{{ t('userArea.settings.account.thisDevice') }}</span>
            </div>
            <div class="ua-muted ua-setting-desc">{{ lastSeen(device) }}</div>
          </div>
        </div>
        <button
          v-if="!device.current"
          type="button"
          class="ua-btn"
          :aria-label="t('userArea.settings.account.signOutAria', { device: deviceName(device) })"
          :disabled="busy"
          @click="signOut(device)"
        >{{ t('userArea.settings.account.signOut') }}</button>
      </li>
    </ul>
    <p class="ua-muted note">{{ t('userArea.settings.account.devicesNote') }}</p>
  </section>
</template>

<script setup>
// Settings › Konto & Sicherheit: e-mail address (change with a confirmation
// link), password (needs the current one; signs out other devices) and the
// signed-in devices (UserSession rows, backend utils/sessions.js).
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '@/i18n'
import UserService from '@/services/UserService'
import { relativeTime, shortDate } from '../format'
import { useSettingsSave } from './useSettingsSave'

const emit = defineEmits(['saved'])
const { t, locale } = useI18n()
const router = useRouter()
const { store, fail } = useSettingsSave(emit)

const LAPTOP = 'M4 5h16v11H4zM2 19h20'
const PHONE = 'M8 2h8a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2'
const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,32}$/

const user = computed(() => store.user || {})
const busy = ref(false)

// "p•••••@example.org"
const maskedEmail = computed(() => {
  const [name, domain] = String(user.value.email || '').split('@')
  if (!domain) return user.value.email || ''
  return `${name.slice(0, 1)}•••••@${domain}`
})

const setUser = data => store.setUser({ ...store.user, ...data })

async function run (action) {
  busy.value = true
  try {
    return await action()
  } catch (err) {
    fail(err)
    return null
  } finally {
    busy.value = false
  }
}

// E-mail
const emailOpen = ref(false)
const newEmail = ref('')
const emailPassword = ref('')
const openEmail = () => { emailOpen.value = true; newEmail.value = ''; emailPassword.value = '' }

async function submitEmail () {
  const result = await run(() => UserService.changeEmail(newEmail.value.trim(), emailPassword.value))
  emailPassword.value = ''
  if (!result) return
  setUser(result.data.user)
  emailOpen.value = false
  emit('saved')
}

async function cancelEmail () {
  const result = await run(() => UserService.cancelEmailChange())
  if (result) setUser(result.data.user)
}

// Password
const passwordOpen = ref(false)
const currentPassword = ref('')
const newPassword = ref('')
const newPasswordRepeat = ref('')
const passwordError = ref('')

function closePassword () {
  passwordOpen.value = false
  currentPassword.value = newPassword.value = newPasswordRepeat.value = passwordError.value = ''
}

async function submitPassword () {
  passwordError.value = ''
  if (!PASSWORD_RULE.test(newPassword.value)) {
    passwordError.value = t('userArea.settings.account.passwordRule')
    return
  }
  if (newPassword.value !== newPasswordRepeat.value) {
    passwordError.value = t('userArea.settings.account.passwordMismatch')
    return
  }
  busy.value = true
  try {
    const { data } = await UserService.changePassword(currentPassword.value, newPassword.value)
    setUser(data.user)
    closePassword()
    emit('saved')
    await loadDevices()
  } catch (err) {
    passwordError.value = apiErrorMessage(err)
  } finally {
    busy.value = false
  }
}

// Devices
const devices = ref([])
const devicesError = ref('')

async function loadDevices () {
  devicesError.value = ''
  try {
    devices.value = (await UserService.sessions()).data
  } catch (err) {
    console.error('Loading devices failed:', err)
    devicesError.value = t('userArea.settings.account.devicesFailed')
  }
}
onMounted(loadDevices)

const deviceName = d => t('userArea.settings.account.deviceName', {
  browser: d.browser || t('userArea.settings.account.unknownBrowser'),
  os: d.os || t('userArea.settings.account.unknownOs')
})

const lastSeen = d => {
  if (d.current || Date.now() - new Date(d.lastSeenAt).getTime() < 10 * 60 * 1000) {
    return t('userArea.settings.account.activeNow')
  }
  return t('userArea.settings.account.lastSeen', { when: relativeTime(d.lastSeenAt, locale.value) })
}

async function signOut (device) {
  const result = await run(() => UserService.revokeSession(device.id))
  if (result) devices.value = devices.value.filter(d => d.id !== device.id)
}

async function signOutAll () {
  if (!window.confirm(t('userArea.settings.account.signOutAllConfirm'))) return
  const result = await run(() => UserService.revokeAllSessions())
  if (!result) return
  store.logout()
  router.push('/login')
}
</script>

<style lang="scss" scoped>
.state-ok { color: var(--lv-success-text, #1f6b45); font-weight: 700; }
.state-open { color: var(--lv-warning-text, #92400e); font-weight: 700; }

.pending {
  margin: -4px 0 12px;
  font-size: 14px;
  color: var(--lv-text-soft, #3b3f5c);
}

.link-button {
  font: inherit;
  font-weight: 700;
  background: none;
  border: none;
  padding: 0 4px;
  color: #7957d5;
  cursor: pointer;
  text-decoration: underline;
}

.inline-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px 16px;
  padding: 4px 0 18px;
}

.form-actions {
  grid-column: 1 / -1;
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
}

.form-error {
  grid-column: 1 / -1;
  margin: 0;
  color: var(--lv-danger-text, #b42318);
  font-weight: 600;
}

.hint { font-weight: 400; font-size: 13px; }

.devices-head {
  margin-top: 20px;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 12px;

  h3 { margin: 0; font-size: 17px; font-weight: 700; color: inherit; }
}

.devices {
  list-style: none;
  margin: 10px 0 0;
  padding: 0;
}

.device {
  display: flex;
  gap: 12px;
  align-items: center;
}

.device-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--lv-surface-3, #f1eff7);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.ua-pill { margin-left: 4px; vertical-align: 1px; }

.note { margin: 14px 0 0; font-size: 14px; }
</style>
