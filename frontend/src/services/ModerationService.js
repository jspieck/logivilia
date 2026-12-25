import Api from '@/services/Api';

// Admin moderation toolkit (backend controllers/ModerationController.js).
export default {
  // Review assistant: { solver, authorDifficulty, duplicates, text }
  assistant (puzzleId) {
    return Api().get(`admin/review/${puzzleId}/assistant`);
  },
  commentReports (status) {
    return Api().get('admin/comment-reports', { params: { status } });
  },
  // resolution: 'keep' | 'delete'
  handleCommentReport (reportId, resolution) {
    return Api().post(`admin/comment-reports/${reportId}/handled`, { resolution });
  },
  heldComments () {
    return Api().get('admin/comments/held');
  },
  releaseComment (commentId) {
    return Api().post(`admin/comments/${commentId}/release`);
  },
  deleteComment (commentId) {
    return Api().delete(`admin/comments/${commentId}`);
  },
  // Without q: users with a measure in force
  users (q) {
    return Api().get('admin/users', { params: q ? { q } : {} });
  },
  user (userId) {
    return Api().get(`admin/users/${userId}`);
  },
  // { kind: 'mute'|'blockPublish'|'lock', reason, days? }
  sanction (userId, body) {
    return Api().post(`admin/users/${userId}/sanctions`, body);
  },
  lift (userId, kind) {
    return Api().delete(`admin/users/${userId}/sanctions/${kind}`);
  },
  filterWords () {
    return Api().get('admin/filter-words');
  },
  addFilterWord (word) {
    return Api().post('admin/filter-words', { word });
  },
  removeFilterWord (wordId) {
    return Api().delete(`admin/filter-words/${wordId}`);
  },
  // { before?, action?, limit? } -> { actions, more }
  audit (params) {
    return Api().get('admin/audit', { params });
  },
  // Opens the story test version -> { chapters: [{ label, url }] }
  storyPreview () {
    return Api().post('admin/story-preview');
  }
};
