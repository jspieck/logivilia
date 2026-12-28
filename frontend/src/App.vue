<template>
  <div id="app">
    <div id="mainContainer">
      <div class="header">
        <div class="headerContainer">
          <!-- Bulma navbar markup (same structure Buefy's b-navbar rendered). -->
          <nav ref="navRef" class="navbar" role="navigation" :aria-label="t('nav.mainNav')" @click="onNavClick">
            <div class="navbar-brand">
              <router-link :to="{ path: '/' }" class="navbar-item pageLogo">
                <img src="@/assets/logo.svg" alt="Logivilia">
              </router-link>
              <a
                role="button"
                class="navbar-burger"
                :class="{ 'is-active': menuOpen }"
                :aria-label="t('nav.menu')"
                :aria-expanded="menuOpen ? 'true' : 'false'"
                @click.stop="menuOpen = !menuOpen"
              >
                <span aria-hidden="true"></span>
                <span aria-hidden="true"></span>
                <span aria-hidden="true"></span>
              </a>
            </div>

            <div class="navbar-menu" :class="{ 'is-active': menuOpen }">
              <div class="navbar-start">
                <router-link class="navbar-item home-link" :to="{ path: '/' }">
                  {{ t('nav.home') }}
                </router-link>
                <!-- The heading itself opens the overview; hovering shows "Erstellen".
                     After a click the dropdown stays hidden until the mouse leaves. -->
                <div
                  v-for="menu in dropdowns"
                  :key="menu.key"
                  class="navbar-item has-dropdown is-hoverable"
                  :class="{ 'hover-suppressed': suppressed === menu.key }"
                  :data-menu="menu.key"
                  @mouseleave="suppressed = null"
                >
                  <router-link class="navbar-link" :to="menu.overview">
                    {{ t(menu.label) }}
                  </router-link>
                  <div class="navbar-dropdown">
                    <router-link class="navbar-item" :to="menu.overview">
                      {{ t('nav.solve') }}
                    </router-link>
                    <router-link v-if="menu.create" class="navbar-item" :to="menu.create">
                      {{ t('nav.create') }}
                    </router-link>
                  </div>
                </div>
                <!-- Everything besides the puzzle types sits behind "Mehr" on a
                     desktop, so the bar fits; in the burger menu the trigger is
                     hidden and the links show as plain items. -->
                <div
                  class="navbar-item has-dropdown is-hoverable more-menu"
                  :class="{ 'hover-suppressed': suppressed === 'more', 'is-current': moreActive }"
                  data-menu="more"
                  @mouseleave="suppressed = null"
                >
                  <a class="navbar-link is-arrowless more-trigger" role="button" tabindex="0" aria-haspopup="true" :title="t('nav.more')">
                    <ion-icon name="ellipsis-horizontal" aria-hidden="true"></ion-icon>
                    <span>{{ t('nav.more') }}</span>
                  </a>
                  <div class="navbar-dropdown is-right">
                    <router-link class="navbar-item" :to="{ path: '/lernen' }">
                      {{ t('nav.learn') }}
                    </router-link>
                    <router-link class="navbar-item" :to="{ path: '/raetselhefte' }">
                      {{ t('nav.booklets') }}
                    </router-link>
                    <router-link class="navbar-item" :to="{ path: '/spiele' }">
                      {{ t('nav.games') }}
                    </router-link>
                    <router-link class="navbar-item" :to="{ path: '/leaderboard' }">
                      {{ t('nav.leaderboard') }}
                    </router-link>
                    <router-link v-if="isLoggedIn" class="navbar-item" :to="{ name: 'UserPuzzles', params: { id: currentUser?.id } }">
                      {{ t('nav.myPuzzles') }}
                    </router-link>
                    <router-link v-if="isLoggedIn && currentUser?.role === 'Admin'" class="navbar-item" :to="{ path: '/admin/review' }">
                      {{ t('nav.review') }}
                    </router-link>
                  </div>
                </div>
              </div>

              <div class="navbar-end">
                <div class="navbar-item language-switch" role="group" :aria-label="t('nav.language')" :title="t('nav.language')">
                  <ion-icon name="globe-outline" aria-hidden="true"></ion-icon>
                  <div class="language-options">
                    <button
                      v-for="l in SUPPORTED_LOCALES"
                      :key="l"
                      type="button"
                      :class="{ active: locale === l }"
                      :aria-pressed="locale === l"
                      :lang="l"
                      :title="LOCALE_NAMES[l]"
                      @click="changeLocale(l)"
                    >{{ l.toUpperCase() }}</button>
                  </div>
                </div>

                <div class="navbar-item theme-switch">
                  <button
                    type="button"
                    class="theme-button"
                    :aria-label="t('nav.themeToggle')"
                    :title="t(activeTheme === 'dark' ? 'nav.themeLight' : 'nav.themeDark')"
                    @click="toggleTheme"
                  >
                    <ion-icon :name="activeTheme === 'dark' ? 'sunny-outline' : 'moon-outline'" aria-hidden="true"></ion-icon>
                  </button>
                </div>

                <div class="login-dropdown-container">
                  <LoginDropdown v-if="!isLoggedIn" />
                </div>

                <router-link
                  v-if="!isLoggedIn"
                  :to="{ path: '/register' }"
                  class="navbar-item register-nav-button"
                >
                  {{ t('nav.register') }}
                </router-link>

                <router-link
                  v-if="isLoggedIn"
                  :to="{ path: `/user/${currentUser?.id}` }"
                  class="navbar-item user-profile-link"
                >
                  <UserAvatar class="avatarImg" :avatar="currentUser?.avatar" :size="32" :alt="currentUser?.username || ''" />
                  <p :title="t('nav.welcome', { name: currentUser?.username })">
                    {{ currentUser?.username }}
                  </p>
                </router-link>

                <a
                  v-if="isLoggedIn"
                  @click="handleLogout"
                  class="navbar-item logout-button"
                  role="button"
                  :title="t('nav.logout')"
                >
                  <ion-icon name="log-out-outline" class="logout-icon" aria-hidden="true"></ion-icon>
                  <span class="logout-label">{{ t('nav.logout') }}</span>
                </a>
              </div>
            </div>
          </nav>
        </div>
      </div>
      <div class="body">
        <div v-if="needsVerification" class="verify-banner" role="status">
          {{ t('banner.verify') }}
          <button class="button is-primary is-small" :disabled="resendBusy" @click="resendVerification">{{ t('banner.resend') }}</button>
        </div>
        <div class="bodyContainer">
          <router-view v-slot="{ Component }">
            <keep-alive :include="['LinelogOverview', 'NonogramOverview', 'LogicalOverview', 'BlocklogOverview', 'Nonogram3dOverview']">
              <component :is="Component" />
            </keep-alive>
          </router-view>
        </div>
      </div>
      <footer class="logFooter">
        <div class="content has-text-centered">
          <p>
            <strong>Logivilia</strong> by Jan Spieck. ©{{ new Date().getFullYear() }}, <router-link to="/impressum" class="navLink">{{ t('footer.imprint') }}</router-link>, <router-link to="/datenschutz" class="navLink">{{ t('footer.privacy') }}</router-link>
            <span class="footer-languages" role="group" :aria-label="t('nav.language')">
            <ion-icon name="globe-outline" aria-hidden="true"></ion-icon>
            <template v-for="(l, i) in SUPPORTED_LOCALES" :key="l">
              <span v-if="i > 0" aria-hidden="true"> · </span>
              <a
                href="#"
                :lang="l"
                :class="{ active: locale === l }"
                :aria-current="locale === l ? 'true' : undefined"
                @click.prevent="changeLocale(l)"
              >{{ LOCALE_NAMES[l] }}</a>
            </template>
            </span>
          </p>
        </div>
        <CookieConsent />
      </footer>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useMainStore } from '@/store/store'
