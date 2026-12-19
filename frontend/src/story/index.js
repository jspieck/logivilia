// Story mode ("Fälle", audit B1b): self-contained cases the player solves
// with Ignaz. The case data (scenes, dialogs, riddles, cards) comes from
// backend/story/<caseId>/ via GET /story/cases/:id, without answers; the
// server checks every answer (utils/storyNuts.js, the puzzle plugins).
//
// Pages: StoryHome.vue (/faelle, the case list) and StoryCase.vue
// (/faelle/:id, the player). The player's parts: SceneView (picture and
// hotspots), DialogBox, ClueCard, CaseFile (Fallakte), RiddlePanel with the
// Kopfnuss engines in ./nuts and the normal boards for nonogram, linelog and
// logical riddles, GrauLetter and SolvedScreen.
//
// Case text (dialogs, cards, riddles) is German only for now; the chrome
// around it is in i18n (story.*).
//
// Scene pictures: a scene with `image: null` gets a placeholder drawn from
// its `placeholder` text and hotspot rects (./scenePlaceholder.js). Real art
// goes to frontend/public/story/<caseId>/ and is switched on by setting
// `image` in case.json to its file name (e.g. "gleis.svg"); hotspots keep
// their percent rects. The same holds for the close-up of a spot riddle
// (puzzles.json data.image).
//
// Progress: the state of a case (see backend utils/story.js cleanState).
// Logged-in players keep it on the account (PUT /users/me/story/:id, solved
// riddles only through the solve endpoint); guests in localStorage, uploaded
// once after logging in (POST /users/me/story) and then removed here.

import { ref } from 'vue'
import Api from '@/services/Api'
import { useMainStore } from '@/store/store'

export const StoryService = {
  cases () {
    return Api().get('story/cases')
  },
  show (caseId) {
    return Api().get(`story/cases/${caseId}`)
  },
  // { solved, hits?, explanation?, recorded, caseSolved, progress?, level? }
  solve (caseId, riddleId, answer, extra = {}) {
    return Api().post(`story/cases/${caseId}/riddles/${riddleId}/solve`, { answer, ...extra })
  },
  mine () {
    return Api().get('users/me/story')
  },
  save (caseId, state) {
    return Api().put(`users/me/story/${caseId}`, { state })
  },
  importGuest (cases) {
    return Api().post('users/me/story', { cases })
  }
}

// ---------------------------------------------------------------------------
// Avatars of the characters (src/assets/<avatar>.svg)
// ---------------------------------------------------------------------------

const avatarFiles = import.meta.glob('../assets/*.svg', { eager: true, import: 'default' })
export const avatarUrl = name => avatarFiles[`../assets/${name}.svg`] ?? ''

/** URL of a picture of a case in frontend/public/story/<caseId>/, or null. */
export const storyImage = (caseId, file) => (file ? `/story/${caseId}/${file}` : null)

// ---------------------------------------------------------------------------
// State helpers (the same rules as the server, for the browser)
// ---------------------------------------------------------------------------

export function emptyState (meta) {
  return {
    solved: [],
    cards: [],
    stamps: [],
    found: [],
    lupen: meta.lupenStart || 0,
    kiki: false,
    scene: meta.start,
    seen: [],
    hints: {},
    finalAssisted: false
  }
}

/** Does the state meet a `requires` ({ solved, cards })? */
export function meets (requires, state) {
  if (!requires) return true
  return (requires.solved || []).every(id => state.solved.includes(id)) &&
    (requires.cards || []).every(id => state.cards.includes(id))
}

export const lupenSpots = meta =>
  meta.scenes.flatMap(s => s.hotspots.filter(h => h.kind === 'lupe').map(h => `${s.id}/${h.id}`))

/** Stars of a solved case: { ohneTipp, lupen, kiki }. */
export function starsOf (story, state) {
  const final = story.puzzles.find(p => p.final)
  return {
    ohneTipp: !state.finalAssisted && !(final && state.hints[final.id]),
    lupen: lupenSpots(story.case).every(k => state.found.includes(k)),
    kiki: state.kiki
  }
}

/** XP of a case state (the server's xpOf; for guests and before the reply). */
export function xpOf (story, state, stars) {
  const r = story.case.rewards
  const final = story.puzzles.find(p => p.final)
  const solved = final && state.solved.includes(final.id)
  const starXp = r.stars.reduce((sum, s) => sum + (solved && stars && stars[s.id] ? s.xp : 0), 0)
  return state.solved.length * r.perPuzzleXp + (solved ? r.caseXp + starXp : 0)
}

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'logivilia:story'

function readGuest () {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeGuest (all) {
  try {
    if (Object.keys(all).length) localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // private mode: progress lasts for this visit only
  }
}

/**
 * { [caseId]: { state, solvedAt?, stars?, xp? } } of who is signed in now
 * (reactive). Guests: only `state`.
 */
export const storyProgress = ref({})

let accountUserId = null

/**
 * Loads the progress of who is signed in now: the account's (after
 * uploading what was played here as a guest) or this browser's.
 * @returns {Promise<{ level: number, xp: number } | null>} level after an upload
 */
export async function loadStoryProgress ({ force = false } = {}) {
  const store = useMainStore()
  const userId = store.isUserLoggedIn ? store.user?.id ?? null : null
  if (userId === null) {
    accountUserId = null
    storyProgress.value = Object.fromEntries(Object.entries(readGuest()).map(([id, state]) => [id, { state }]))
    return null
  }
  if (userId === accountUserId && !force) return null
  try {
    const guest = readGuest()
    const { data } = Object.keys(guest).length
      ? await StoryService.importGuest(guest)
      : await StoryService.mine()
    if (Object.keys(guest).length) writeGuest({})
    storyProgress.value = data.progress || {}
    accountUserId = userId
    return data.level || null
  } catch (err) {
    console.error('Story progress could not be loaded:', err)
    storyProgress.value = Object.fromEntries(Object.entries(readGuest()).map(([id, state]) => [id, { state }]))
    return null
  }
}

export const isAccountProgress = () => accountUserId !== null

const timers = new Map()

/**
 * Keeps the state of a case: at once in memory, shortly after on the
 * account (debounced) or in this browser.
 */
export function saveStoryState (caseId, state) {
  const copy = JSON.parse(JSON.stringify(state))
  storyProgress.value = { ...storyProgress.value, [caseId]: { ...(storyProgress.value[caseId] || {}), state: copy } }
  if (accountUserId === null) {
    writeGuest({ ...readGuest(), [caseId]: copy })
    return
  }
  clearTimeout(timers.get(caseId))
  timers.set(caseId, setTimeout(() => {
    StoryService.save(caseId, copy).catch(err => console.error('Story progress could not be saved:', err))
  }, 600))
}

/** The server's view of a case after a solve (solvedAt, stars, xp). */
export function noteServerProgress (caseId, progress) {
  if (!progress) return
  storyProgress.value = { ...storyProgress.value, [caseId]: progress }
}

export const casePath = id => `/faelle/${id}`
