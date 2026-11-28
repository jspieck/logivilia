<template>
  <section class="ua-card">
    <h2>{{ t('userArea.settings.sections.benachrichtigungen.label') }}</h2>
    <p class="ua-muted ua-intro">{{ t('userArea.settings.notify.intro') }}</p>
    <SwitchRow
      v-for="key in KINDS"
      :key="key"
      :label="t(`userArea.settings.notify.${key}.label`)"
      :desc="t(`userArea.settings.notify.${key}.desc`)"
      :model-value="notifications[key]"
      :disabled="saving"
      @update:model-value="value => save({ notifications: { [key]: value } })"
    />
    <p v-if="store.user && store.user.emailVerified === false" class="ua-muted note">{{ t('userArea.settings.notify.unverified') }}</p>
    <p class="ua-muted note">{{ t('userArea.settings.notify.always') }}</p>
  </section>
  <FollowSettings />
</template>

<script setup>
// Settings › Benachrichtigungen: which e-mails the server sends
// (User.notifications; backend utils/reviewMails.js, utils/commentMails.js,
// utils/followMails.js), then the follow lists (FollowSettings).
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { settingsOf } from '@/settings/account'
import SwitchRow from './SwitchRow.vue'
import FollowSettings from './FollowSettings.vue'
import { useSettingsSave } from './useSettingsSave'

const emit = defineEmits(['saved'])
const { t } = useI18n()
const { store, saving, save } = useSettingsSave(emit)

const KINDS = ['review', 'comment', 'reply', 'follow']
const notifications = computed(() => settingsOf(store.user).notifications)
</script>

<style scoped>
.note { margin: 14px 0 0; font-size: 14px; }
</style>
