<template>
  <div class="print-view">
    <div class="print-toolbar no-print">
      <router-link to="/raetselhefte" class="button is-small">
        <ion-icon name="arrow-back-outline" aria-hidden="true"></ion-icon>
        <span>{{ t('booklets.back') }}</span>
      </router-link>
      <label class="solutions-switch">
        <input v-model="withSolutions" type="checkbox">
        <span>{{ t('booklets.withSolutions') }}</span>
      </label>
      <p class="print-hint">{{ t('print.hint') }}</p>
      <button type="button" class="button is-primary" :disabled="!booklet" @click="print">
        <ion-icon name="print-outline" aria-hidden="true"></ion-icon>
        <span>{{ t('print.printNow') }}</span>
      </button>
    </div>

    <div v-if="loadError" class="notification is-danger print-error">{{ loadError }}</div>
    <p v-else-if="!booklet" class="print-loading">{{ t('overview.loading') }}</p>

    <template v-else>
      <!-- Cover with the contents -->
      <section class="print-sheet booklet-cover-sheet" :style="{ '--accent': booklet.accent, '--accent-text': textOn(booklet.accent) }">
        <div class="cover-band">
          <img src="@/assets/logo.svg" alt="Logivilia" class="cover-logo">
          <p class="cover-kicker">{{ t('booklets.title') }} · {{ t('booklets.issue', { n: booklet.number }) }}</p>
          <h1>{{ titleOf(booklet) }}</h1>
          <p class="cover-description">{{ descriptionOf(booklet) }}</p>
        </div>

        <h2 class="contents-title">{{ t('booklets.contents') }}</h2>
        <ol class="contents">
          <li v-for="(p, i) in booklet.puzzles" :key="p.id">
            <span class="contents-number">{{ i + 1 }}</span>
            <span class="contents-name">{{ puzzleName(p) }}</span>
            <span class="contents-type" :style="{ '--type': typeColorLight(p.type) }">{{ t(`puzzleTypes.${p.type}`) }}</span>
            <span class="contents-size">{{ p.width && p.height ? `${p.width} × ${p.height}` : '' }}</span>
            <span class="contents-dots" :aria-label="t('print.difficulty', { n: p.difficulty })">
              <i v-for="d in 5" :key="d" :class="{ on: d <= p.difficulty }"></i>
            </span>
          </li>
          <li v-if="withSolutions" class="contents-solutions">
            <span class="contents-number"></span>
            <span class="contents-name">{{ t('booklets.solutions') }}</span>
          </li>
        </ol>

        <p class="cover-foot">
          <span>{{ difficultyText(booklet) }} · {{ t('booklets.puzzles', { n: booklet.puzzleCount }) }}</span>
          <span v-if="booklet.colorPrint" class="is-colour">{{ t('booklets.colorPrint') }}</span>
          <span>{{ t('booklets.fromSite') }}</span>
        </p>
      </section>

      <PrintSheet v-for="(p, i) in booklet.puzzles" :key="p.id" :puzzle="p" :number="i + 1" />

      <!-- Solutions, several per page -->
      <section v-if="withSolutions" class="print-sheet booklet-solutions">
        <h2>{{ t('booklets.solutions') }}</h2>
        <div class="solution-grid">
          <figure v-for="(p, i) in booklet.puzzles" :key="p.id" class="solution-card" :class="`is-${p.type}`">
            <figcaption><strong>{{ i + 1 }}</strong> {{ puzzleName(p) }}</figcaption>
            <template v-if="booklet.solutions[p.id]">
              <PrintNonogram v-if="p.type === 'nonogram'" :puzzle="p" :solution="booklet.solutions[p.id]" :max-width="80" :max-height="62" :max-cell="4" />
              <PrintLinelog v-else-if="p.type === 'linelog' || p.type === 'blocklog'" :puzzle="p" :solution="booklet.solutions[p.id]" :max-width="80" :max-height="62" :max-cell="5" />
              <PrintLogical v-else-if="p.type === 'logical'" :puzzle="p" :solution="booklet.solutions[p.id]" />
            </template>
          </figure>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
// One Rätselheft (/raetselhefte/:slug), ready to print: a cover with the
// contents, one page per puzzle (PrintSheet) and, optionally, the solutions
// on the last pages. "Save as PDF" in the print dialog makes the PDF.
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import BookletService from '@/services/BookletService'
import { apiErrorMessage } from '@/i18n'
import { usePuzzleName } from '@/puzzles/puzzleName'
import PrintSheet from './PrintSheet.vue'
import PrintNonogram from './PrintNonogram.vue'
import PrintLinelog from './PrintLinelog.vue'
import PrintLogical from './PrintLogical.vue'
import { textOn } from './printGeometry'
import { useBookletText } from './bookletText'

