<template>
  <div>
    <div class="section-head">
      <h2 class="section-title">{{ t('review.tabs.reports') }}</h2>
      <div class="buttons has-addons" role="group" :aria-label="t('review.reports.filter')">
        <button
          v-for="s in ['open', 'handled']" :key="s" type="button" class="button is-small"
          :class="{ 'is-link is-selected': status === s }" :aria-pressed="status === s ? 'true' : 'false'"
          @click="load(s)"
        >{{ t(`review.reports.${s}`) }}</button>
      </div>
    </div>
    <p v-if="error" class="error-text">{{ error }}</p>
    <p v-else-if="loading" class="muted">{{ t('common.loading') }}</p>

    <template v-else>
      <!-- Held comments (word filter): only while looking at open items -->
      <section v-if="status === 'open'" class="block" data-testid="held-comments">
        <h3 class="subsection-title">{{ t('review.comments.heldTitle') }}</h3>
        <p class="muted small">{{ t('review.comments.heldIntro') }}</p>
        <p v-if="!held.length" class="empty">{{ t('review.comments.heldEmpty') }}</p>
        <ul v-else class="queue">
          <li v-for="c in held" :key="c.id" class="review-card">
            <div class="review-head">
              <div class="review-title">
                <span class="item-meta">
                  <a v-if="c.author" href="#" @click.prevent="$emit('open-user', c.author.id)">{{ c.author.username }}</a>
                  <template v-if="c.puzzle"> · {{ t('review.comments.on', { puzzle: '' }) }}<router-link :to="`/puzzle/${c.puzzle.id}#comment-area`">{{ c.puzzle.name || `#${c.puzzle.id}` }}</router-link></template>
                  · {{ formatDate(c.createdAt) }}
                </span>
                <span class="report-text">„{{ c.text }}“</span>
                <span v-if="c.words.length" class="item-meta">{{ t('review.comments.words', { words: c.words.join(', ') }) }}</span>
              </div>
              <div class="buttons">
                <button type="button" class="button is-small is-success" :disabled="busy === `held-${c.id}`" @click="release(c)">{{ t('review.comments.release') }}</button>
                <button type="button" class="button is-small is-danger is-outlined" :disabled="busy === `held-${c.id}`" @click="removeHeld(c)">{{ t('review.comments.delete') }}</button>
              </div>
            </div>
          </li>
        </ul>
      </section>

      <!-- Reported comments -->
      <section class="block" data-testid="comment-reports">
        <h3 class="subsection-title">{{ t('review.comments.title') }}</h3>
        <p v-if="!commentReports.length" class="empty">{{ t(status === 'open' ? 'review.comments.empty' : 'review.comments.emptyHandled') }}</p>
        <ul v-else class="queue">
          <li v-for="r in commentReports" :key="r.id" class="review-card" data-testid="comment-report">
            <div class="review-head">
              <div class="review-title">
                <span class="item-meta">
                  <a v-if="r.author" href="#" @click.prevent="$emit('open-user', r.author.id)">{{ r.author.username }}</a>
                  <template v-else>{{ t('review.unknownCreator') }}</template>
                  <template v-if="r.puzzle"> · {{ t('review.comments.on', { puzzle: '' }) }}<router-link :to="`/puzzle/${r.puzzle.id}#comment-area`">{{ r.puzzle.name || `#${r.puzzle.id}` }}</router-link></template>
                </span>
                <span class="report-text">„{{ r.commentText }}“</span>
                <span v-if="!r.commentId && r.status === 'open'" class="item-meta">{{ t('review.comments.deletedComment') }}</span>
                <span class="item-meta">
                  {{ t(`comments.reportReasons.${r.reason}`) }}
                  · {{ t('review.reports.by', { name: r.reporter ? r.reporter.username : t('review.unknownCreator') }) }}
                  · {{ formatDate(r.createdAt) }}
                  <template v-if="r.status === 'handled'">
                    · {{ t(`review.comments.resolution.${r.resolution}`) }},
                    {{ t('review.reports.handledBy', { name: r.handledBy ? r.handledBy.username : t('review.unknownCreator'), date: formatDate(r.handledAt) }) }}
                  </template>
                </span>
                <span v-if="r.text" class="item-meta">„{{ r.text }}“</span>
              </div>
              <div v-if="r.status === 'open'" class="buttons">
                <button type="button" class="button is-small" :disabled="busy === `cr-${r.id}`" @click="handleComment(r, 'keep')">{{ t('review.comments.keep') }}</button>
                <button v-if="r.commentId" type="button" class="button is-small is-danger is-outlined" :disabled="busy === `cr-${r.id}`" @click="handleComment(r, 'delete')">{{ t('review.comments.delete') }}</button>
              </div>
            </div>
          </li>
        </ul>
      </section>

      <!-- Reported profiles (user area Phase 5) -->
      <section id="reports" class="block">
        <h3 class="subsection-title">{{ t('review.reports.title') }}</h3>
        <p v-if="!reports.length" class="empty">{{ t(status === 'open' ? 'review.reports.empty' : 'review.reports.emptyHandled') }}</p>
        <ul v-else class="queue">
          <li v-for="r in reports" :key="r.id" class="review-card" data-testid="report">
            <div class="review-head">
              <div class="review-title">
                <router-link v-if="r.reported" :to="`/user/${r.reported.id}`" class="item-name">{{ r.reported.username }}</router-link>
                <span class="item-meta">
                  {{ t(`review.reports.reasons.${r.reason}`) }}
                  · {{ t('review.reports.by', { name: r.reporter ? r.reporter.username : t('review.unknownCreator') }) }}
                  · {{ formatDate(r.createdAt) }}
                  <template v-if="r.status === 'handled'">
                    · {{ t('review.reports.handledBy', { name: r.handledBy ? r.handledBy.username : t('review.unknownCreator'), date: formatDate(r.handledAt) }) }}
                  </template>
                </span>
                <span v-if="r.text" class="report-text">„{{ r.text }}“</span>
                <span v-if="r.reason === 'bio' && r.reported?.bio" class="item-meta">{{ t('review.reports.bio') }} „{{ r.reported.bio }}“</span>
              </div>
              <div class="buttons">
                <button v-if="r.reported" type="button" class="button is-small" @click="$emit('open-user', r.reported.id)">{{ t('review.tabs.users') }}</button>
                <button
                  v-if="r.status === 'open'" type="button" class="button is-small is-success"
                  :disabled="busy === `report-${r.id}`" @click="handleProfile(r)"
                >{{ t('review.reports.markHandled') }}</button>
              </div>
            </div>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<script setup>
