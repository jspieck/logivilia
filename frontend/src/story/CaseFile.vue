<template>
  <aside ref="panel" class="story-akte" role="dialog" aria-modal="true" :aria-label="t('story.akte')" tabindex="-1" @keydown.esc="$emit('close')">
    <header class="story-akte-head">
      <h2>{{ t('story.akte') }}</h2>
      <button ref="closeButton" type="button" class="button is-small" @click="$emit('close')">{{ t('story.close') }}</button>
    </header>
    <p class="story-akte-meta">
      {{ t('story.requiredProgress', { n: requiredSolved, total: requiredTotal }) }}
      · {{ t('story.lupenCount', { n: state.lupen }) }}
      <template v-if="state.kiki"> · {{ t('story.kikiFound') }}</template>
    </p>
    <p v-if="intro" class="story-akte-intro">{{ intro }}</p>
    <div v-if="cards.length" class="story-akte-grid">
      <ClueCard v-for="c in cards" :key="c.id" :card="c" :stamped="state.stamps.includes(c.id)" mini />
    </div>
    <p v-else class="story-akte-empty">{{ t('story.noCards') }}</p>
    <div class="story-akte-foot">
      <button v-if="!finalSolved" type="button" class="button is-primary story-main-button" :disabled="!finalReady" @click="$emit('solve')">
        {{ t('story.solveCase') }}
      </button>
      <p v-if="!finalSolved && !finalReady" class="story-akte-hint">{{ t('story.solveCaseLater') }}</p>
      <p v-if="finalSolved" class="story-akte-hint">{{ t('story.caseSolvedNote') }}</p>
    </div>
  </aside>
</template>

<script setup>
// The Fallakte: every card in the order it was found, stamps on refuted
// false leads, and "Fall lösen" once every Hinweis card for the final
// logical is there.
import { computed, nextTick, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ClueCard from './ClueCard.vue'

const props = defineProps({
  story: { type: Object, required: true },
  state: { type: Object, required: true },
  finalReady: { type: Boolean, default: false },
  finalSolved: { type: Boolean, default: false },
  intro: { type: String, default: '' }
})
defineEmits(['close', 'solve'])

const { t } = useI18n()
const closeButton = ref(null)

const cards = computed(() => props.state.cards.map(id => props.story.clues.find(c => c.id === id)).filter(Boolean))
const required = computed(() => props.story.puzzles.filter(p => p.required))
const requiredTotal = computed(() => required.value.length)
const requiredSolved = computed(() => required.value.filter(p => props.state.solved.includes(p.id)).length)

onMounted(() => nextTick(() => closeButton.value?.focus()))
</script>
