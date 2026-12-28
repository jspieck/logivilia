import { createRouter, createWebHistory } from 'vue-router'
import Home from '@/components/Home.vue'
import { useMainStore } from '@/store/store'
import { isOwnId, SETTINGS_SECTIONS } from '@/components/user/userArea'

// Old links used per-type IDs (/nonogramSolve/12). Puzzles now share one ID
// space, so look up the new ID and redirect; unknown IDs go to the overview.
const legacyRedirect = (type, overviewPath) => ({
  path: `/${type}Solve/:id`,
  component: { render: () => null },
  beforeEnter: async (to) => {
    try {
      const { default: PuzzleService } = await import('@/services/PuzzleService')
      const { data } = await PuzzleService.legacy(type, to.params.id)
      return { path: `/puzzle/${data.id}`, replace: true }
    } catch {
      return { path: overviewPath, replace: true }
    }
  }
})

// Home is part of the main bundle (first paint); every other page is its own
// chunk, loaded when the route is first visited.
const routes = [
  {
    path: '/',
    name: 'Home',
    component: Home,
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('@/components/Register.vue'),
  },
  {
    // User area: own tabs for the owner, the public profile for everyone else.
    path: '/user/:id',
    component: () => import('@/components/user/UserLayout.vue'),
    children: [
      {
        path: '',
        name: 'UserProfile',
        component: () => import('@/components/user/UserHome.vue'),
      },
      {
        path: 'statistik',
        name: 'UserStats',
        meta: { ownerOnly: true },
        component: () => import('@/components/user/StatsTab.vue'),
      },
      {
        path: 'erfolge',
        name: 'UserAchievements',
        meta: { ownerOnly: true },
        component: () => import('@/components/user/AchievementsTab.vue'),
      },
      {
        path: 'raetsel',
        name: 'UserPuzzles',
        meta: { ownerOnly: true },
        component: () => import('@/components/user/CreatorTab.vue'),
      },
      {
        path: 'raetsel/:puzzleId',
        name: 'UserPuzzleDetail',
        meta: { ownerOnly: true },
        component: () => import('@/components/user/PuzzleDetailTab.vue'),
      },
      {
        path: 'einstellungen/:section?',
        name: 'UserSettings',
        meta: { ownerOnly: true },
        component: () => import('@/components/user/SettingsTab.vue'),
      },
    ],
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/components/Login.vue'),
  },
  {
    path: '/impressum',
    name: 'Impressum',
    component: () => import('@/components/Impressum.vue'),
  },
  {
    path: '/datenschutz',
    name: 'Datenschutz',
    component: () => import('@/components/Datenschutz.vue'),
  },
  {
    // Link from the verification e-mail
    path: '/verify/:token',
    component: () => import('@/components/VerifyEmail.vue'),
    props: true
  },
  {
    path: '/forgot',
    name: 'PasswordForgotten',
    component: () => import('@/components/Forgot.vue'),
  },
  {
    path: '/reset/:token',
    component: () => import('@/components/PasswordReset.vue'),
    props: true
  },
  {
    path: '/logical-overview',
    name: 'Logical Overview',
    component: () => import('@/components/LogicalOverview.vue'),
  },
  {
    path: '/logical-create',
    name: 'Logical Create',
    component: () => import('@/puzzles/logical/LogicalEditor.vue'),
  },
  {
    // Edit one of your own logic puzzles (or any, as Admin)
    path: '/logical-create/:id',
    name: 'Logical Edit',
    component: () => import('@/puzzles/logical/LogicalEditor.vue'),
  },
  {
    path: '/nonogram-overview',
    name: 'Nonogram Overview',
    component: () => import('@/components/NonogramOverview.vue'),
  },
  {
    path: '/nonogram-create',
    name: 'Nonogram Create',
    component: () => import('@/puzzles/nonogram/NonogramEditor.vue'),
  },
  {
    // Edit one of your own nonograms (or any, as Admin)
    path: '/nonogram-create/:id',
    name: 'Nonogram Edit',
    component: () => import('@/puzzles/nonogram/NonogramEditor.vue'),
  },
  {
    path: '/linelog-overview',
    name: 'Linelog Overview',
    component: () => import('@/components/LinelogOverview.vue'),
  },
  {
    path: '/linelog-create',
    name: 'Linelog Create',
    component: () => import('@/puzzles/linelog/LinelogEditor.vue'),
  },
  {
    // Edit one of your own linelogs (or any, as Admin)
    path: '/linelog-create/:id',
    name: 'Linelog Edit',
    component: () => import('@/puzzles/linelog/LinelogEditor.vue'),
  },
  {
    path: '/blocklog-overview',
    name: 'Blocklog Overview',
    component: () => import('@/components/BlocklogOverview.vue'),
  },
  {
    path: '/blocklog-create',
    name: 'Blocklog Create',
    component: () => import('@/puzzles/blocklog/BlocklogEditor.vue'),
  },
  {
    // Edit one of your own blocklogs (or any, as Admin)
    path: '/blocklog-create/:id',
    name: 'Blocklog Edit',
    component: () => import('@/puzzles/blocklog/BlocklogEditor.vue'),
  },
  {
    path: '/nonogram3d-overview',
    name: 'Nonogram3d Overview',
    component: () => import('@/components/Nonogram3dOverview.vue'),
  },
  {
    path: '/nonogram3d-create',
    name: 'Nonogram3d Create',
    component: () => import('@/puzzles/nonogram3d/Nonogram3dEditor.vue'),
  },
  {
    // Edit one of your own 3D nonograms (or any, as Admin)
    path: '/nonogram3d-create/:id',
    name: 'Nonogram3d Edit',
    component: () => import('@/puzzles/nonogram3d/Nonogram3dEditor.vue'),
  },
  {
    // Every puzzle type; the page picks the board from the puzzle's type.
    path: '/puzzle/:id',
    name: 'Puzzle',
    component: () => import('@/puzzles/PuzzlePage.vue')
  },
  {
    // Print view of a puzzle: A4 page with clues and a QR code back here.
    path: '/puzzle/:id/drucken',
    name: 'PuzzlePrint',
    component: () => import('@/print/PrintPuzzlePage.vue')
  },
  {
    // Rätselhefte: printable puzzle sets (backend/booklets/booklets.json).
    path: '/raetselhefte',
    name: 'Booklets',
    component: () => import('@/print/BookletOverview.vue')
  },
  {
    path: '/raetselhefte/:slug',
    name: 'Booklet',
    component: () => import('@/print/BookletPage.vue')
  },
  {
    // Extra-Spiele: the card games and the football game, which are pages of
    // their own (kartenspiele/, fussball/, minigolf/).
    path: '/spiele',
    name: 'Games',
    component: () => import('@/components/ExtraGames.vue')
  },
  legacyRedirect('nonogram', '/nonogram-overview'),
  legacyRedirect('linelog', '/linelog-overview'),
  legacyRedirect('logical', '/logical-overview'),
  {
    // Old address of "Meine Rätsel" (also in review e-mails): now a tab of
    // the own user area.
    path: '/my-puzzles',
    redirect: () => {
      const store = useMainStore()
      return store.isUserLoggedIn && store.user
        ? { name: 'UserPuzzles', params: { id: store.user.id } }
        : { path: '/login' }
    },
  },
  {
    // Admin: puzzles waiting for review
    path: '/admin/review',
    name: 'Admin Review',
    component: () => import('@/components/AdminReview.vue'),
  },
  // Tutorials ("Lernen"): all paths, one path, one lesson (n from 1).
  {
    path: '/lernen',
    name: 'Tutorials',
    component: () => import('@/tutorials/TutorialHome.vue')
  },
  {
    path: '/lernen/:type',
    name: 'TutorialPath',
    component: () => import('@/tutorials/TutorialPath.vue')
  },
  {
    path: '/lernen/:type/:n',
    name: 'TutorialLesson',
    component: () => import('@/tutorials/TutorialLesson.vue')
  },
  {
    path: '/leaderboard',
    name: 'leaderboard',
    component: () => import('@/components/Leaderboard.vue')
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  // The document scrolls: back/forward return to the old position, a new
  // page starts at the top.
  scrollBehavior (to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash }
    if (to.path === from.path) return false
    return { top: 0 }
  }
})

// The server sends each public page with its own <title> (backend/seo);
// after the first in-app navigation it would be stale, so it goes back to
// the site name.
router.afterEach((to, from) => {
  if (from.matched.length && to.path !== from.path) document.title = 'Logivilia'
})

// Tabs of the user area that only the owner sees send everyone else to the
// public profile; /einstellungen opens the first section, unknown sections too.
// A global guard (not beforeEnter) so it also runs when only :id changes.
router.beforeEach((to) => {
  if (to.meta.ownerOnly && !isOwnId(useMainStore(), to.params.id)) {
    return { name: 'UserProfile', params: { id: to.params.id }, replace: true }
  }
  if (to.name === 'UserSettings' && !SETTINGS_SECTIONS.includes(String(to.params.section))) {
    return { name: 'UserSettings', params: { id: to.params.id, section: SETTINGS_SECTIONS[0] }, replace: true }
  }
  return true
})

export default router