import { useNotification } from '@/composables/useNotification'
import CookieConsent from './components/CookieConsent.vue'
import LoginDropdown from './components/LoginDropdown.vue'
import UserAvatar from './components/UserAvatar.vue'
import UserService from '@/services/UserService'
import { activeTheme, setTheme } from '@/settings/theme'
import { saveSettings } from '@/settings/account'
import AuthenticationService from '@/services/AuthenticationService'
import { apiErrorMessage, setLocale, SUPPORTED_LOCALES, LOCALE_NAMES } from '@/i18n'
import { flushPendingSolves, onSolveSynced } from '@/puzzles/engine/pendingSolves'
import { useI18n } from 'vue-i18n'

const { t, locale } = useI18n()

// Router and store setup
const router = useRouter()
const route = useRoute()

// Burger menu (mobile) and the hover dropdowns (desktop). Any click on a
// link closes everything; so does a click outside the navbar.
const navRef = ref(null)
const menuOpen = ref(false)
const suppressed = ref(null)
const dropdowns = [
  { key: 'nonogram', label: 'nav.nonogram', overview: '/nonogram-overview', create: '/nonogram-create' },
  { key: 'logical', label: 'nav.logical', overview: '/logical-overview', create: '/logical-create' },
  { key: 'linelog', label: 'nav.linelog', overview: '/linelog-overview', create: '/linelog-create' },
  { key: 'blocklog', label: 'nav.blocklog', overview: '/blocklog-overview', create: '/blocklog-create' },
  { key: 'nonogram3d', label: 'nav.nonogram3d', overview: '/nonogram3d-overview', create: '/nonogram3d-create' }
]

