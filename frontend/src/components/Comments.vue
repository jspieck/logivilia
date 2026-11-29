<template>
  <ul class="comments-list" :class="{ 'is-replies': commentLevel > 1 }">
    <li v-for="comment in getComments()" :key="comment.id" class="comment">
      <img class="comment-avatar" :src="getUserAvatar(comment.User.avatar)" alt="" />
      <div class="comment-main">
        <div class="comment-box">
          <div class="comment-head">
            <router-link :to="`/user/${comment.UserId}`" class="comment-name">{{ comment.User.username }}</router-link>
            <span v-if="comment.User.role == 'Admin'" class="comment-role">Admin</span>
            <span class="comment-date">{{ commentDate(comment.date) }}</span>
            <span class="comment-actions">
              <button
                v-if="loggedIn" type="button" class="comment-action"
                :class="{ upvoted: userVotes.includes(comment.id) }"
                :aria-pressed="String(userVotes.includes(comment.id))"
                @click="commentUpvote(comment.id)"
              >
                <ion-icon class="comment-heart" name="heart" aria-hidden="true"></ion-icon>{{ comment.upvotes }}
              </button>
              <span v-else class="comment-action is-static">
                <ion-icon class="comment-heart" name="heart" aria-hidden="true"></ion-icon>{{ comment.upvotes }}
              </span>
              <button v-if="commentLevel < 4 && loggedIn" type="button" class="comment-action" @click="showReply(comment.id)">
                <ion-icon name="chatbubble-outline" aria-hidden="true"></ion-icon><span class="reply-label">{{ $t('comments.answer') }}</span>
              </button>
            </span>
          </div>
          <div class="comment-content">{{ decodeURIComponent(comment.text) }}</div>
        </div>
        <div v-if="commentLevel < 4 && activeReply == comment.id" :id="`reply${comment.id}`" class="replyInput">
          <textarea
            :id="`comment-input-area${comment.id}`"
            class="comment-input"
            v-model="userComments[comment.id]"
            :placeholder="$t('comments.replyPlaceholder')"
          ></textarea>
          <div class="divsend">
            <button class="button is-primary is-small" @click="sendComment(comment.id)"><span>{{ $t('comments.reply') }}</span><ion-icon name="paper-plane-sharp"></ion-icon></button>
          </div>
        </div>
        <Comments :comments="comments" :commentLevel="commentLevel + 1" :userVotes="userVotes" :replyId="comment.id"/>
      </div>
    </li>
  </ul>
</template>

<script>
import { ref, computed } from 'vue';
import { useMainStore } from '@/store/store';
import { storeToRefs } from 'pinia';
import { useI18n } from 'vue-i18n';
import CommentUpvoteService from '@/services/CommentUpvoteService';
import { avatarUrl } from '@/settings/avatars';

export default {
  name: "Comments",
  props: {
    comments: {
      type: Array,
      required: true
    },
    replyId: {
      type: Number,
      required: true
    },
    commentLevel: {
      type: Number,
      required: true
    },
    userVotes: {
      type: Array,
      required: true
    }
  },
  setup(props, { emit }) {
    const { t } = useI18n();
    const store = useMainStore();
    const { isUserLoggedIn } = storeToRefs(store);
    const activeReply = ref(-1);
    const userComments = ref({});

    const loggedIn = computed(() => isUserLoggedIn.value);

    const initUserState = () => {
      for (const c of getComments()) {
        userComments.value[c.id] = "";
      }
    };

    const getUserAvatar = avatarUrl;

    const getComments = () => {
      return props.comments.filter(m => m.replyId == props.replyId);
    };

    const sendComment = (commentId) => {
      emit('send-comment', userComments.value[commentId], commentId);
    };

    const commentDate = (d) => {
      let diff = new Date(Date.now()) - new Date(d);
      // ms to s
      diff /= 1000;
      if(diff < 60)
        return t('comments.time.justNow');
      else if(diff < 60 * 2)
        return t('comments.time.minute');
      else if(diff < 60 * 60)
        return t('comments.time.minutes', { n: Math.floor(diff / 60) });
      else if(diff < 60 * 60 * 2)
        return t('comments.time.hour');
      else if(diff < 60 * 60 * 24)
        return t('comments.time.hours', { n: Math.floor(diff / (60 * 60)) });
      else if(diff < 60 * 60 * 24 * 2)
        return t('comments.time.day');
      else if(diff < 60 * 60 * 24 * 365)
        return t('comments.time.days', { n: Math.floor(diff / (60 * 60 * 24)) });
      else if(diff < 60*60*24*365*2)
        return t('comments.time.year');
      return t('comments.time.years', { n: Math.floor(diff / (60 * 60 * 24 * 365.5)) });
    };

    const showReply = (commentId) => {
      if (loggedIn.value) {
        activeReply.value = commentId === activeReply.value ? -1 : commentId;
      }
    };

    const commentUpvote = async (commentId) => {
      if (props.userVotes.includes(commentId)) {
        await CommentUpvoteService.delete(commentId);
        const comment = props.comments.find(c => c.id === commentId);
        if (comment) comment.upvotes -= 1;
        emit('update:userVotes', props.userVotes.filter(item => item !== commentId));
      } else {
        await CommentUpvoteService.post(commentId);
        const comment = props.comments.find(c => c.id === commentId);
        if (comment) comment.upvotes += 1;
        emit('update:userVotes', [...props.userVotes, commentId]);
      }
    };

    return {
      activeReply,
      userComments,
      loggedIn,
      initUserState,
      getUserAvatar,
      getComments,
      sendComment,
      commentDate,
      showReply,
      commentUpvote
    };
  }
};
</script>

