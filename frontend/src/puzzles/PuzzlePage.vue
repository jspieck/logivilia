<template>
  <div class="puzzle-container">
    <div v-if="loadError" class="notification is-danger">{{ loadError }}</div>

    <template v-else-if="puzzle">
      <!-- Author and Admins: review status and the way back into the editor. -->
      <div v-if="canEditHere" class="owner-bar" :class="`is-${status}`">
        <div class="owner-status">
          <span class="status-tag" :class="`is-${status}`">{{ t(`creator.status.${status}`) }}</span>
          <span v-if="status === 'pending'">{{ t('creator.pendingText') }}</span>
          <span v-else-if="status === 'rejected'">
            {{ t('creator.rejectedText') }} <em v-if="puzzle.reviewNote">„{{ puzzle.reviewNote }}“</em>
          </span>
        </div>
        <div class="owner-actions">
          <template v-if="canReview">
            <button v-if="hasSolutionPicture(puzzle)" type="button" class="button is-small edit-link"
                    :aria-expanded="String(pictureOpen)" @click="pictureOpen = !pictureOpen">
              <ion-icon name="image-outline" aria-hidden="true"></ion-icon>
              <span>{{ t(pictureOpen ? 'review.picture.hide' : 'review.picture.show') }}</span>
            </button>
            <button type="button" class="button is-small is-success" :disabled="reviewBusy" @click="decide('approve')">
              {{ t('review.approve') }}
            </button>
            <button type="button" class="button is-small is-danger is-outlined" :disabled="reviewBusy"
                    :aria-expanded="String(rejectOpen)" aria-controls="reject-form" @click="rejectOpen = !rejectOpen">
              {{ t('review.reject') }}
            </button>
          </template>
          <router-link v-if="nextReviewId" :to="`/puzzle/${nextReviewId}`" class="button is-small is-primary edit-link">
            <span>{{ t('review.next') }}</span>
            <ion-icon name="arrow-forward-outline" aria-hidden="true"></ion-icon>
          </router-link>
          <router-link v-if="canReview || nextReviewId !== undefined" to="/admin/review" class="button is-small edit-link">
            {{ t('review.toQueue') }}
          </router-link>
          <router-link :to="editPath(puzzle)" class="button is-small is-primary is-outlined edit-link">
            <ion-icon name="create-outline" aria-hidden="true"></ion-icon>
            <span>{{ t('creator.edit') }}</span>
          </router-link>
        </div>
        <form v-if="canReview && rejectOpen" id="reject-form" class="reject-form" @submit.prevent="decide('reject')">
          <textarea v-model="reviewNote" class="textarea" rows="2" maxlength="2000"
                    :aria-label="t('review.notePlaceholder')" :placeholder="t('review.notePlaceholder')"></textarea>
          <button type="submit" class="button is-small is-danger" :disabled="reviewBusy || !reviewNote.trim()">
            {{ t('review.reject') }}
          </button>
        </form>
        <SolutionPicture v-if="canReview && pictureOpen" class="review-picture" :puzzle-id="puzzle.id" />
      </div>

      <div v-if="puzzleType.showHeader" class="puzzle-header">
        <h1 class="puzzle-title">
          {{ puzzleName(puzzle) }}
          <span v-if="mosaic" class="mosaic-tag">{{ t('mosaic.tag') }}</span>
        </h1>
        <div class="puzzle-header-side">
          <DifficultyIndicator :difficulty="puzzle.difficulty" :maxDifficulty="5" />
          <PuzzleRules :type="puzzle.type" :mosaic="mosaic" />
          <router-link v-if="printable" :to="printPath" class="button is-small print-link no-print" :title="t('print.title')">
            <ion-icon name="print-outline" aria-hidden="true"></ion-icon>
            <span>{{ t('print.action') }}</span>
          </router-link>
        </div>
      </div>
      <div v-else class="puzzle-actions no-print">
        <PuzzleRules :type="puzzle.type" :mosaic="mosaic" />
        <router-link v-if="printable" :to="printPath" class="button is-small print-link" :title="t('print.title')">
          <ion-icon name="print-outline" aria-hidden="true"></ion-icon>
          <span>{{ t('print.action') }}</span>
        </router-link>
      </div>

      <div class="puzzle-body">
        <component
          :is="boardFor(puzzle)"
          :key="puzzle.id"
          :puzzle="puzzle"
          :submit="submit"
          :offline-result="offlineResult"
          @solved="solvedNow = true"
        />

        <component :is="puzzleType.adminPanel" v-if="puzzleType.adminPanel && canSeeSource" :puzzle-id="puzzle.id" />

        <div v-if="isPublished" class="rating-section">
          <h3>{{ t('overview.rating') }}</h3>
          <StarRating v-if="store.isUserLoggedIn" :model-value="rating" :max="5" @update:model-value="saveRating" />
          <p v-else class="login-message">{{ t('puzzle.loginToRate') }}</p>
        </div>

        <div v-if="solvedNow || alreadySolved || bestSeconds" class="status-section">
          <div v-if="solvedNow" class="success-message">
            <ion-icon name="checkmark-circle-outline"></ion-icon>
            {{ t('puzzle.solvedNow') }}
          </div>
          <div v-else-if="alreadySolved" class="already-solved">
            {{ t('puzzle.alreadySolved') }}
          </div>
          <div v-if="bestSeconds" class="best-time">
            <ion-icon name="trophy-outline"></ion-icon>
            {{ t('puzzle.bestTime', { time: formatTime(bestSeconds) }) }}
            <strong v-if="newBest" class="new-best">{{ t('puzzle.newBest') }}</strong>
          </div>
          <p v-if="solvedNow && helped" class="helped">{{ t('puzzle.solvedWithHelp') }}</p>
          <!-- An Admin who just tested a pending puzzle can approve it right here. -->
          <div v-if="canReview" class="next-puzzle">
            <button type="button" class="button is-success" :disabled="reviewBusy" @click="decide('approve')">
              {{ t('review.approve') }}
            </button>
          </div>
          <div v-else-if="nextReviewId" class="next-puzzle">
            <router-link :to="`/puzzle/${nextReviewId}`" class="button is-primary">
              {{ t('review.next') }}
              <ion-icon name="arrow-forward-outline"></ion-icon>
            </router-link>
          </div>
          <div v-else-if="solvedNow || alreadySolved" class="next-puzzle">
            <router-link v-if="nextId" :to="{ path: `/puzzle/${nextId}`, query: listQuery }" class="button is-primary">
              {{ store.isUserLoggedIn ? t('puzzle.nextUnsolved') : t('puzzle.nextPuzzle') }}
              <ion-icon name="arrow-forward-outline"></ion-icon>
            </router-link>
            <p v-else-if="nextId === null && store.isUserLoggedIn" class="all-solved">{{ t('puzzle.allSolved') }}</p>
          </div>
        </div>

        <PuzzleTimes v-if="isPublished" :puzzle-id="puzzle.id" :refresh="timesRefresh" />
      </div>

      <CommentSystem v-if="isPublished" :puzzleId="puzzle.id" />
    </template>
  </div>
