import { createI18n } from 'vue-i18n'
import de from './de.json'
import en from './en.json'

export const SUPPORTED_LOCALES = ['de', 'en']
// Shown in each language's own name, so people can find theirs.
export const LOCALE_NAMES = { de: 'Deutsch', en: 'English' }
const DEFAULT_LOCALE = 'de'

function initialLocale () {
  // ?lang=en / ?lang=de: links from search engines to a page's language
  // version (hreflang, backend/seo). Wins for this visit, not stored.
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('lang')
    if (SUPPORTED_LOCALES.includes(fromUrl)) return fromUrl
  } catch {
    // no window (tests): fall through
  }
  try {
    const stored = localStorage.getItem('locale')
    if (SUPPORTED_LOCALES.includes(stored)) return stored
  } catch {
    // localStorage can be unavailable (private mode); fall back below.
  }
  // First visit: German browsers get German, everyone else English.
  const languages = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || []
  const first = String(languages[0] || '').toLowerCase()
  if (!first) return DEFAULT_LOCALE
  return first.startsWith('de') ? 'de' : 'en'
}

const i18n = createI18n({
  legacy: false,
  locale: initialLocale(),
  fallbackLocale: DEFAULT_LOCALE,
  messages: { de, en }
})

export function setLocale (locale) {
  if (!SUPPORTED_LOCALES.includes(locale)) return
  i18n.global.locale.value = locale
  document.documentElement.lang = locale
  try {
    // A ?lang= from the address would override the choice on reload.
    const url = new URL(window.location.href)
    if (url.searchParams.has('lang')) {
      url.searchParams.delete('lang')
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    }
    localStorage.setItem('locale', locale)
  } catch {
    // ignore
  }
}

/**
 * Turns an axios error into a translated, plain-text message.
 * The API sends `{ code, params? }` (see shared/errorCodes.json).
 * @param {unknown} err
 * @returns {string}
 */
// Error params as shown: ISO dates (e.g. the end of a mute) in the
// reader's format, a missing reason as a dash.
function readableParams (params) {
  const out = {}
  for (const [key, value] of Object.entries(params || {})) {
    out[key] = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)
      ? new Date(value).toLocaleString(i18n.global.locale.value, { dateStyle: 'medium', timeStyle: 'short' })
      : value ?? '–'
  }
  return out
}

export function apiErrorMessage (err) {
  const { t, te } = i18n.global
  const response = err && err.response
  if (!response) {
    return t('clientErrors.NETWORK')
  }
  /** @type {Partial<import('@logivilia/shared').ApiError>} */
  const data = response.data || {}
  if (data.code && te(`errors.${data.code}`)) {
    return t(`errors.${data.code}`, readableParams(data.params))
  }
  return t('clientErrors.UNKNOWN')
}

export default i18n

document.documentElement.lang = i18n.global.locale.value
