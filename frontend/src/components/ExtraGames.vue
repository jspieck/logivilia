<template>
  <div class="games-page">
    <header class="games-hero">
      <h1>{{ t('games.title') }}</h1>
      <p>{{ t('games.lead') }} <template v-if="locale !== 'de'">{{ t('games.language') }}</template></p>
    </header>

    <div class="game-list">
      <article v-for="g in games" :key="g.id" class="game-card">
        <a :href="g.solo" class="game-picture" tabindex="-1" aria-hidden="true">
          <img :src="`/images/games/${g.id}.jpg`" alt="" width="800" height="450">
        </a>
        <div class="game-body">
          <h2>{{ t(`games.${g.id}.name`) }}</h2>
          <p>{{ t(`games.${g.id}.text`) }}</p>
          <div class="game-links">
            <a :href="g.solo" class="button is-primary" :aria-label="`${t(`games.${g.id}.name`)}: ${t('games.solo')}`">{{ t('games.solo') }}</a>
            <a :href="g.together" class="button" :aria-label="`${t(`games.${g.id}.name`)}: ${t('games.together')}`">{{ t('games.together') }}</a>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup>
// Extra-Spiele (/spiele): choose one of the games that are not puzzles. They
// are pages of their own next to this app (kartenspiele/, fussball/, minigolf/), so these
// are plain links with the full address, not router links.
import { useI18n } from 'vue-i18n'

const { t, locale } = useI18n()

const games = [
  { id: 'fussball', solo: '/fussball/index.html#allein', together: '/fussball/index.html#neu' },
  { id: 'minigolf', solo: '/minigolf/index.html#allein', together: '/minigolf/index.html#neu' },
  { id: 'spades', solo: '/kartenspiele/index.html#spades', together: '/kartenspiele/index.html#spades/neu' },
  { id: 'hearts', solo: '/kartenspiele/index.html#hearts', together: '/kartenspiele/index.html#hearts/neu' }
]
</script>

<style lang="scss" scoped>
.games-page {
  width: 100%;
  padding: 24px 32px 40px;
}

.games-hero {
  max-width: 720px;
  margin-bottom: 28px;

  h1 {
    margin: 0 0 8px;
    font-size: 32px;
    font-weight: 600;
    line-height: 1.2;
    color: var(--lv-heading, #262664);
  }

  p {
    margin: 0;
    font-size: 17px;
    color: var(--lv-text-soft, #4b4b63);
  }
}

.game-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr));
  gap: 24px;
}

.game-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--lv-surface, #ffffff);
  border: 1px solid var(--lv-border, #e4e4ec);
  border-radius: 10px;
}

.game-picture img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}

.game-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: 18px;

  h2 {
    margin: 0 0 6px;
    font-size: 22px;
    font-weight: 600;
    line-height: 1.2;
    color: var(--lv-heading, #262664);
  }

  p {
    margin: 0 0 16px;
    color: var(--lv-text, #374151);
  }
}

.game-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: auto;
}

@media (max-width: 768px) {
  .games-page { padding: 20px 16px 32px; }
}
</style>
