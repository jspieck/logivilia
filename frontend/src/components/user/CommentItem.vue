<template>
  <li class="comment">
    <span class="avatar" aria-hidden="true">{{ initials(comment.user) }}</span>
    <div class="comment-body">
      <div class="comment-head">
        <strong>{{ comment.user || t('userArea.creator.deletedUser') }}</strong>
        <span class="ua-muted">
          <template v-if="puzzle">{{ t('userArea.creator.onPuzzle', { name: puzzleName(puzzle) }) }} · </template>{{ relativeTime(comment.date, locale) }}<template v-if="comment.upvotes != null"> · ▲ {{ comment.upvotes }}</template>
        </span>
        <span v-if="comment.open && showOpen" class="ua-pill is-small is-warning">{{ t('userArea.creator.unansweredTag') }}</span>
      </div>
      <div class="comment-text">{{ comment.text }}</div>
      <router-link :to="replyLink" class="reply">{{ t('userArea.creator.reply') }}</router-link>
    </div>
  </li>
</template>

<script setup>
// One comment of another player on an own puzzle, with a link to the
// puzzle's comments to answer it. `puzzle` is shown when the list mixes puzzles.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePuzzleName } from '@/puzzles/puzzleName'
import { initials, relativeTime } from './format'

const props = defineProps({
  comment: { type: Object, required: true },
  puzzleId: { type: Number, required: true },
  puzzle: { type: Object, default: null },
  showOpen: { type: Boolean, default: true }
})

const { t, locale } = useI18n()
const puzzleName = usePuzzleName()
const replyLink = computed(() => ({ path: `/puzzle/${props.puzzleId}`, hash: '#comment-area' }))
</script>

<style lang="scss" scoped>
@use '../../styles/user-area-vars' as ua;

.comment {
  padding: 12px 0;
  border-top: 1px solid var(--lv-border, #efedf7);
  display: flex;
  gap: 12px;
}

.avatar {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--lv-surface-3, #ece9f6);
  color: var(--lv-accent-text, #6c4cc9);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 13px;
}

.comment-body { min-width: 0; flex-grow: 1; }
.comment-head { font-size: 14px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.comment-text { font-size: 15px; margin-top: 2px; overflow-wrap: anywhere; }
.reply { font-size: 13px; font-weight: 700; }
</style>
