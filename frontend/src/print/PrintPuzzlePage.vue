<template>
  <div class="print-view">
    <div class="print-toolbar no-print">
      <router-link :to="`/puzzle/${route.params.id}`" class="button is-small">
        <ion-icon name="arrow-back-outline" aria-hidden="true"></ion-icon>
        <span>{{ t('print.back') }}</span>
      </router-link>
      <p class="print-hint">{{ t('print.hint') }}</p>
      <button type="button" class="button is-primary" :disabled="!puzzle" @click="print">
        <ion-icon name="print-outline" aria-hidden="true"></ion-icon>
        <span>{{ t('print.printNow') }}</span>
      </button>
    </div>

    <div v-if="loadError" class="notification is-danger print-error">{{ loadError }}</div>
    <p v-else-if="!puzzle" class="print-loading">{{ t('overview.loading') }}</p>
    <PrintSheet v-else :puzzle="puzzle" />
  </div>
</template>

<script setup>
// Print view of one puzzle (/puzzle/:id/drucken): the empty puzzle on an A4
// page, without the site around it, and a QR code back to it online.
// ?auto=1 (Ctrl+P on the puzzle page) opens the print dialog once loaded.
import { ref, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PuzzleService from '@/services/PuzzleService'
import { apiErrorMessage } from '@/i18n'
import { localName } from '@/puzzles/puzzleName'
import PrintSheet from './PrintSheet.vue'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const puzzle = ref(null)
const loadError = ref('')

const print = () => window.print()

watch(() => route.params.id, async (id) => {
  if (!id) return
  puzzle.value = null
  loadError.value = ''
  try {
    puzzle.value = (await PuzzleService.show(id)).data
    // The file name a "save as PDF" suggests.
    document.title = `${localName(puzzle.value, locale.value)} – Logivilia`
    // Came here by Ctrl+P on the puzzle page: open the print dialog.
    if (route.query.auto) {
      router.replace({ query: {} })
      await nextTick()
      setTimeout(print, 300)
    }
  } catch (error) {
    loadError.value = apiErrorMessage(error)
  }
}, { immediate: true })
</script>

<style scoped>
.print-error, .print-loading {
  max-width: 210mm;
  margin: 0 auto;
}
</style>