const { t } = useI18n()
const route = useRoute()
const puzzleName = usePuzzleName()
const { titleOf, descriptionOf, difficultyText } = useBookletText()

const booklet = ref(null)
const loadError = ref('')
const withSolutions = ref(true)

// The light-mode type colours: the page is paper, whatever the site theme.
const TYPE_PRINT = { logical: '#262664', nonogram: '#7957d5', linelog: '#f2b544' }
const typeColorLight = type => TYPE_PRINT[type] || '#262664'

const print = () => window.print()

watch(() => route.params.slug, async (slug) => {
  if (!slug) return
  booklet.value = null
  loadError.value = ''
  try {
    booklet.value = (await BookletService.show(slug)).data
    document.title = `${t('booklets.issue', { n: booklet.value.number })}: ${titleOf(booklet.value)} – Logivilia`
  } catch (error) {
    loadError.value = apiErrorMessage(error)
  }
}, { immediate: true })
</script>

<style lang="scss" scoped>
.print-error, .print-loading {
  max-width: 210mm;
  margin: 0 auto;
}

.solutions-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  cursor: pointer;
}

// Cover
.cover-band {
  margin: -12mm -12mm 8mm;
  padding: 14mm 14mm 12mm;
  background: var(--accent);
  color: var(--accent-text);

  h1 {
    margin: 2mm 0 3mm;
    font-size: 36pt;
    font-weight: 700;
    line-height: 1.05;
    color: inherit;
  }
}

.cover-logo {
  display: block;
  height: 10mm;
  width: auto;
  margin-bottom: 10mm;
  padding: 2mm 3mm;
  background: #ffffff;
  border-radius: 1.5mm;
}

.cover-kicker {
  margin: 0;
  font-size: 12pt;
  font-weight: 600;
  opacity: 0.9;
}

.cover-description {
  max-width: 140mm;
  margin: 0;
  font-size: 13pt;
  line-height: 1.4;
}

.contents-title {
  margin: 0 0 3mm;
  font-size: 15pt;
}

.contents {
  margin: 0 0 8mm;
  padding: 0;
  list-style: none;

  li {
    display: grid;
    grid-template-columns: 9mm 1fr 30mm 18mm 18mm;
    align-items: center;
    gap: 3mm;
    padding: 2mm 0;
    border-bottom: 0.25mm solid #dcdce6;
    font-size: 11pt;
  }
}

.contents-number { font-weight: 700; color: #262664; }
.contents-name { font-weight: 600; }
.contents-size { color: #555566; font-size: 10pt; }

.contents-type {
  display: inline-flex;
  align-items: center;
  gap: 2mm;
  font-size: 10pt;
  color: #444455;

  &::before {
    content: '';
    width: 2.5mm;
    height: 2.5mm;
    background: var(--type);
  }
}

.contents-dots {
  display: inline-flex;
  gap: 0.8mm;

  i {
    width: 2.2mm;
    height: 2.2mm;
    border: 0.3mm solid #262664;
    border-radius: 50%;
  }

  i.on { background: #262664; }
}

.contents-solutions { color: #555566; }

.cover-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 2mm 6mm;
  margin: 0;
  color: #555566;
  font-size: 10pt;

  .is-colour { color: #7a4d00; font-weight: 600; }
}

// Solutions
.booklet-solutions h2 {
  margin: 0 0 5mm;
  padding-bottom: 2mm;
  border-bottom: 0.6mm solid #262664;
  font-size: 18pt;
}

.solution-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6mm 8mm;
  align-items: start;
}

.solution-card {
  margin: 0;
  break-inside: avoid;

  figcaption {
    margin-bottom: 1.5mm;
    font-size: 10pt;

    strong { margin-right: 1.5mm; color: #262664; }
  }

  &.is-logical { grid-column: span 1; }
}

@media print {
  .cover-band { margin: 0 0 8mm; }
}

@media screen and (max-width: 840px) {
  .cover-band { margin: -16px -12px 16px; padding: 20px 16px; }
  .cover-band h1 { font-size: 28px; }
  .contents li { grid-template-columns: 24px 1fr auto; }
  .contents-size, .contents-dots { display: none; }
  .solution-grid { grid-template-columns: 1fr; }
}
</style>