// Admin "Meldungen" tab: comments held by the word filter, reported
// comments and reported profiles. Names open the user in the "Nutzer" tab.

import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '@/i18n'
import UserService from '@/services/UserService'
import ModerationService from '@/services/ModerationService'

const emit = defineEmits(['open-user', 'notify', 'changed'])
const { t, locale } = useI18n()

const status = ref('open')
const loading = ref(false)
const error = ref('')
const busy = ref(null)
const reports = ref([])
const commentReports = ref([])
const held = ref([])

const formatDate = value => (value ? new Date(value).toLocaleDateString(locale.value) : '')
const notify = (message, variant) => emit('notify', message, variant)

async function load (s = status.value) {
  status.value = s
  loading.value = true
  error.value = ''
  try {
    const [profiles, comments, heldRes] = await Promise.all([
      UserService.reports(s),
      ModerationService.commentReports(s),
      s === 'open' ? ModerationService.heldComments() : Promise.resolve({ data: [] })
    ])
    reports.value = profiles.data
    commentReports.value = comments.data
    held.value = heldRes.data
  } catch (err) {
    error.value = apiErrorMessage(err)
  } finally {
    loading.value = false
  }
}

async function act (key, action, done) {
  busy.value = key
  try {
    await action()
    done()
    emit('changed')
  } catch (err) {
    notify(apiErrorMessage(err), 'danger')
  } finally {
    busy.value = null
  }
}

const handleProfile = r => act(`report-${r.id}`, () => UserService.handleReport(r.id), () => {
  reports.value = reports.value.filter(x => x.id !== r.id)
  notify(t('review.reports.done', { name: r.reported ? r.reported.username : '' }))
})

// Handling one report handles every open report of that comment.
const handleComment = (r, resolution) => act(`cr-${r.id}`, () => ModerationService.handleCommentReport(r.id, resolution), () => {
  commentReports.value = commentReports.value.filter(x => !(x.id === r.id || (r.commentId && x.commentId === r.commentId)))
  notify(t(resolution === 'delete' ? 'review.comments.deleted' : 'review.comments.kept'))
})

const release = c => act(`held-${c.id}`, () => ModerationService.releaseComment(c.id), () => {
  held.value = held.value.filter(x => x.id !== c.id)
  notify(t('review.comments.released'))
})

const removeHeld = c => act(`held-${c.id}`, () => ModerationService.deleteComment(c.id), () => {
  held.value = held.value.filter(x => x.id !== c.id)
  notify(t('review.comments.deleted'))
})

onMounted(() => load())
</script>