// Pages behind "Mehr": the trigger is highlighted while one of them is open.
const MORE_PATHS = ['/lernen', '/raetselhefte', '/spiele', '/leaderboard', '/admin/review']
const moreActive = computed(() =>
  MORE_PATHS.some(p => route.path === p || route.path.startsWith(`${p}/`)) ||
  (route.name === 'UserPuzzles' && String(route.params.id) === String(mainStore.user?.id)))

const onNavClick = (event) => {
  const link = event.target.closest('a[href]')
  if (!link) return
  menuOpen.value = false
  // Bulma also opens a dropdown on :focus-within, so a clicked link would
  // keep it open. Keyboard users keep focus (detail === 0 for Enter).
  if (event.detail > 0) link.blur()
  // Hide the dropdown that was clicked in until the pointer leaves it.
  suppressed.value = link.closest('[data-menu]')?.dataset.menu ?? null
}

const onDocumentClick = (event) => {
  if (menuOpen.value && navRef.value && !navRef.value.contains(event.target)) menuOpen.value = false
}
onMounted(() => document.addEventListener('click', onDocumentClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick))

watch(() => route.fullPath, () => { menuOpen.value = false })

const mainStore = useMainStore()
const { showNotification } = useNotification()

// Solves made offline are sent on start, when the connection is back and
// after login (puzzles/engine/pendingSolves.js); each result gets a message.
const syncSolves = () => flushPendingSolves(mainStore.isUserLoggedIn ? mainStore.user?.id ?? null : null)
const stopSolveMessages = onSolveSynced(({ entry, solved }) => {
  showNotification({
    message: t(solved ? 'puzzle.offlineSynced' : 'puzzle.offlineWrong', { name: entry.name || `#${entry.id}` }),
    type: solved ? 'success' : 'warning',
    duration: 6000
  })
})
onMounted(() => {
  window.addEventListener('online', syncSolves)
  syncSolves()
})
onBeforeUnmount(() => {
  window.removeEventListener('online', syncSolves)
  stopSolveMessages()
})
watch(() => mainStore.isUserLoggedIn, loggedIn => { if (loggedIn) syncSolves() })

// Language and theme: a logged-in user's choice is saved in the account
// (preferences), so it follows them to other devices.
const saveForUser = changes => {
  if (!mainStore.isUserLoggedIn || !mainStore.user) return
  saveSettings(mainStore, changes).catch(err => console.error('Saving settings failed:', err))
}
const changeLocale = l => {
  setLocale(l)
  saveForUser({ preferences: { locale: l } })
}
const toggleTheme = () => {
  const next = activeTheme.value === 'dark' ? 'light' : 'dark'
  setTheme(next)
  saveForUser({ preferences: { theme: next } })
}

