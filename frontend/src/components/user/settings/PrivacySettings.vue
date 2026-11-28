<template>
  <section class="ua-card">
    <h2>{{ t('userArea.settings.sections.privatsphaere.label') }}</h2>
    <p class="ua-muted ua-intro">
      {{ t('userArea.settings.privacy.intro') }}
      <router-link :to="{ name: 'UserProfile', params: { id: store.user?.id }, query: { ansicht: 'oeffentlich' } }">
        {{ t('userArea.settings.privacy.preview') }}
      </router-link>
    </p>
    <SwitchRow
      v-for="key in FLAGS"
      :key="key"
      :label="t(`userArea.settings.privacy.${key}.label`)"
      :desc="t(`userArea.settings.privacy.${key}.desc`)"
      :model-value="privacy[key]"
      :disabled="saving"
      @update:model-value="value => save({ privacy: { [key]: value } })"
    />
  </section>
</template>

<script setup>
// Settings › Privatsphäre: what other players see (User.privacy). Read on
// the server in utils/userView.js (city, gender, age) and
// utils/userPrivacy.js (statistics, solves, leaderboards). Saves each switch
// at once.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { settingsOf } from '@/settings/account'
import SwitchRow from './SwitchRow.vue'
import { useSettingsSave } from './useSettingsSave'

const emit = defineEmits(['saved'])
const { t } = useI18n()
const { store, saving, save } = useSettingsSave(emit)

const FLAGS = ['city', 'gender', 'age', 'stats', 'solves', 'leaderboard']
const privacy = computed(() => settingsOf(store.user).privacy)
</script>
