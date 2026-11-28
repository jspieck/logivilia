<template>
  <section class="ua-card">
    <h2>{{ t('userArea.settings.sections.profil.label') }}</h2>
    <p class="ua-muted intro">{{ t('userArea.settings.profileIntro') }}</p>

    <form class="edit-form" @submit.prevent="save">
      <label class="ua-field">
        {{ t('user.city') }}
        <input v-model="city" :placeholder="t('user.cityPlaceholder')" />
      </label>
      <div class="two-cols">
        <label class="ua-field">
          {{ t('user.gender') }}
          <select v-model="gender">
            <option v-for="g in GENDER_OPTIONS" :key="g" :value="g">{{ genderLabel(g) }}</option>
          </select>
        </label>
        <label class="ua-field">
          {{ t('user.birthyear') }}
          <select v-model="birthyear">
            <option :value="null">{{ t('user.genders.unspecified') }}</option>
            <option v-for="year in years" :key="year" :value="year">{{ year }}</option>
          </select>
        </label>
      </div>
      <label class="ua-field">
        {{ t('user.about') }}
        <textarea v-model="bio" :placeholder="t('user.aboutPlaceholder')"></textarea>
      </label>
      <div>
        <button type="submit" class="ua-btn is-primary" :disabled="saving">{{ t('common.save') }}</button>
      </div>
    </form>
  </section>
</template>

<script setup>
// Settings › Profil: city, gender, birth year, "Über mich" (moved from the
// old User.vue). Avatar, header colour and title arrive in Phase 3.
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useOruga } from '@oruga-ui/oruga-next'
import { useMainStore } from '@/store/store'
import UserService from '@/services/UserService'
import { useUserArea } from '../userArea'

const { t } = useI18n()
const oruga = useOruga()
const store = useMainStore()
const { user, updateUser } = useUserArea()

// Stored values stay German; only the displayed text is translated.
const GENDER_OPTIONS = ['', 'Männlich', 'Weiblich', 'Divers']
const GENDER_KEYS = { '': 'unspecified', 'Männlich': 'male', 'Weiblich': 'female', 'Divers': 'diverse' }
const genderLabel = g => t(`user.genders.${GENDER_KEYS[g] || 'unspecified'}`)

const thisYear = new Date().getFullYear()
const years = Array.from({ length: thisYear - 1900 }, (_, i) => thisYear - i)

const city = ref('')
const gender = ref('')
const birthyear = ref(null)
const bio = ref('')
const saving = ref(false)

watch(user, u => {
  city.value = u.city || ''
  gender.value = GENDER_KEYS[u.gender] ? u.gender : ''
  birthyear.value = u.birthyear || null
  bio.value = u.bio || ''
}, { immediate: true })

const notify = (message, variant) => oruga.notification.open({
  message, duration: 3000, variant, position: 'bottom-right'
})

async function save () {
  saving.value = true
  const changes = { city: city.value, gender: gender.value, birthyear: birthyear.value, bio: bio.value }
  try {
    await UserService.update(store.user.id, changes)
    updateUser(changes)
    notify(t('user.updated'), 'success')
  } catch (err) {
    console.error('Error updating profile:', err)
    notify(t('user.updateFailed'), 'danger')
  } finally {
    saving.value = false
  }
}
</script>

<style lang="scss" scoped>
.intro { margin: 0 0 22px; font-size: 15px; }

.edit-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
  max-width: 640px;
}

.two-cols {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 18px;
}
</style>
