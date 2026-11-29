import Api from '@/services/Api';

export default {
  // Public profile (backend ProfileController.show): user fields, stats,
  // level, followers, puzzles, recentSolves, comments, vitrine, ranks,
  // visible. { view: 'public' } gives the owner what visitors see.
  show (userId, params) {
    return Api().get(`users/${userId}`, params ? { params } : undefined);
  },
  // "Du vs. X" (logged in): solved, bestTime, longestStreak, gold, shared
  compare (userId) {
    return Api().get(`users/${userId}/compare`);
  },
  // -> { following, followers }
  follow (userId) {
    return Api().post(`users/${userId}/follow`);
  },
  unfollow (userId) {
    return Api().delete(`users/${userId}/follow`);
  },
  // Own followers: [{ id, username, avatar, since }]
  followers (userId) {
    return Api().get(`users/${userId}/followers`);
  },
  // Whom the logged-in user follows: [{ id, username, avatar, since }]
  following () {
    return Api().get('users/me/following');
  },
  // { reason: 'username'|'bio'|'other', text? }
  report (userId, body) {
    return Api().post(`users/${userId}/report`, body);
  },
  // Admin: reported profiles ('open' | 'handled'), and marking one handled
  reports (status) {
    return Api().get('admin/reports', { params: { status } });
  },
  handleReport (reportId) {
    return Api().post(`admin/reports/${reportId}/handled`);
  },
  // The logged-in user with every setting, fresh from the server
  me () {
    return Api().get('users/me');
  },
  // Profile fields and settings; answers { user } (the whole own user)
  update (userId, updatedProfile) {
    return Api().patch(`users/${userId}`, updatedProfile);
  },
  // Own account: everything stored about the user, as JSON
  exportData (userId) {
    return Api().get(`users/${userId}/export`);
  },
  // Own account: deletes it for good; needs the current password
  deleteAccount (userId, password) {
    return Api().delete(`users/${userId}`, { data: { password } });
  },
  // IDs of the puzzles the user solved, optionally of one type
  solved (userId, type) {
    return Api().get(`users/${userId}/solved`, { params: type ? { type } : {} });
  },
  // The logged-in user's overview: saved games, KPIs, streak, activity,
  // catalogue progress, recommendations (backend UserAreaController)
  dashboard () {
    return Api().get('users/me/dashboard');
  },
  // Statistics tab: { range: '30d'|'90d'|'1y'|'all', type? }
  stats (userId, params) {
    return Api().get(`users/${userId}/stats`, { params });
  },
  // Solved puzzles, 10 per page: { q?, sort: 'date'|'time'|'name', type?, page }
  solves (userId, params) {
    return Api().get(`users/${userId}/solves`, { params });
  },
  // Erfolge tab: { level, badges, rarity, earned, total, pinned, titleKey }
  achievements (userId) {
    return Api().get(`users/${userId}/achievements`);
  },
  // Settings › Konto & Sicherheit
  changePassword (currentPassword, newPassword) {
    return Api().post('users/me/password', { currentPassword, newPassword });
  },
  changeEmail (email, password) {
    return Api().post('users/me/email', { email, password });
  },
  cancelEmailChange () {
    return Api().delete('users/me/email');
  },
  // Signed-in devices: [{ id, browser, os, device, lastSeenAt, current }]
  sessions () {
    return Api().get('users/me/sessions');
  },
  revokeSession (sessionId) {
    return Api().delete(`users/me/sessions/${sessionId}`);
  },
  dataSummary () {
    return Api().get('users/me/data');
  },
  revokeAllSessions () {
    return Api().delete('users/me/sessions');
  },
  // Top 10 per type plus the viewer's own place:
  // { period, nonogram: [...], linelog: [...], logical: [...], me }
  // period: 'all' | 'month' | 'week'
  getRankings (period = 'all') {
    return Api().get('rankings', { params: { period } });
  }
};
