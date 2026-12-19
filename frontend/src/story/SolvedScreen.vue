<template>
  <div class="story-overlay" @keydown.esc="$emit('akte')">
    <section ref="panel" class="story-solved" role="dialog" aria-modal="true" aria-labelledby="story-solved-title" tabindex="-1">
      <h2 id="story-solved-title">{{ story.case.solvedScreen.title }}</h2>
      <p class="story-solved-text">{{ story.case.solvedScreen.text }}</p>

      <p class="story-xp">+{{ xp }} XP</p>
      <ul class="story-xp-lines">
        <li>{{ t('story.xpCase', { xp: rewards.caseXp }) }}</li>
        <li>{{ t('story.xpRiddles', { n: solvedCount, xp: solvedCount * rewards.perPuzzleXp }) }}</li>
      </ul>

      <ul class="story-stars">
        <li v-for="s in rewards.stars" :key="s.id" :class="{ got: stars && stars[s.id] }">
          <span class="story-star" aria-hidden="true">{{ stars && stars[s.id] ? '★' : '☆' }}</span>
          <span>{{ s.label }}</span>
          <span class="story-star-xp">{{ stars && stars[s.id] ? `+${s.xp} XP` : t('story.starMissing') }}</span>
        </li>
      </ul>

      <blockquote class="story-quote">
        <img :src="avatarUrl(story.case.characters[rewards.profileQuote.character].avatar)" alt="" />
        <div>
          <p>„{{ rewards.profileQuote.text }}“</p>
          <cite>{{ story.case.characters[rewards.profileQuote.character].name }} · {{ t('story.quoteUnlocked') }}</cite>
        </div>
      </blockquote>
      <p class="story-album">{{ t('story.album', { cards: cardCount }) }}</p>

      <p v-if="!loggedIn" class="story-guest-note">
        {{ t('story.guestNote') }}
        <router-link :to="{ path: '/login', query: { redirect: $route.fullPath } }">{{ t('story.login') }}</router-link>
      </p>
      <p v-else-if="level" class="story-guest-note">{{ t('story.levelNow', { level: level.level }) }}</p>

      <div class="story-solved-actions">
        <router-link class="button is-primary story-main-button" to="/faelle">{{ t('story.toMap') }}</router-link>
        <button type="button" class="button" @click="$emit('akte')">{{ t('story.showAkte') }}</button>
      </div>
    </section>
  </div>
</template>

<script setup>
// The end of a case: XP, the three stars, the unlocked quote.
import { computed, nextTick, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { avatarUrl } from './index.js'

const props = defineProps({
  story: { type: Object, required: true },
  state: { type: Object, required: true },
  stars: { type: Object, default: null },
  xp: { type: Number, required: true },
  loggedIn: { type: Boolean, default: false },
  level: { type: Object, default: null }
})
defineEmits(['akte'])
const { t } = useI18n()
const panel = ref(null)

const rewards = computed(() => props.story.case.rewards)
const solvedCount = computed(() => props.state.solved.length)
const cardCount = computed(() => props.state.cards.length)
onMounted(() => nextTick(() => panel.value?.focus({ preventScroll: true })))
</script>
