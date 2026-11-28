<template>
  <section id="follower" class="ua-card follow-card">
    <h2>{{ t('userArea.settings.follow.title') }}</h2>
    <p v-if="error" class="error-text" role="alert">{{ error }}</p>

    <h3>{{ t('userArea.settings.follow.following', following.length) }}</h3>
    <p v-if="loaded && !following.length" class="ua-muted empty">{{ t('userArea.settings.follow.noFollowing') }}</p>
    <ul v-else class="people">
      <li v-for="p in following" :key="p.id">
        <router-link :to="{ name: 'UserProfile', params: { id: p.id } }" class="person">
          <UserAvatar :avatar="p.avatar" :size="32" />
          <span class="person-name">{{ p.username }}</span>
        </router-link>
        <span class="ua-muted since">{{ t('userArea.settings.follow.since', { date: shortDate(p.since, locale) }) }}</span>
        <button type="button" class="ua-btn is-small" :disabled="busy === p.id" @click="unfollow(p)">
          {{ t('userArea.settings.follow.unfollow') }}
        </button>
      </li>
    </ul>

    <h3>{{ t('userArea.settings.follow.followers', followers.length) }}</h3>
    <p class="ua-muted note">{{ t('userArea.settings.follow.followersNote') }}</p>
    <p v-if="loaded && !followers.length" class="ua-muted empty">{{ t('userArea.settings.follow.noFollowers') }}</p>
    <ul v-else class="people">
      <li v-for="p in followers" :key="p.id">
        <router-link :to="{ name: 'UserProfile', params: { id: p.id } }" class="person">
          <UserAvatar :avatar="p.avatar" :size="32" />
          <span class="person-name">{{ p.username }}</span>
        </router-link>
        <span class="ua-muted since">{{ t('userArea.settings.follow.since', { date: shortDate(p.since, locale) }) }}</span>
      </li>
    </ul>
  </section>
</template>

<script setup>
// Settings › Benachrichtigungen, below the switches: whom the user follows
// (with "Nicht mehr folgen") and who follows them. Only the user sees the
// names of their followers (owner decision 2026-11-28); everyone else sees
// the number on the profile.
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMainStore } from '@/store/store'
import { apiErrorMessage } from '@/i18n'
import UserService from '@/services/UserService'
import UserAvatar from '@/components/UserAvatar.vue'
import { shortDate } from '../format'

const { t, locale } = useI18n()
const store = useMainStore()

const following = ref([])
const followers = ref([])
const loaded = ref(false)
const error = ref('')
const busy = ref(null)

async function load () {
  error.value = ''
  try {
    const [a, b] = await Promise.all([UserService.following(), UserService.followers(store.user.id)])
    following.value = a.data
    followers.value = b.data
  } catch (err) {
    error.value = apiErrorMessage(err)
  } finally {
    loaded.value = true
  }
}

async function unfollow (person) {
  busy.value = person.id
  try {
    await UserService.unfollow(person.id)
    following.value = following.value.filter(p => p.id !== person.id)
  } catch (err) {
    error.value = apiErrorMessage(err)
  } finally {
    busy.value = null
  }
}

onMounted(load)
</script>

<style lang="scss" scoped>
.follow-card { margin-top: 20px; scroll-margin-top: 80px; }

h3 {
  margin: 18px 0 6px;
  font-size: 16px;
  font-weight: 800;
  color: var(--lv-heading, #262664);
}

.empty, .note { margin: 0 0 6px; font-size: 14px; }

.people {
  list-style: none;
  margin: 0;
  padding: 0;

  li {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 12px;
    padding: 8px 0;
    border-top: 1px solid var(--lv-border-soft, #efedf7);
  }
}

.person {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-grow: 1;
  min-width: 0;
  text-decoration: none;
  color: var(--lv-heading, #262664);

  &:hover .person-name { text-decoration: underline; }
}

.person-name { font-weight: 700; overflow-wrap: anywhere; }
.since { font-size: 13px; }
.ua-btn.is-small { min-height: 36px; padding: 4px 12px; font-size: 14px; }
.error-text { color: var(--lv-danger-text, #b42318); }
</style>