// On start, refresh the stored user (settings may have changed on another
// device). A signed-out session (Settings › Geräte) ends here.
const refreshUser = async () => {
  if (!mainStore.isUserLoggedIn) return
  try {
    const { data } = await UserService.me()
    const user = { ...data }
    delete user.sessionId
    mainStore.setUser({ ...mainStore.user, ...user })
    // First login since languages are stored: keep the one in use.
    if (!user.preferences?.locale) saveForUser({ preferences: { locale: locale.value } })
  } catch (err) {
    if (err?.response?.status === 403) {
      mainStore.logout()
      showNotification({ message: t('nav.sessionEnded'), type: 'warning' })
    }
  }
}
onMounted(refreshUser)
watch(() => mainStore.isUserLoggedIn, loggedIn => { if (loggedIn) refreshUser() })

// Computed properties to replace authStore references
const isLoggedIn = computed(() => mainStore.isUserLoggedIn)
const currentUser = computed(() => mainStore.user)

// Accounts created before verification existed have no flag in an old
// session; only an explicit false shows the banner.
const needsVerification = computed(() => isLoggedIn.value && currentUser.value?.emailVerified === false)
const resendBusy = ref(false)

const resendVerification = async () => {
  resendBusy.value = true
  try {
    const { data } = await AuthenticationService.resendVerification()
    if (data.user) {
      // Verified in the meantime (e.g. in another tab)
      mainStore.setUser({ ...mainStore.user, ...data.user })
    } else {
      showNotification({ message: t(`messages.${data.message}`), type: 'success' })
    }
  } catch (err) {
    showNotification({ message: apiErrorMessage(err), type: 'danger' })
  } finally {
    resendBusy.value = false
  }
}

const handleLogout = () => {
  mainStore.logout()
  router.push('/')
  showNotification({
    message: t('nav.loggedOut'),
    type: 'success'
  })
}
</script>

<style lang="scss">
// The document itself scrolls (no inner scroll container): mobile browsers
// then collapse their URL bar and never lock a swipe onto a page that cannot
// move. The header stays on top with position: sticky.
html, body {
  margin: 0;
}

html {
  scrollbar-gutter: stable;
}

