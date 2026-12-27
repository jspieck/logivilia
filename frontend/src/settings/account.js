// The logged-in user's settings on the client: applying the stored theme and
// language, and saving changes (PATCH /users/:id). The store calls
// applyUserSettings() whenever it gets a user (login, GET /users/me).

import OPTIONS from '@shared/userSettings.json'
import i18n, { setLocale } from '@/i18n'
import UserService from '@/services/UserService'
import { setTheme } from './theme'

export const SETTING_OPTIONS = OPTIONS
export const DEFAULTS = OPTIONS.defaults

/** Settings of a (possibly old, stored) user object with defaults filled in. */
export function settingsOf (user) {
  const u = user || {}
  return {
    avatar: OPTIONS.avatars.includes(u.avatar) ? u.avatar : DEFAULTS.avatar,
    headerColor: OPTIONS.headerColors[u.headerColor] ? u.headerColor : DEFAULTS.headerColor,
    privacy: { ...DEFAULTS.privacy, ...(u.privacy || {}) },
    preferences: { ...DEFAULTS.preferences, ...(u.preferences || {}) },
    notifications: { ...DEFAULTS.notifications, ...(u.notifications || {}) }
  }
}

/** Theme and language stored in the account take effect in this browser. */
export function applyUserSettings (user) {
  if (!user || !user.preferences) return
  const { theme, locale } = user.preferences
  if (theme) setTheme(theme)
  if (locale && locale !== i18n.global.locale.value) setLocale(locale)
}

/**
 * Saves `changes` for the logged-in user and updates the store: only the
 * saved fields, because the answer holds the whole user and may be older than
 * another save that finished meanwhile.
 * @param {ReturnType<typeof import('@/store/store').useMainStore>} store
 * @param {object} changes
 */
export async function saveSettings (store, changes) {
  const { data } = await UserService.update(store.user.id, changes)
  const saved = Object.fromEntries(Object.keys(changes).map(field => [field, data.user[field]]))
  store.setUser({ ...store.user, ...saved })
  return data.user
}

/** Shows the logged-in player's timer while solving? (Settings › Rätsel) */
export function showTimer (store) {
  return !store.isUserLoggedIn || settingsOf(store.user).preferences.timer !== false
}
