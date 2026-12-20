import Api from '@/services/Api';

// One service for every puzzle type (see shared/puzzles for the types).
export default {
  // Start page: { counts, daily, popular, topPlayers } (summaries only)
  home () {
    return Api().get('home');
  },
  // type: 'nonogram' | 'linelog' | 'logical'; omit for all types
  index (type) {
    return Api().get('puzzles', { params: type ? { type } : {} });
  },
  // One page of an overview: { type, page, perPage, sort, order, q, author,
  // minSize, maxSize, minColors, maxColors, minDifficulty, maxDifficulty,
  // minRating, status: 'solved' | 'unsolved' } (all but page optional)
  // -> { items, total, page, perPage }
  list (params) {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== ''));
    return Api().get('puzzles', { params: clean });
  },
  // { id } of the next puzzle of the same type the player has not solved
  // (for guests simply the next one), or { id: null }. `params`: the
  // overview's filters and sort (same as list), so "next" follows that list.
  next (puzzleId, params = {}) {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== ''));
    return Api().get(`puzzles/${puzzleId}/next`, { params: clean });
  },
  // Open-ended difficulty score board (nonogram, linelog):
  // { top: [{ id, name, names, author, score }], mine: { ..., status } | null }
  records (type) {
    return Api().get(`puzzles/records/${type}`);
  },
  // Tutorial path of a type ("Lernen"): { type, lessons: [{ key, id, name, difficulty }] }
  tutorialPath (type) {
    return Api().get(`tutorials/${type}`);
  },
  // Checks a lesson's answer; logged in, it also finishes the lesson on the
  // account: { solved, recorded, newTiers: [{ key, tier }] }
  tutorialSolve (key, answer) {
    return Api().post(`tutorials/${key}/solve`, { answer });
  },
  // Finished lessons of the logged-in player: { done: { [key]: ISO date } }
  myTutorials () {
    return Api().get('users/me/tutorials');
  },
  // Uploads lessons finished as a guest: { done, newTiers }
  importTutorials (keys) {
    return Api().post('users/me/tutorials', { keys });
  },
  show (puzzleId) {
    return Api().get(`puzzles/${puzzleId}`);
  },
  // New ID of a puzzle from the old per-type tables (old links)
  legacy (type, legacyId) {
    return Api().get(`puzzles/legacy/${type}/${legacyId}`);
  },
  // Owner or Admin: the puzzle with its solution, for the editor.
  source (puzzleId) {
    return Api().get(`puzzles/${puzzleId}/source`);
  },
  // puzzle: { type, name, difficulty, ...the type's data fields }
  post (puzzle) {
    return Api().post('puzzles', puzzle);
  },
  put (puzzle) {
    return Api().put(`puzzles/${puzzle.id}`, puzzle);
  },
  // The logged-in creator's own puzzles in every status ("Meine Rätsel"):
  // [{ id, type, name, ..., status: 'pending'|'published'|'rejected', reviewNote, updatedAt,
  //    stats: { solves, solvesThisWeek, trend, averageSeconds, rating, comments, unanswered } }]
  mine () {
    return Api().get('my/puzzles');
  },
  // Newest comments of others on the own puzzles: { items, total, unanswered }
  feedback () {
    return Api().get('my/feedback');
  },
  // Statistics of one own puzzle (author or Admin), see CreatorController.puzzleStats.
  puzzleStats (puzzleId) {
    return Api().get(`my/puzzles/${puzzleId}/stats`);
  },
  // Editor drafts of the logged-in creator (see puzzles/engine/useDraft.js).
  // List: [{ id, type, name, updatedAt }]; one: { ..., state }.
  drafts () {
    return Api().get('drafts');
  },
  draft (draftId) {
    return Api().get(`drafts/${draftId}`);
  },
  // draft: { type, name, state }
  createDraft (draft) {
    return Api().post('drafts', draft);
  },
  updateDraft (draftId, draft) {
    return Api().put(`drafts/${draftId}`, draft);
  },
  deleteDraft (draftId) {
    return Api().delete(`drafts/${draftId}`);
  },
  // Admin: puzzles waiting for review, oldest first, with { creator }.
  reviewQueue () {
    return Api().get('admin/review');
  },
  // Admin: decision 'approve' | 'reject' (note required for reject).
  review (puzzleId, decision, note) {
    return Api().post(`admin/puzzles/${puzzleId}/review`, { decision, note });
  },
  // Is this answer correct? Records nothing; works for guests.
  check (puzzleId, answer) {
    return Api().post(`puzzles/${puzzleId}/check`, { answer });
  },
  // "Tipp" (kind 'hint') or "Prüfen" (kind 'check') for linelogs and
  // logicals, worked out on the server (shared/puzzles/linelogPlay.js,
  // logicalPlay.js). state: what the board sends; works for guests.
  assist (puzzleId, kind, state) {
    return Api().post(`puzzles/${puzzleId}/assist`, { kind, state });
  },
  // Best-time board: period 'all' | 'today' ->
  // { period, daily, entries: [{ rank, id, username, avatar, seconds }], total, me }
  times (puzzleId, period = 'all') {
    return Api().get(`puzzles/${puzzleId}/times`, { params: { period } });
  },
  // Records a solve (and the time in seconds, optional) for the logged-in
  // user; 400 SOLUTION_INCORRECT if wrong.
  // -> { solved, firstSolve, bestSeconds, newBest }
  solve (puzzleId, answer, seconds) {
    return Api().post(`puzzles/${puzzleId}/solve`, { answer, seconds });
  },
  // The logged-in user's saved game and best time:
  // { progress: { state, updatedAt } | null, bestSeconds }
  // (saving goes through puzzles/engine/progress.js)
  progress (puzzleId) {
    return Api().get(`puzzles/${puzzleId}/progress`);
  },
  // Forgets the logged-in user's saved game ("Neu beginnen" on the overview)
  deleteProgress (puzzleId) {
    return Api().delete(`puzzles/${puzzleId}/progress`);
  },
  // The logged-in user's rating: { rating: 1..5 | null }
  myRating (puzzleId) {
    return Api().get(`puzzles/${puzzleId}/rating`);
  },
  rate (puzzleId, rating) {
    return Api().put(`puzzles/${puzzleId}/rating`, { rating });
  }
};