body {
  font-size: 15px;
  line-height: 23px;
  font-family: 'Source Sans Pro', Helvetica, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

button {
  font-family: 'Source Sans Pro', Helvetica, Arial, sans-serif;
}

h1, h2, h3, h4 {
  color: var(--lv-heading, #262664);
}

h2 {
  font-size: 24px;
}

#mainContainer {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100dvh;
}

.avatarImg {
  border-radius: 37%;
  margin-right: 5px;
}

// Flex centring: a fixed line-height plus the 2px border put the text off
// centre, and the globe icon sat on its own baseline.
.logFooter {
  background: var(--lv-chrome, #fcfcfc);
  border-top: 2px solid var(--lv-border, #f2f2f2);
  flex-grow: 0;
  flex-shrink: 0; /* Prevent footer from shrinking */
  min-height: 55px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;

  > .content {
    margin: 0;
    width: 100%;
  }

  p {
    margin: 0;
    line-height: 1.5;
  }
}

#app {
  text-align: left;
  color: var(--lv-text, #2c3e50);
}

.body {
  flex: 1 0 auto;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400' viewBox='0 0 800 800'%3E%3Cg fill='none' stroke='%23f1f1f1' stroke-width='1'%3E%3Cpath d='M769 229L1037 260.9M927 880L731 737 520 660 309 538 40 599 295 764 126.5 879.5 40 599-197 493 102 382-31 229 126.5 79.5-69-63'/%3E%3Cpath d='M-31 229L237 261 390 382 603 493 308.5 537.5 101.5 381.5M370 905L295 764'/%3E%3Cpath d='M520 660L578 842 731 737 840 599 603 493 520 660 295 764 309 538 390 382 539 269 769 229 577.5 41.5 370 105 295 -36 126.5 79.5 237 261 102 382 40 599 -69 737 127 880'/%3E%3Cpath d='M520-140L578.5 42.5 731-63M603 493L539 269 237 261 370 105M902 382L539 269M390 382L102 382'/%3E%3Cpath d='M-222 42L126.5 79.5 370 105 539 269 577.5 41.5 927 80 769 229 902 382 603 493 731 737M295-36L577.5 41.5M578 842L295 764M40-201L127 80M102 382L-261 269'/%3E%3C/g%3E%3Cg fill='%23b3d2f4'%3E%3Ccircle cx='769' cy='229' r='5'/%3E%3Ccircle cx='539' cy='269' r='5'/%3E%3Ccircle cx='603' cy='493' r='5'/%3E%3Ccircle cx='731' cy='737' r='5'/%3E%3Ccircle cx='520' cy='660' r='5'/%3E%3Ccircle cx='309' cy='538' r='5'/%3E%3Ccircle cx='295' cy='764' r='5'/%3E%3Ccircle cx='40' cy='599' r='5'/%3E%3Ccircle cx='102' cy='382' r='5'/%3E%3Ccircle cx='127' cy='80' r='5'/%3E%3Ccircle cx='370' cy='105' r='5'/%3E%3Ccircle cx='578' cy='42' r='5'/%3E%3Ccircle cx='237' cy='261' r='5'/%3E%3Ccircle cx='390' cy='382' r='5'/%3E%3C/g%3E%3C/svg%3E");
  width: 100%;
}

.header {
  position: sticky;
  top: 0;
  z-index: 40;
  background: var(--lv-surface, #ffffff);
  flex-grow: 0;
  flex-shrink: 0; /* Prevent header from shrinking */
}

// Header, banner and page share one width so they line up.
:root {
  --page-width: 1200px;
}

.headerContainer, .bodyContainer {
  max-width: var(--page-width);
  width: calc(100% - 48px);
  padding: 0;
  margin: auto;
}

// The navbar is a bit wider than the page: with every link (Admins also get
// Freigabe) it needs about 1390px, more than the 1200px page.
.headerContainer {
  max-width: calc(var(--page-width) + 200px);
}

.bodyContainer {
  display: flex;
  background: var(--lv-surface, #ffffff);
}

// Phones: less empty room at the sides; the footer text wraps.
@media (max-width: 768px) {
  .headerContainer, .bodyContainer {
    width: calc(100% - 16px);
  }

  .logFooter {
    padding: 12px 8px;
  }
}

input {
  margin: 10px 0;
  display: block;
  padding: 10px;
  border-radius: 5px;
  border: none;
  background-color: var(--lv-surface-3, #eeeeee);
  position: relative;
}

input:focus {
  background-color: var(--lv-surface, #ffffff);
  border: 1px solid var(--lv-border, #eeeeee);
}

.puzzleContainer {
  box-shadow: 0 4px 10px rgb(8 112 184 / 16%);
}

@media (max-width: 1000px) {
  #app {
    background: #ffffffab;
  }
  .body {
    background: inherit;
  }
  .bodyContainer {
    max-width: 100%;
  }
  .overviewPage {
    padding: 20px;
  } 
  .puzzleContainer {
    margin: 0;
    border: none;
    box-shadow: none;
  }
  .websiteText {
    margin: 0;
    left: 0;
  }
  .imgCard {
    height: 350px;
    background-size: auto;
  }
  .subtile {
    display: block;
    width: 100%;
    padding: 0px;
  }
  .puzzleBody {
    background: none;
  }
}
.subimg {
  width: 300px;
}
@media (max-width: 350px) {
  .subimg {
    width: 100%;
  }
}

.logo {
  vertical-align: middle;
  font-size: 24px;
  color: #2128bd;
}

.navMenu {
  float: right;
  position: relative;
  z-index: 200;
  overflow: hidden;
}

.pageLogo {
  padding-left: 0px!important;
}

.navList {
  list-style: none;
  margin: 0;
  padding: 0;
}

.navList li {
  float: left;
  margin: 0;
  padding: 0;
  position: relative;
  cursor: pointer;
  padding-right: 40px;
}

.navLink {
  color: #000;
  letter-spacing: 0;
  font-style: normal;
  text-decoration: none;
}

.navLink:hover {
  color: #da1260;
}

.verify-banner {
  max-width: var(--page-width);
  width: calc(100% - 48px);
  box-sizing: border-box;
  margin: 0 auto;
  padding: 0.6rem 1rem;
  background: var(--lv-warning-soft, #fff8e1);
  border: 1px solid #ffe08a;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

// "Mehr": an icon plus label on a desktop; in the burger menu only its links.
.more-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;

  ion-icon { font-size: 1.1rem; }
}

.more-menu.is-current > .more-trigger {
  color: #7957d5;
}

@media (max-width: 1023px) {
  .more-menu > .more-trigger { display: none; }
  .more-menu,
  .more-menu > .navbar-dropdown {
    padding: 0;
    font-size: 1rem;
  }

  // Top-level items like "Startseite", not sub-items of the last puzzle type.
  .navbar .more-menu > .navbar-dropdown > .navbar-item {
    padding-left: 0.75rem;
    font-size: inherit;
  }
  .more-menu {
    border-top: 1px solid var(--lv-border, #ece8f7);
  }
}

@media (min-width: 1024px) {
  // Must beat Bulma's `.navbar-item.is-hoverable:hover .navbar-dropdown`.
  .navbar-item.has-dropdown.is-hoverable.hover-suppressed .navbar-dropdown {
    display: none;
  }
}

.language-switch {
  gap: 6px;

  > ion-icon {
    font-size: 18px;
    color: #7957d5;
  }

  .language-options {
    display: inline-flex;
    padding: 2px;
    border: 1px solid var(--lv-border-strong, #d8cff5);
    border-radius: 8px;
    background: var(--lv-accent-soft, #faf8ff);
  }

  button {
    padding: 3px 9px;
    border: none;
    border-radius: 6px;
    background: none;
    color: var(--lv-muted, #6b7280);
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;

    &:hover { color: var(--lv-heading, #262664); }

    &.active {
      background: #7957d5;
      color: #fff;
    }
  }
}

.theme-switch {
  padding-left: 0.25rem;
  padding-right: 0.25rem;
}

.theme-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1px solid var(--lv-border-strong, #d8cff5);
  border-radius: 8px;
  background: var(--lv-accent-soft, #faf8ff);
  color: #7957d5;
  cursor: pointer;
  font-size: 18px;

  &:hover { color: var(--lv-heading, #262664); }
  &:focus-visible { outline: 2px solid #7957d5; outline-offset: 2px; }
}

.footer-languages {
  margin-left: 1rem;
  white-space: nowrap;
  display: inline-flex;
  // Baseline, so the names sit on the same line as the footer text; the
  // globe is centred on them.
  align-items: baseline;
  gap: 0.25em;

  ion-icon {
    margin-right: 2px;
    align-self: center;
  }

  a {
    color: inherit;

    &.active {
      font-weight: 700;
      color: #7957d5;
    }
  }
}

.error-message {
  color: #e74c3c;
  margin-top: 10px;
  font-size: 0.9rem;
}

.logoutButton {
  background: var(--lv-surface-3, #f0f0f0);
}

.avatarImg {
  width: 32px;
  height: 32px;
  margin-right: 8px;
}

.navbar {
  width: 100%;  // Take full width of headerContainer
}

.navbar-item {
  padding: 0.5rem 0.75rem;
}

.content-container {
  max-width: 1200px;
  margin: 0 auto;
  width: 90%;
  padding: 2rem 0;
}

// If you're using Oruga's navbar, you might need to override its styles
.o-nav {
  &__menu {
    width: auto;  // Prevent menu from expanding beyond content
  }
  
  &__item {
    width: auto;  // Prevent items from expanding
  }
}

// Add this at the top to ensure consistent scrollbar behavior
html {
  overflow: hidden;
}

// Enhanced Login Dropdown Styles
.login-dropdown-container {
  position: relative;
}

.dropdown-content {
  background-color: transparent!important;
}

.forgot-password {
  text-align: right;
  margin-bottom: 1.2rem;
  
  a {
    color: #6e8efb;
    font-size: 0.8rem;
    text-decoration: none;
    
    &:hover {
      text-decoration: underline;
    }
  }
}

.error-message {
  color: #f44336;
  margin-top: 1rem;
  text-align: center;
  font-size: 0.9rem;
}

.register-link {
  text-align: center;
  margin-top: 1.5rem;
  font-size: 0.9rem;
  color: var(--lv-muted, #666666);
  
  a {
    color: #6e8efb;
    font-weight: 500;
    text-decoration: none;
    
    &:hover {
      text-decoration: underline;
    }
  }
}

.user-profile-link {
  display: flex;
  align-items: center;
  padding: 0.5rem 1rem;
  border-radius: 8px;
  transition: all 0.3s ease;
  
  &:hover {
    background-color: rgba(110, 142, 251, 0.1);
  }
  
  .avatarImg {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    margin-right: 10px;
    border: 2px solid #6e8efb;
  }
  
  p {
    margin: 0;
    font-weight: 500;
    max-width: 140px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

// Between the burger breakpoint and the full header width the desktop
// navbar has to squeeze into less room.
@media (min-width: 1024px) and (max-width: 1460px) {
  .navbar .navbar-item, .navbar .navbar-link {
    padding-left: 0.45rem;
    padding-right: 0.45rem;
  }

  .navbar .navbar-link:not(.is-arrowless) {
    padding-right: 1.9em;
  }

  .navbar .navbar-item.has-dropdown {
    padding: 0;
  }

  .user-profile-link p {
    max-width: 100px;
  }

  .language-switch > ion-icon {
    display: none;
  }

  // Room for the light/dark button: on narrow desktops the avatar alone
  // links to the profile (the name is its tooltip).
  .navbar .theme-switch {
    padding-left: 0.15rem;
    padding-right: 0.15rem;
  }

  @media (max-width: 1290px) {
    .user-profile-link p { display: none; }

    // The logo links to the start page as well.
    .navbar .home-link { display: none; }

    // Only the icon; the label stays for screen readers.
    .navbar .navbar-item.logout-button { padding: 0 0.55rem; }
    .navbar .navbar-item.logout-button .logout-icon { display: inline-block; }
    .navbar .logout-button .logout-label {
      position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap;
    }
  }
}

// The narrowest desktops: no arrows on the puzzle types, smaller text.
@media (min-width: 1024px) and (max-width: 1160px) {
  .navbar .navbar-item, .navbar .navbar-link { font-size: 0.92rem; }

  .navbar .navbar-link:not(.is-arrowless) {
    padding-right: 0.45rem;

    &::after { display: none; }
  }
}

// A compact pill like the language/theme buttons, not a full-height slab
// stuck to the right edge.
.navbar .logout-button {
  align-self: center;
  height: 34px;
  padding: 0 0.85rem;
  margin-left: 0.35rem;
  border: 1px solid var(--lv-border-strong, #d8cff5);
  border-radius: 8px;
  background-color: var(--lv-accent-soft, #faf8ff);
  font-size: 0.9rem;
  font-weight: 600;
  transition: color 0.2s, border-color 0.2s, background-color 0.2s;

  .logout-icon { display: none; font-size: 1.15rem; }

  &:hover {
    background-color: var(--lv-danger-soft, #fdecea);
    border-color: var(--lv-danger-border, #f5c2bd);
    color: var(--lv-danger-text, #e74c3c);
  }
}

@media (max-width: 1023px) {
  .navbar .logout-button {
    align-self: flex-start;
    margin: 0.5rem 0.75rem;
  }
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@keyframes glow {
  0% { left: -100px; }
  100% { left: 100%; }
}

// The open burger menu hangs below the sticky header; a long one scrolls
// on its own instead of running off the screen.
@media (max-width: 1023px) {
  .navbar-menu.is-active {
    max-height: calc(100dvh - 3.25rem);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
}

// Mobile responsiveness
@media (max-width: 768px) {
  .navbar-menu {
    padding: 0.5rem;
  }
  
  .navbar-item {
    padding: 0.5rem;
  }
  
  .login-button, .register-nav-button, .logout-button {
    padding: 0.5rem;
    margin: 0.25rem;
  }
}

// Add a mobile overlay for better UX
@media (max-width: 768px) {
  body.has-dropdown-active {
    overflow: hidden;
  }
  
  .dropdown-overlay {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.5);
    z-index: 999;
    display: none;
  }
  
  .dropdown.enhanced-dropdown.is-active + .dropdown-overlay {
    display: block;
  }
}
</style>
