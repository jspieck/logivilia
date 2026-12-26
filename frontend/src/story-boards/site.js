// Stands in for the parts of the running site that the boards use (store,
// account, API, tutorials) when they play inside a story page without a
// server. bundle.mjs points all those imports here.

import { ref } from 'vue'
import { getPlugin } from '@shared/puzzles/index.js'

// "Tipp" and "Prüfen" of linelogs and logicals: the same code the server runs
// (POST /puzzles/:id/assist), on the puzzles this page has mounted.
export const mounted = new Map()

export default {
  async assist (id, kind, state) {
    const puzzle = mounted.get(id)
    const data = puzzle && getPlugin(puzzle.type).assist(puzzle.data, kind, state)
    if (!data) throw new Error('ASSIST_FAILED')
    return { data }
  }
}

export const apiErrorMessage = () => 'Das hat gerade nicht geklappt.'
export const useMainStore = () => ({ isUserLoggedIn: false, token: null, user: null })
export const showTimer = () => true
export const activeTheme = ref('light')
export const useTutorial = () => null
export const TUTORIAL_TYPES = [] // no way into the lessons from inside a story
export const localized = (text, locale) => (text == null ? '' : typeof text === 'string' ? text : text[locale] ?? text.de ?? '')
