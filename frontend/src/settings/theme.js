// Light / dark mode for the whole site. The choice is 'light', 'dark' or
// 'system' (follow the device). The default is 'light' for now (owner
// decision 2026-11-29, until dark mode is finished). It is kept in localStorage for
// guests and for the first paint (public/theme-init.js); logged-in users
// also store it in their account (preferences.theme), which wins on login.
// The page gets <html data-theme="light|dark">; the dark colours are in
// src/styles/dark.scss.

import { ref } from 'vue'
import OPTIONS from '@shared/userSettings.json'

const KEY = 'theme'
const NAVY = '#262664'
const DARK_BAR = '#15152e'

/** The current choice ('light' | 'dark' | 'system'), reactive. */
export const themePreference = ref(readStored())
/** What is shown now ('light' | 'dark'), reactive. */
export const activeTheme = ref('light')

function readStored () {
  try {
    const stored = localStorage.getItem(KEY)
    return OPTIONS.themes.includes(stored) ? stored : OPTIONS.defaults.preferences.theme
  } catch {
    return OPTIONS.defaults.preferences.theme
  }
}

const media = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-color-scheme: dark)')
  : null

function resolve (pref) {
  if (pref === 'dark' || pref === 'light') return pref
  return media && media.matches ? 'dark' : 'light'
}

function paint () {
  const theme = resolve(themePreference.value)
  activeTheme.value = theme
  document.documentElement.setAttribute('data-theme', theme)
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'dark' ? DARK_BAR : NAVY)
}

// Paper is white: print in the light theme, then return to the chosen one.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeprint', () => {
    activeTheme.value = 'light'
    document.documentElement.setAttribute('data-theme', 'light')
  })
  window.addEventListener('afterprint', paint)
}

/** Sets and remembers the choice in this browser. */
export function setTheme (pref) {
  if (!OPTIONS.themes.includes(pref)) return
  themePreference.value = pref
  try { localStorage.setItem(KEY, pref) } catch { /* ignore */ }
  paint()
}

if (media) {
  const onChange = () => { if (themePreference.value === 'system') paint() }
  if (media.addEventListener) media.addEventListener('change', onChange)
  else if (media.addListener) media.addListener(onChange)
}

paint()
