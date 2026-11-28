// Formatting shared by the user area's tabs: times, stars, puzzle sizes,
// relative dates. Texts come from i18n (`t`), numbers and dates from Intl.

/** 75 -> "1:15", 3725 -> "1:02:05"; '–' for no time. */
export function clock (seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '–'
  const s = Math.round(seconds)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const pad = n => String(n).padStart(2, '0')
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`
}

/** 3 -> "★★★" */
export const stars = n => (n > 0 ? '★'.repeat(Math.min(5, n)) : '')

/** "15×15" for grid puzzles, "★★★" for logic puzzles, '' if unknown. */
export function puzzleSize (puzzle) {
  if (!puzzle) return ''
  if (puzzle.width && puzzle.height) return `${puzzle.width}×${puzzle.height}`
  return stars(puzzle.difficulty)
}

/** Link to play a puzzle. */
export const puzzleLink = puzzle => `/puzzle/${puzzle.id}`

const UNITS = [
  ['year', 365 * 86400], ['month', 30 * 86400], ['week', 7 * 86400],
  ['day', 86400], ['hour', 3600], ['minute', 60]
]

/** "vor 2 Stunden", "gestern", "letzte Woche" – in the shown language. */
export function relativeTime (date, locale, now = Date.now()) {
  const diff = (new Date(date).getTime() - now) / 1000
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  for (const [unit, size] of UNITS) {
    if (Math.abs(diff) >= size) return rtf.format(Math.round(diff / size), unit)
  }
  return rtf.format(0, 'minute')
}

/** 28.11.2026 / 11/28/2026 */
export const shortDate = (date, locale) =>
  new Date(date).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' })

/** 4.6 -> "4,6" in German */
export const decimal = (value, locale) =>
  Number(value).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Ring (r = 26) dash array for a share 0..1. */
export function ringDash (share, r = 26) {
  const c = 2 * Math.PI * r
  return `${(c * Math.max(0, Math.min(1, share))).toFixed(1)} ${c.toFixed(1)}`
}
