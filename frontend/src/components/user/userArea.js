// State shared by UserLayout and its tabs: the shown user, whether the
// logged-in user owns the profile, and whether it is shown as visitors see it.
import { inject } from 'vue'

export const USER_AREA = Symbol('userArea')

/**
 * @returns {{
 *   user: import('vue').Ref<any>,
 *   loading: import('vue').Ref<boolean>,
 *   error: import('vue').Ref<string>,
 *   isOwner: import('vue').ComputedRef<boolean>,
 *   visitorView: import('vue').ComputedRef<boolean>,
 *   updateUser: (changes: object) => void,
 *   reload: () => Promise<void>,
 *   dashboard: import('vue').Ref<any>,
 *   dashboardLoading: import('vue').Ref<boolean>,
 *   dashboardError: import('vue').Ref<string>,
 *   reloadDashboard: () => Promise<void>,
 *   achievements: import('vue').Ref<any>,
 *   achievementsError: import('vue').Ref<string>,
 *   reloadAchievements: () => Promise<void>,
 *   setPinned: (pinned: string[]) => void
 * }}
 */
export function useUserArea () {
  const area = inject(USER_AREA)
  if (!area) throw new Error('useUserArea() outside of UserLayout')
  return area
}

/** True when the logged-in user is the one with this id. */
export const isOwnId = (store, id) => !!store.isUserLoggedIn && !!store.user && String(store.user.id) === String(id)

// URL slugs of the settings sections, in menu order.
export const SETTINGS_SECTIONS = ['profil', 'konto', 'privatsphaere', 'raetsel', 'benachrichtigungen', 'daten']