</template>

<script setup>
// One page for every puzzle type: loads the puzzle, renders the type's board
// (see ./index.js), and handles what all types share: recording the solve,
// rating, "already solved", saved games on the server, best times and
// comments.

import { ref, computed, watch, onMounted, onBeforeUnmount, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { usePuzzleName } from './puzzleName'
import { useOruga } from '@oruga-ui/oruga-next'
import { useMainStore } from '@/store/store'
import { apiErrorMessage } from '@/i18n'
import PuzzleService from '@/services/PuzzleService'
import UserService from '@/services/UserService'
import CommentSystem from '@/components/CommentSystem.vue'
import DifficultyIndicator from '@/components/DifficultyIndicator.vue'
import StarRating from '@/components/StarRating.vue'
import SolutionPicture from '@/components/admin/SolutionPicture.vue'
import PuzzleTimes from './PuzzleTimes.vue'
import PuzzleRules from './PuzzleRules.vue'
import { getPuzzleType, editPath, boardFor, isMosaic, isPrintable, hasSolutionPicture } from './index'
import { readListQuery, listContext, toApiParams } from './listQuery'
import { settingsOf } from '@/settings/account'
import { rememberPuzzle, forgetPuzzle } from './recentPuzzle'
import { trackProgress, flushAll, localBest, recordLocalBest, formatTime } from './engine/progress'
import { queueSolve, isOfflineError, onSolveSynced } from './engine/pendingSolves'

const { t } = useI18n()
const puzzleName = usePuzzleName()
const route = useRoute()
const router = useRouter()
const store = useMainStore()
const oruga = useOruga()

const puzzle = ref(null)
const loadError = ref('')
const rating = ref(null)
const alreadySolved = ref(false)
const solvedNow = ref(false)
// Personal best time in seconds (server for logged-in players, else local).
const bestSeconds = ref(null)
const newBest = ref(false)
// The last answer was given after "Tipp" or "Prüfen": no time was recorded.
const helped = ref(false)
// Bumped after a solve, so the best-time board reloads.
const timesRefresh = ref(0)
// Set when a solve sent offline for this puzzle got its answer from the
// server: { solved }. The board then finishes (or says it was wrong).
const offlineResult = ref(null)
// The next puzzle of this type the player has not solved, shown once this
// one is solved: an ID, null (none left) or undefined (not known yet).
const nextId = ref(undefined)
// Filters and sort of the overview the player came from (in the URL), so
// "next puzzle" continues in that list; empty: ID order.
const listOpts = () => ({ hideSolved: Boolean(store.isUserLoggedIn && settingsOf(store.user).preferences.hideSolved) })
const listQuery = computed(() => listContext(route.query, listOpts()))

const puzzleType = computed(() => getPuzzleType(puzzle.value.type))
// Mosaic: no print view yet (it prints one grid).
const mosaic = computed(() => isMosaic(puzzle.value))
const printable = computed(() => !mosaic.value && isPrintable(puzzle.value.type))
const printPath = computed(() => `/puzzle/${puzzle.value.id}/drucken`)

// Ctrl+P (Cmd+P) opens the print view, which prints a clean A4 page, and
// starts printing there. The browser's own menu still prints this page.
const onPrintKey = (event) => {
  if (!puzzle.value || !printable.value || !(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== 'p') return
  event.preventDefault()
  router.push({ path: printPath.value, query: { auto: '1' } })
}
onMounted(() => window.addEventListener('keydown', onPrintKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onPrintKey))
// Admins and the author may see the stored data (e.g. a logic puzzle's rules).
const canSeeSource = computed(() => !!store.user &&
  (store.user.role === 'Admin' || (puzzle.value.UserId != null && puzzle.value.UserId === store.user.id)))
// 'published', 'pending' (waits for an Admin) or 'rejected'. Only published
// puzzles can be rated and commented on.
const status = computed(() => puzzle.value?.status || 'published')
const isPublished = computed(() => status.value === 'published')
// Published puzzles are locked for their author; only Admins edit them.
const canEditHere = computed(() => canSeeSource.value && (!isPublished.value || store.user.role === 'Admin'))

const notify = (message, variant = 'success') =>
  oruga.notification.open({ message, duration: 3000, variant, position: 'top-right' })

// Review by an Admin without going back to the queue (AdminReview.vue):
// approve, or send back with a note, then on to the next waiting puzzle.
const canReview = computed(() => status.value === 'pending' && store.user?.role === 'Admin')
const reviewBusy = ref(false)
const rejectOpen = ref(false)
const reviewNote = ref('')
// The finished picture without numbers (linelog, blocklog), closed at first.
const pictureOpen = ref(false)
// After a decision: the next puzzle in the queue, or null (none left).
const nextReviewId = ref(undefined)

// The puzzle after this one in the queue, else the first; read before the
// decision, because this puzzle then leaves the queue.
const findNextReview = async (id) => {
  try {
    const ids = (await PuzzleService.reviewQueue()).data.map(p => p.id)
    return ids[ids.indexOf(id) + 1] ?? ids.find(other => other !== id) ?? null
  } catch (error) {
    console.error('Error loading the review queue:', error)
    return null
  }
}

const decide = async (decision) => {
  const reviewed = puzzle.value
  reviewBusy.value = true
  try {
    const next = await findNextReview(reviewed.id)
    const note = decision === 'reject' ? reviewNote.value.trim() : ''
    const { data } = await PuzzleService.review(reviewed.id, decision, note)
    // Changed in place, so the board keeps its state.
    reviewed.status = data.status
    reviewed.reviewNote = data.reviewNote
    if (puzzle.value === reviewed) nextReviewId.value = next
    notify(t(decision === 'approve' ? 'review.approved' : 'review.rejected', { name: puzzleName(reviewed) }))
  } catch (error) {
    notify(apiErrorMessage(error), 'danger')
  } finally {
    reviewBusy.value = false
  }
}

const loadUserState = async () => {
  if (!puzzle.value || !store.isUserLoggedIn || !store.user) {
    rating.value = null
    alreadySolved.value = false
    return
  }
  const id = puzzle.value.id
  try {
    const [ratingRes, solvedRes] = await Promise.all([
      PuzzleService.myRating(id),
      UserService.solved(store.user.id, puzzle.value.type)
    ])
    rating.value = ratingRes.data.rating
    alreadySolved.value = solvedRes.data.includes(id)
  } catch (error) {
    console.error('Error loading rating or solved state:', error)
  }
}

// Logged-in players: the saved game and best time from the server. A failure
// only means playing on with the local copy.
const loadProgress = async (id) => {
  if (!store.isUserLoggedIn) return { progress: null, bestSeconds: localBest(id) }
  try {
    return (await PuzzleService.progress(id)).data
  } catch (error) {
    console.error('Error loading saved game:', error)
    return { progress: null, bestSeconds: null }
  }
}

const load = async (id) => {
  flushAll()
  puzzle.value = null
  loadError.value = ''
  solvedNow.value = false
  newBest.value = false
  offlineResult.value = null
  nextId.value = undefined
  rejectOpen.value = false
  pictureOpen.value = false
  reviewNote.value = ''
  nextReviewId.value = undefined
  let loaded
  let progress
  try {
    [loaded, progress] = await Promise.all([PuzzleService.show(id), loadProgress(id)])
  } catch (error) {
    loadError.value = apiErrorMessage(error)
    return
  }
  // Before the board is shown, so it starts from the newer saved game.
  trackProgress(loaded.data.type, loaded.data.id, progress.progress)
  bestSeconds.value = progress.bestSeconds
  puzzle.value = loaded.data
  rememberPuzzle(puzzle.value)
  await loadUserState()
}

// Passed to the board: submit(answer, { seconds, verified, assisted }). Logged-in
// players record the solve and time (the server checks the answer first;
// solving again may set a new best time); guests only ask whether the answer
// is correct and keep their best time locally. `verified`: the board already
// knows the answer is right (nonogram: the clues prove it). `assisted`: the
// player used "Tipp" or "Prüfen", so no time is sent or kept (the solve
// itself counts; best-time boards stay fair).
//
// Returns true (solved), false (wrong) or 'offline': no connection, the
// answer is kept and checked when the connection is back (see
// engine/pendingSolves.js; the board hears the outcome via offlineResult).
// A verified solve counts as solved right away, offline too.
let inFlight = false
const submit = async (answer, { seconds: played, verified = false, assisted = false } = {}) => {
  if (inFlight) return false
  inFlight = true
  helped.value = assisted
  const seconds = assisted ? null : played
  const id = puzzle.value.id
  try {
    return await send(id, answer, seconds)
  } catch (error) {
    if (!isOfflineError(error)) throw error
    return keepForLater(id, answer, seconds, verified)
  } finally {
    inFlight = false
  }
}

function keepForLater (id, answer, seconds, verified) {
  const userId = store.isUserLoggedIn ? store.user?.id ?? null : null
  if (verified && userId === null) {
    // A guest's verified solve needs no server at all.
    forgetPuzzle(id)
    const best = recordLocalBest(id, seconds)
    bestSeconds.value = best.bestSeconds
    newBest.value = best.newBest
    return true
  }
  queueSolve({ id, name: puzzle.value.name, answer, seconds, userId })
  // An unverified answer: the board itself says it is checked later.
  if (verified) notify(t('puzzle.offlineSaved'), 'info')
  return verified ? true : 'offline'
}

async function send (id, answer, seconds) {
  try {
    if (store.isUserLoggedIn) {
      let result
      try {
        result = (await PuzzleService.solve(id, answer, seconds)).data
      } catch (error) {
        if (error.response?.data?.code === 'SOLUTION_INCORRECT') return false
        throw error
      }
      if (!alreadySolved.value) notify(t('puzzle.markedSolved'))
      alreadySolved.value = true
      bestSeconds.value = result.bestSeconds ?? null
      newBest.value = result.newBest === true
      timesRefresh.value++
      forgetPuzzle(id)
      return true
    }
    const solved = (await PuzzleService.check(id, answer)).data.solved === true
    if (solved) {
      forgetPuzzle(id)
      const best = recordLocalBest(id, seconds)
      bestSeconds.value = best.bestSeconds
      newBest.value = best.newBest
    }
    return solved
  } catch (error) {
    if (isOfflineError(error)) throw error
    console.error('Error checking solution:', error)
    notify(apiErrorMessage(error), 'danger')
    return false
  }
}

// A solve of this puzzle, kept while offline, reached the server.
const stopSyncListener = onSolveSynced(({ entry, solved, result }) => {
  if (!puzzle.value || entry.id !== puzzle.value.id) return
  if (solved) {
    if (entry.userId !== null) alreadySolved.value = true
    bestSeconds.value = result?.bestSeconds ?? bestSeconds.value
    newBest.value = result?.newBest === true
    timesRefresh.value++
  }
  offlineResult.value = { solved }
})

const saveRating = async (value) => {
  const previous = rating.value
  rating.value = value
  try {
    await PuzzleService.rate(puzzle.value.id, value)
    notify(t('puzzle.ratingSaved'))
  } catch (error) {
    rating.value = previous
    notify(apiErrorMessage(error), 'danger')
  }
}

watch(() => route.params.id, id => { if (id) load(id) })
watch(() => store.isUserLoggedIn, loadUserState)

// Asked only after solving (the server then already counts this one as
// solved). Offline, the button just stays away.
const loadNext = async () => {
  if (!puzzle.value || nextId.value !== undefined) return
  const id = puzzle.value.id
  try {
    const { data } = await PuzzleService.next(id, toApiParams(readListQuery(route.query, listOpts()), store.isUserLoggedIn))
    if (puzzle.value && puzzle.value.id === id) nextId.value = data.id
  } catch (error) {
    console.error('Error loading the next puzzle:', error)
  }
}
watch([solvedNow, alreadySolved], ([now, before]) => { if (now || before) loadNext() })

onMounted(() => {
  load(route.params.id)
  window.ondragstart = () => false
})

onBeforeUnmount(() => {
  window.ondragstart = null
  stopSyncListener()
})
// After the board's own last save (children unmount first).
onUnmounted(() => flushAll())
</script>

<style lang="scss" scoped>
.puzzle-container {
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px;
}

.owner-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px 16px;
  margin-bottom: 16px;
  padding: 10px 14px;
  border-radius: 8px;
  background: var(--lv-accent-soft, #f5f3ff);
  border: 1px solid #ddd6fe;

  &.is-pending { background: var(--lv-warning-soft, #fffbeb); border-color: #fde68a; }
  &.is-rejected { background: var(--lv-danger-soft, #fef2f2); border-color: var(--lv-danger-border, #fecaca); }

  .owner-status {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    color: var(--lv-text, #374151);
  }

  .owner-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .edit-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .review-picture { flex: 1 1 100%; margin: 0; }

  .reject-form {
    display: flex;
    flex: 1 1 100%;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 8px;

    .textarea {
      flex: 1 1 280px;
      min-width: 0;
    }
  }
}

.status-tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  background: var(--lv-accent-soft, #ede9fe);
  color: #5b21b6;

  &.is-pending { background: var(--lv-warning-soft, #fef3c7); color: var(--lv-warning-text, #92400e); }
  &.is-rejected { background: var(--lv-danger-soft, #fee2e2); color: var(--lv-danger-text, #991b1b); }
  &.is-published { background: var(--lv-success-soft, #dcfce7); color: var(--lv-success-text, #166534); }
}

.puzzle-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;

  .puzzle-title {
    font-size: 24px;
    margin: 0;
  }

  .mosaic-tag {
    display: inline-block;
    margin-left: 8px;
    padding: 2px 8px;
    font-size: 0.8rem;
    font-weight: 600;
    vertical-align: middle;
    border-radius: 999px;
    background: var(--lv-accent-soft, #ede9fe);
    color: #5b21b6;
  }
}

.puzzle-header-side {
  display: flex;
  align-items: center;
  gap: 12px;
}

.puzzle-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 10px;
}

.print-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.puzzle-body {
  background: var(--lv-surface, #ffffff);
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  padding: 20px;
}

.rating-section {
  margin: 20px 0;
  padding-top: 20px;
  border-top: 1px solid var(--lv-border, #eeeeee);

  h3 {
    font-size: 20px;
    margin-bottom: 15px;
  }

  .login-message {
    color: var(--lv-muted, #666666);
  }
}

.status-section {
  margin: 20px 0;

  .success-message {
    display: flex;
    align-items: center;
    gap: 10px;
    color: var(--lv-success-text, #2e7d32);
  }

  .already-solved {
    color: var(--lv-muted, #666666);
    font-style: italic;
  }

  .next-puzzle {
    margin-top: 14px;

    .button {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .all-solved {
      color: var(--lv-success-text, #2e7d32);
    }
  }

  .helped {
    margin: 6px 0 0;
    color: var(--lv-muted, #666666);
    font-size: 14px;
  }

  .best-time {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 6px;
    color: var(--lv-text, #374151);
    font-variant-numeric: tabular-nums;
  }

  .new-best {
    color: #b45309;
  }
}

@media (max-width: 768px) {
  .puzzle-container {
    padding: 8px 0;
  }

  .puzzle-body {
    padding: 14px 10px;
    border-radius: 6px;
    box-shadow: 0 1px 6px rgba(0, 0, 0, 0.08);
  }

  .puzzle-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }
}
</style>
