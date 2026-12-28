<template>
  <div class="booklets-page">
    <header class="booklets-hero">
      <h1>{{ t('booklets.title') }}</h1>
      <p>{{ t('booklets.lead') }}</p>
    </header>

    <div v-if="loadError" class="notification is-danger">{{ loadError }}</div>
    <p v-else-if="loading" class="booklets-note">{{ t('overview.loading') }}</p>
    <p v-else-if="!booklets.length" class="booklets-note">{{ t('booklets.empty') }}</p>

    <div v-else class="booklet-list">
      <article v-for="b in booklets" :key="b.slug" class="booklet-card">
        <router-link :to="`/raetselhefte/${b.slug}`" class="booklet-cover" :style="{ '--accent': b.accent, '--accent-text': textOn(b.accent) }"
                     tabindex="-1" aria-hidden="true">
          <span class="cover-issue">{{ t('booklets.issue', { n: b.number }) }}</span>
          <span class="cover-title">{{ titleOf(b) }}</span>
          <span class="cover-thumbs">
            <PuzzleThumb v-for="p in b.puzzles.slice(0, 4)" :key="p.id" :puzzle="p" />
          </span>
          <span class="cover-brand">Logivilia</span>
        </router-link>

        <div class="booklet-body">
          <p class="booklet-issue">{{ t('booklets.issue', { n: b.number }) }}</p>
          <h2><router-link :to="`/raetselhefte/${b.slug}`">{{ titleOf(b) }}</router-link></h2>
          <p class="booklet-description">{{ descriptionOf(b) }}</p>
          <ul class="booklet-facts">
            <li>{{ t('booklets.puzzles', { n: b.puzzleCount }) }}</li>
            <li v-for="(count, type) in b.types" :key="type" class="type-fact" :style="{ '--type': typeColor(type) }">
              {{ count }} × {{ t(`puzzleTypes.${type}`) }}
            </li>
            <li>{{ difficultyText(b) }}</li>
            <li :class="b.colorPrint ? 'is-colour' : 'is-bw'">{{ b.colorPrint ? t('booklets.colorPrint') : t('booklets.bw') }}</li>
          </ul>
          <router-link :to="`/raetselhefte/${b.slug}`" class="button is-primary booklet-open">
            <ion-icon name="print-outline" aria-hidden="true"></ion-icon>
            <span>{{ t('booklets.open') }}</span>
          </router-link>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup>
// Rätselhefte (/raetselhefte): the printable puzzle sets the server puts
// together (backend/booklets/booklets.json), each a cover and its facts.
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import BookletService from '@/services/BookletService'
import { apiErrorMessage } from '@/i18n'
import PuzzleThumb from '@/components/user/PuzzleThumb.vue'
import { typeColor } from '@/puzzles/typeColors'
import { textOn } from './printGeometry'
import { useBookletText } from './bookletText'

const { t } = useI18n()
const { titleOf, descriptionOf, difficultyText } = useBookletText()

const booklets = ref([])
const loading = ref(true)
const loadError = ref('')

onMounted(async () => {
  try {
    booklets.value = (await BookletService.index()).data
  } catch (error) {
    loadError.value = apiErrorMessage(error)
  } finally {
    loading.value = false
  }
})
</script>

<style lang="scss" scoped>
.booklets-page {
  width: 100%;
  padding: 24px 32px 40px;
}

.booklets-hero {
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

.booklets-note { color: var(--lv-muted, #666666); }

.booklet-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(440px, 100%), 1fr));
  gap: 24px;
}

.booklet-card {
  display: flex;
  align-items: flex-start;
  gap: 20px;
  padding: 18px;
  background: var(--lv-surface, #ffffff);
  border: 1px solid var(--lv-border, #e4e4ec);
  border-radius: 10px;
}

// A small cover in A4 proportions.
.booklet-cover {
  flex: 0 0 132px;
  width: 132px;
  aspect-ratio: 210 / 297;
  display: flex;
  flex-direction: column;
  padding: 12px 10px 8px;
  background: var(--accent);
  color: var(--accent-text);
  border-radius: 3px;
  box-shadow: 0 6px 16px rgba(20, 20, 60, 0.18);
  transition: transform 0.15s ease;

  &:hover { transform: translateY(-2px); }

  .cover-issue { font-size: 11px; font-weight: 600; opacity: 0.85; }
  .cover-title { margin-top: 2px; font-size: 16px; font-weight: 700; line-height: 1.15; }

  .cover-thumbs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
    margin-top: auto;

    :deep(.thumb) { height: 40px; border-radius: 2px; }
    :deep(.thumb-grid) { transform: scale(0.42); }
  }

  .cover-brand { margin-top: 6px; font-size: 10px; font-weight: 600; opacity: 0.8; }
}

.booklet-body {
  display: flex;
  flex-direction: column;
  min-width: 0;

  h2 {
    margin: 0 0 6px;
    font-size: 22px;
    font-weight: 600;
    line-height: 1.2;

    a { color: var(--lv-heading, #262664); }
  }
}

.booklet-issue {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--lv-muted, #666666);
}

.booklet-description {
  margin: 0 0 12px;
  color: var(--lv-text, #374151);
}

.booklet-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0 0 16px;
  padding: 0;
  list-style: none;

  li {
    padding: 2px 10px;
    border-radius: 999px;
    background: var(--lv-surface-3, #f1f1f6);
    color: var(--lv-text, #374151);
    font-size: 13px;
  }

  .type-fact {
    display: inline-flex;
    align-items: center;
    gap: 6px;

    &::before {
      content: '';
      width: 8px;
      height: 8px;
      border-radius: 2px;
      background: var(--type);
    }
  }

  .is-colour { background: var(--lv-warning-soft, #fef3c7); color: var(--lv-warning-text, #92400e); }
}

.booklet-open {
  align-self: flex-start;
  margin-top: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

@media (max-width: 768px) {
  .booklets-page { padding: 20px 16px 32px; }
}

@media (max-width: 560px) {
  .booklet-list { grid-template-columns: 1fr; }

  .booklet-card { padding: 14px; gap: 14px; }

  .booklet-cover { flex-basis: 84px; width: 84px; padding: 8px 7px 6px; }
  .booklet-cover .cover-title { font-size: 13px; }
  .booklet-cover .cover-thumbs { display: none; }
}
</style>
