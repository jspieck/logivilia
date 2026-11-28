<template>
  <div class="visitor-bar">
    <div class="ua-container bar-row">
      <div class="numbers">
        <span data-testid="followers">
          <strong>{{ integer(user.followers) }}</strong>{{ ' ' }}<router-link
            v-if="preview"
            class="ua-muted followers-link"
            :to="{ name: 'UserSettings', params: { id: user.id, section: 'benachrichtigungen' }, hash: '#follower' }"
          >{{ t('userArea.visitor.followers', user.followers || 0) }}</router-link><span
            v-else class="ua-muted"
          >{{ t('userArea.visitor.followers', user.followers || 0) }}</span>
        </span>
        <span><strong>{{ integer(createdTotal) }}</strong> <span class="ua-muted">{{ t('userArea.visitor.ownPuzzles', createdTotal) }}</span></span>
        <span v-if="puzzleSolves">
          <strong>{{ integer(puzzleSolves) }}</strong> <span class="ua-muted">{{ t('userArea.visitor.puzzleSolves', puzzleSolves) }}</span>
        </span>
      </div>
      <button
        type="button"
        class="ua-btn follow-btn"
        :class="{ 'is-primary': !user.following }"
        :aria-pressed="user.following ? 'true' : 'false'"
        :disabled="preview || busy"
        :title="preview ? t('userArea.visitor.previewOnly') : undefined"
        @click="toggleFollow"
      >{{ user.following ? t('userArea.visitor.following') : t('userArea.visitor.follow') }}</button>
      <button
        type="button"
        class="ua-btn report-btn"
        :aria-expanded="reporting ? 'true' : 'false'"
        :disabled="preview"
        :title="preview ? t('userArea.visitor.previewOnly') : undefined"
        :aria-label="t('userArea.visitor.reportLabel')"
        @click="openReport"
      >{{ t('userArea.visitor.report') }}</button>
    </div>

    <p v-if="message" class="ua-container bar-message" :class="{ 'is-error': messageIsError }" role="status">{{ message }}</p>

    <div v-if="reporting" class="ua-container">
      <form class="report-form" @submit.prevent="sendReport">
        <strong class="report-title">{{ t('userArea.report.title', { name: user.username }) }}</strong>
        <fieldset>
          <legend class="ua-muted">{{ t('userArea.report.question') }}</legend>
          <label v-for="r in REASONS" :key="r" class="reason">
            <input v-model="reason" type="radio" name="report-reason" :value="r" />
            {{ t(`userArea.report.reasons.${r}`) }}
          </label>
        </fieldset>
        <label class="ua-field">
          <span>{{ t('userArea.report.text') }}</span>
          <textarea v-model="text" rows="2" :maxlength="TEXT_MAX"></textarea>
        </label>
        <p class="ua-muted report-note">{{ t('userArea.report.note') }}</p>
        <div class="report-actions">
          <button type="button" class="ua-btn" @click="closeReport">{{ t('userArea.report.cancel') }}</button>
          <button type="submit" class="ua-btn is-navy" :disabled="busy">{{ t('userArea.report.send') }}</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
// Bar under the header on someone else's profile: followers, own puzzles,
// solves of them; Folgen and Melden (with the report form from the
// ProfileHeader artboard). Guests are sent to the login. In the owner's
// preview both buttons are disabled and the follower count links to the
// follower list in Settings › Benachrichtigungen.
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useMainStore } from '@/store/store'
import { apiErrorMessage } from '@/i18n'
import UserService from '@/services/UserService'
import { integer as formatInteger } from './format'

const props = defineProps({
  user: { type: Object, required: true },
  createdTotal: { type: Number, default: 0 },
  // The owner looks at their own public profile.
  preview: { type: Boolean, default: false }
})
const emit = defineEmits(['update'])

const { t, locale } = useI18n()
const store = useMainStore()
const router = useRouter()
const route = useRoute()

const REASONS = ['username', 'bio', 'other']
const TEXT_MAX = 500

const integer = n => formatInteger(n, locale.value)
const puzzleSolves = computed(() => props.user.puzzles?.solves || 0)

const busy = ref(false)
const message = ref('')
const messageIsError = ref(false)
const reporting = ref(false)
const reason = ref('username')
const text = ref('')

function needLogin () {
  if (store.isUserLoggedIn) return false
  router.push({ path: '/login', query: { redirect: route.fullPath } })
  return true
}

function show (msg, isError = false) {
  message.value = msg
  messageIsError.value = isError
}

async function toggleFollow () {
  if (needLogin()) return
  busy.value = true
  show('')
  try {
    const { data } = props.user.following
      ? await UserService.unfollow(props.user.id)
      : await UserService.follow(props.user.id)
    emit('update', { following: data.following, followers: data.followers })
  } catch (err) {
    show(apiErrorMessage(err), true)
  } finally {
    busy.value = false
  }
}

function openReport () {
  if (needLogin()) return
  show('')
  reporting.value = true
}

function closeReport () {
  reporting.value = false
  reason.value = 'username'
  text.value = ''
}

async function sendReport () {
  busy.value = true
  try {
    await UserService.report(props.user.id, { reason: reason.value, text: text.value.trim() || undefined })
    closeReport()
    show(t('userArea.report.sent'))
  } catch (err) {
    show(apiErrorMessage(err), true)
  } finally {
    busy.value = false
  }
}
</script>

<style lang="scss" scoped>
.visitor-bar {
  background: var(--lv-surface, #ffffff);
  border-bottom: 1px solid var(--lv-border, #e6e3f2);
}

.bar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  padding-top: 12px;
  padding-bottom: 12px;
}

.numbers {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  flex-grow: 1;
  font-size: 15px;
  color: var(--lv-heading, #262664);
}

.followers-link { text-decoration: underline; }

.follow-btn { padding-left: 20px; padding-right: 20px; }
.report-btn { color: var(--lv-muted, #5b5f7a); font-size: 14px; font-weight: 600; }

// Phones: numbers on their own line, then Folgen (wide) and Melden side by side.
@media (max-width: 560px) {
  .numbers { flex-basis: 100%; }
  .follow-btn { flex: 1; }
}

.bar-message {
  margin: 0;
  padding-bottom: 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--lv-success-text, #166534);

  &.is-error { color: var(--lv-danger-text, #b42318); }
}

.report-form {
  max-width: 560px;
  margin-bottom: 16px;
  padding: 16px;
  border: 1px solid var(--lv-border, #e6e3f2);
  border-radius: 12px;
  background: var(--lv-surface-2, #faf9fd);
  display: flex;
  flex-direction: column;
  gap: 10px;
  color: var(--lv-heading, #262664);

  fieldset { border: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 4px; font-size: 15px; }
  legend { font-size: 14px; margin-bottom: 4px; }
}

.report-title { font-size: 16px; }

.reason {
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 32px;
  cursor: pointer;

  // Drawn here: native radios follow the system theme, not the site's.
  input {
    appearance: none;
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    margin: 0;
    border-radius: 50%;
    border: 2px solid var(--lv-border-strong, #b9b3d6);
    background: var(--lv-surface, #ffffff);
    cursor: pointer;

    &:checked { border-color: #7957d5; box-shadow: inset 0 0 0 3px var(--lv-surface, #ffffff); background: #7957d5; }
    &:focus-visible { outline: 2px solid #7957d5; outline-offset: 2px; }
  }
}

.report-note { margin: 0; font-size: 13px; }

.report-actions { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; }

.ua-btn.is-navy {
  border-color: var(--lv-heading, #262664);
  background: var(--lv-heading, #262664);
  color: var(--lv-surface, #ffffff);
}
</style>
