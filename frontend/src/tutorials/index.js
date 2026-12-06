// Tutorial paths ("Lernen", audit B1): per puzzle type a path of lessons that
// get harder and each teach one solving technique.
//
// Where things live:
//   backend/tutorials/<type>.json   the puzzles (with solutions), synced into
//                                   the Puzzles table as status 'tutorial'
//                                   (backend/utils/tutorials.js)
//   frontend/src/tutorials/<type>.js  the lessons: texts, steps, highlights
//   TutorialHome / TutorialPath / TutorialLesson.vue  the pages (/lernen)
//
// A content module (<type>.js) exports default:
//   {
//     type: 'nonogram',
//     title:   Text,            // "Nonogramme lernen"
//     summary: Text,            // one or two sentences for the /lernen card
//     lessons: [Lesson]         // in path order, ideally 10
//   }
// Lesson:
//   {
//     key: 'nonogram-01',       // the puzzle in backend/tutorials/<type>.json
//     title: Text,              // "Volle Reihen"
//     technique: Text,          // short name of the technique, shown as a pill
//     intro: [Text],            // paragraphs shown before / beside the board
//     steps: [Step],            // guided steps; [] = the player solves alone
//     outro: Text,              // shown after the solve: what was learned
//     tip?: Text                // optional box "Merke:" under the intro
//   }
// Step:
//   {
//     text: Text,               // what to look at / do now
//     highlight?: any,          // type-specific, read by the board (see below)
//     until?: (state) => boolean  // done when true for the board's reported
//                               // state; without it the player clicks "Weiter"
//   }
// Text: { de: '…', en: '…' } (German first; a plain string counts as both).
// Inline markup in texts: **bold** only.
//
// Board contract (each board opts in; nothing changes outside tutorials):
//   const tutorial = useTutorial()   // null outside a lesson
//   tutorial.highlight               // current step's highlight (reactive) or null
//   tutorial.report(state)           // call after every change of the grid,
//                                    // with the type's own state shape; the
//                                    // lesson checks the step's `until`
// The state shape a board reports is documented in that type's content file.

import { inject, ref } from 'vue'
import PuzzleService from '@/services/PuzzleService'
import { useMainStore } from '@/store/store'

export const TUTORIAL_TYPES = ['nonogram', 'linelog', 'logical']

const content = {
  nonogram: () => import('./nonogram.js'),
  linelog: () => import('./linelog.js'),
  logical: () => import('./logical.js')
}

/** The content module of a type ({ type, title, summary, lessons }). */
export async function loadTutorial (type) {
  if (!content[type]) return null
  return (await content[type]()).default
}

export const isTutorialType = type => Object.prototype.hasOwnProperty.call(content, type)

/** A Text in the current locale (German as fallback). */
export function localized (text, locale) {
  if (text == null) return ''
  if (typeof text === 'string') return text
  return text[locale] ?? text.de ?? ''
}

// ---------------------------------------------------------------------------
// Progress: finished lessons. Logged-in players keep them on the account
// (TutorialProgresses; a correct answer sent to POST /tutorials/:key/solve
// records it). Guests keep them in localStorage; after logging in that list
// is uploaded once (POST /users/me/tutorials) and removed from the browser.
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'logivilia:tutorials'

function readDone () {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeDone (done) {
  try {
    if (Object.keys(done).length) localStorage.setItem(STORAGE_KEY, JSON.stringify(done))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // private mode: progress lasts for this visit only
  }
}

/** { [lessonKey]: ISO date of the first finish } (reactive) */
export const doneLessons = ref(typeof localStorage === 'undefined' ? {} : readDone())

let accountUserId = null

/**
 * Loads the progress that belongs to who is signed in now: the account's
 * (after uploading what was finished here as a guest) or the browser's.
 * Called by the tutorial pages; cheap when nothing changed.
 * @returns {Promise<{ key: string, tier: number }[]>} badge tiers the upload reached
 */
export async function loadTutorialProgress () {
  const store = useMainStore()
  const userId = store.isUserLoggedIn ? store.user?.id ?? null : null
  if (userId === null) {
    accountUserId = null
    doneLessons.value = readDone()
    return []
  }
  if (userId === accountUserId) return []
  let newTiers = []
  try {
    const guest = Object.keys(readDone())
    const { data } = guest.length
      ? await PuzzleService.importTutorials(guest)
      : await PuzzleService.myTutorials()
    if (guest.length) writeDone({})
    newTiers = data.newTiers || []
    doneLessons.value = data.done || {}
    accountUserId = userId
  } catch (err) {
    // Offline or an error: show what this browser knows.
    console.error('Tutorial progress could not be loaded:', err)
    doneLessons.value = readDone()
  }
  return newTiers
}

/** A lesson was solved (the server already recorded it for logged-in players). */
export function markLessonDone (key) {
  if (doneLessons.value[key]) return
  doneLessons.value = { ...doneLessons.value, [key]: new Date().toISOString() }
  if (accountUserId === null) writeDone(doneLessons.value)
}

export const isLessonDone = key => Boolean(doneLessons.value[key])

/** Lesson i is open when it is the first or the one before it is done. */
export const isLessonOpen = (lessons, index) =>
  index === 0 || (index > 0 && index < lessons.length && isLessonDone(lessons[index - 1].key))

/**
 * Cell states of a path for CellProgress: 'done', 'current' (the lesson to
 * play next, or `currentIndex` when given) or 'todo'.
 */
export function lessonStates (lessons, currentIndex = null) {
  const next = currentIndex ?? (lessons.every(lesson => isLessonDone(lesson.key)) ? -1 : nextLessonIndex(lessons))
  return lessons.map((lesson, i) => (isLessonDone(lesson.key) ? 'done' : i === next ? 'current' : 'todo'))
}

/** Index of the lesson to continue with (first not done; last when all are). */
export function nextLessonIndex (lessons) {
  const index = lessons.findIndex(lesson => !isLessonDone(lesson.key))
  return index === -1 ? Math.max(0, lessons.length - 1) : index
}

// ---------------------------------------------------------------------------
// Board side
// ---------------------------------------------------------------------------

export const TUTORIAL_KEY = Symbol('tutorial')

/** The running lesson for a board ({ highlight, report }), or null. */
export const useTutorial = () => inject(TUTORIAL_KEY, null)

/** URL of a lesson; `number` counts from 1. */
export const lessonPath = (type, number) => `/lernen/${type}/${number}`
