<template>
  <div id="comment-area" class="comment-area">
    <div class="comments-container">
      <h3>{{ $t('comments.title') }}</h3>
      <p v-if="isUserLoggedIn && muted" class="comment-notice is-warning" role="status">
        {{ $t('comments.muted', muted) }}
      </p>
      <div v-else-if="isUserLoggedIn">
        <textarea
          id="mainComment"
          class="comment-input"
          :placeholder="$t('comments.placeholder')"
          v-model="userComment"
        ></textarea>
        <div class="divsend">
          <button class="button is-primary" @click="sendComment">
            <span>{{ $t('comments.send') }}</span>
            <ion-icon name="paper-plane-sharp"></ion-icon>
          </button>
          <div v-if="commentSend" class="dankeBox replyInactive">{{ $t('comments.thanks') }}</div>
        </div>
        <p v-if="sendError" class="comment-notice is-error" role="alert">{{ sendError }}</p>
        <p v-if="heldNotice" class="comment-notice" role="status">{{ $t('comments.held') }}</p>
      </div>
      <p v-if="!isUserLoggedIn" class="login-message">
        {{ $t('comments.loginRequired') }}
      </p>
      <Comments :comments="comments" :commentLevel="1" :userVotes="userVotes" :replyId="-1"/>
    </div>
  </div>
</template>

<script>
import { ref, computed, watch, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useMainStore } from '@/store/store'
import Comments from '@/components/Comments.vue'
import CommentService from '@/services/CommentService'
import CommentUpvoteService from '@/services/CommentUpvoteService'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '@/i18n'

export default {
  name: 'CommentSystem',
  components: {
    Comments
  },
  props: {
    puzzleId: {
      type: [Number, String],
      required: true
    }
  },
  setup(props) {
    const store = useMainStore()
    const { isUserLoggedIn } = storeToRefs(store)
    
    const comments = ref([])
    const userVotes = ref([])
    const userComment = ref('')
    const commentSend = ref(false)
    const sendError = ref('')
    const heldNotice = ref(false)
    const { locale } = useI18n()

    // Muted by an Admin: until when and why (backend utils/moderation.js).
    const muted = computed(() => {
      const m = store.user && store.user.moderation
      if (!m || !m.mutedUntil || new Date(m.mutedUntil) <= new Date()) return null
      return {
        until: new Date(m.mutedUntil).toLocaleString(locale.value, { dateStyle: 'medium', timeStyle: 'short' }),
        reason: m.muteReason || '–'
      }
    })

    const computedPuzzleId = computed(() => props.puzzleId)

    const loadUserUpvotes = async () => {
      userVotes.value = (await CommentUpvoteService.get()).data.map(m => m.CommentId)
    }

    const updateComments = async () => {
      comments.value = (await CommentService.show(props.puzzleId)).data
    }

    // True if sent. A comment with a filter word is held for an Admin.
    const sendCommentToDb = async (comment, replyId) => {
      const encodedComment = encodeURIComponent(comment)
      sendError.value = ''
      heldNotice.value = false
      try {
        const res = await CommentService.post(props.puzzleId, {
          text: encodedComment,
          replyId: replyId
        })
        heldNotice.value = Boolean(res.data && res.data.held)
      } catch (err) {
        sendError.value = apiErrorMessage(err)
        return false
      }
      await updateComments()
      return true
    }

    const sendComment = async () => {
      if (await sendCommentToDb(userComment.value, -1)) {
        commentSend.value = !heldNotice.value
        userComment.value = ''
      }
    }

    watch(computedPuzzleId, async () => {
      await updateComments()
      if (isUserLoggedIn.value) {
        await loadUserUpvotes()
      }
    })

    watch(isUserLoggedIn, async (newValue) => {
      if (newValue) {
        await loadUserUpvotes()
      }
    })

    onMounted(async () => {
      await updateComments()
      if (isUserLoggedIn.value) {
        await loadUserUpvotes()
      }
    })

    return {
      comments,
      userVotes,
      userComment,
      commentSend,
      sendError,
      heldNotice,
      muted,
      isUserLoggedIn,
      sendComment
    }
  }
}
</script>

<style scoped>
.comment-area {
  margin-top: 30px;
  border-top: 1px solid var(--lv-border, #eeeeee);
  padding-top: 20px;

  h3 {
    font-size: 18px;
    color: var(--lv-heading, #262664);
    margin-bottom: 15px;
  }

  .login-message {
    color: var(--lv-muted, #666666);
    font-style: italic;
  }
}

.comment-notice {
  margin: 8px 0 0;
  font-size: 14px;
  color: var(--lv-muted, #666666);
}
.comment-notice.is-warning { color: var(--lv-warning-text, #92400e); margin-bottom: 8px; }
.comment-notice.is-error { color: var(--lv-danger-text, #b91c1c); }

.divsend {
  position: relative;
  margin-top: 10px;
  padding-bottom: 10px;
}

.dankeBox {
  position: absolute;
  left: 50px;
  color: white;
  top: 7px;
  padding: 3px;
  border-radius: 4px;
  background-color: #1568a0;
}

.dankeBox:after {
  content: "";
  height: 0;
  width: 0;
  position: absolute;
  display: block;
  border-width: 6px 10px 6px 0;
  border-style: solid;
  border-color: transparent #1568a0;
  top: 7px;
  left: -10px;
}
</style>