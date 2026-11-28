<template>
  <div class="tab-stack">
    <router-link :to="{ name: 'UserPuzzles', params: { id: route.params.id } }" class="back-link">
      ← {{ t('userArea.puzzles.back') }}
    </router-link>

    <section class="ua-card">
      <p v-if="error" class="error-text">{{ error }}</p>
      <template v-else-if="puzzle">
        <h2>{{ puzzleName(puzzle) }}</h2>
        <p class="ua-muted meta">{{ t(`creator.type.${puzzle.type}`) }}</p>
        <router-link :to="`/puzzle/${puzzle.id}`" class="ua-btn">{{ t('userArea.puzzles.open') }}</router-link>
      </template>
      <p v-else class="ua-muted">{{ t('common.loading') }}</p>
    </section>

    <ComingSoon :title="t('userArea.puzzles.statsTitle')" :text="t('userArea.puzzles.statsSoon')" />
  </div>
</template>

<script setup>
// Detail page of one own published puzzle (/user/:id/raetsel/:puzzleId).
// The statistics arrive in Phase 2; for now name, type and a link.
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '@/i18n'
import PuzzleService from '@/services/PuzzleService'
import { usePuzzleName } from '@/puzzles/puzzleName'
import ComingSoon from './ComingSoon.vue'

const { t } = useI18n()
const route = useRoute()
const puzzleName = usePuzzleName()

const puzzle = ref(null)
const error = ref('')

watch(() => route.params.puzzleId, async (id) => {
  puzzle.value = null
  error.value = ''
  try {
    puzzle.value = (await PuzzleService.show(id)).data
  } catch (err) {
    error.value = apiErrorMessage(err)
  }
}, { immediate: true })
</script>

<style lang="scss" scoped>
.tab-stack { display: flex; flex-direction: column; gap: 16px; }
.back-link { font-weight: 600; text-decoration: none; }
.meta { margin: 4px 0 14px; }
.error-text { color: #b42318; }
</style>
