// The site's boards for story pages, see bundle.mjs.

import { createApp } from 'vue'
import { createI18n } from 'vue-i18n'
import { common, linelog, logical, nonogram, overview, puzzle, puzzleRules, puzzleTypes, relations, tutorial } from '@/i18n/de.json'
import 'bulma/css/bulma.css'
import '@/styles/app.css'
import './icons'
import StoryBoard from './StoryBoard.vue'
import { mounted } from './site'

const messages = { de: { common, linelog, logical, nonogram, overview, puzzle, puzzleRules, puzzleTypes, relations, tutorial } }

/**
 * Shows a riddle with the site's board for its type.
 * @param {HTMLElement} element
 * @param {{ id: string, type: 'nonogram'|'linelog'|'logical', name: string, question?: string,
 *   difficulty: number, data: object, onSolved: () => void }} riddle  `data` as stored for a site puzzle
 * @returns {() => void} removes the board again
 */
export function mount (element, { onSolved, ...riddle }) {
  mounted.set(riddle.id, riddle)
  element.classList.add('lv-board')
  const app = createApp(StoryBoard, { riddle, onSolved })
  app.use(createI18n({ legacy: false, locale: 'de', messages }))
  app.mount(element)
  return () => { app.unmount(); mounted.delete(riddle.id) }
}