<style>
/* Comment thread under a puzzle (CommentSystem.vue). Colours come from the
   theme tokens (styles/dark.scss), so light and dark mode both work.
   Replies are indented with a thin thread line. */
.comments-list {
  list-style: none;
  margin: 16px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.comments-list.is-replies {
  margin-top: 12px;
  padding-left: 16px;
  border-left: 2px solid var(--lv-border, #e6e3f2);
  gap: 12px;
}

.comment {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.comment-avatar {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--lv-surface-2, #f4f2fb);
}

.is-replies .comment-avatar { width: 36px; height: 36px; }

.comment-main { flex-grow: 1; min-width: 0; }

.comment-box {
  background: var(--lv-surface, #ffffff);
  border: 1px solid var(--lv-border, #e6e3f2);
  border-radius: 12px;
  padding: 10px 14px 12px;
}

.comment-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  font-size: 14px;
}

.comment-head .comment-name {
  font-weight: 700;
  color: var(--lv-heading, #262664);
  text-decoration: none;
}

.comment-head .comment-name:hover { color: var(--lv-accent-text, #7957d5); text-decoration: underline; }

.comment-role {
  font-size: 12px;
  font-weight: 700;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--lv-accent-soft, #efeafd);
  color: var(--lv-accent-text, #5b3fb8);
}

.comment-date { font-size: 13px; color: var(--lv-muted, #6b6f86); }

.comment-actions { margin-left: auto; display: inline-flex; gap: 4px; }

.comment-action {
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--lv-muted, #6b6f86);
  cursor: pointer;
}

.comment-action ion-icon { font-size: 15px; }
.comment-action:hover:not(.is-static) { background: var(--lv-surface-2, #f4f2fb); color: var(--lv-heading, #262664); }
.comment-action:focus-visible { outline: 2px solid #7957d5; outline-offset: 1px; }
.comment-action.is-static { cursor: default; }
.comment-action.upvoted { color: #d42020; }
.comment-action:hover:not(.is-static) .comment-heart { color: #d42020; }

.comment-content {
  margin-top: 6px;
  font-size: 15px;
  line-height: 1.5;
  color: var(--lv-text, #363636);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.replyInput { margin-top: 10px; }
.replyInactive { display: none; }

/* Also the main field in CommentSystem.vue. */
.comment-input {
  display: block;
  width: 100%;
  min-height: 80px;
  padding: 10px 12px;
  font: inherit;
  font-size: 15px;
  border-radius: 10px;
  border: 1px solid var(--lv-border-strong, #d6d1ea);
  background: var(--lv-surface, #ffffff);
  color: var(--lv-text, #363636);
  resize: vertical;
  box-sizing: border-box;
}
.comment-input:focus { outline: none; border-color: #7957d5; box-shadow: 0 0 0 3px rgba(121, 87, 213, 0.2); }

.divsend { position: relative; margin-top: 8px; }

@media (max-width: 480px) {
  .comment-avatar { display: none; }
  .comments-list.is-replies { padding-left: 10px; }
  .reply-label { display: none; }
}
</style>
