// Texts of a Rätselheft in the language shown: the set's own texts
// (booklets.json has { de, en }), German when a language is missing.
import { useI18n } from 'vue-i18n'

export function useBookletText () {
  const { t, locale } = useI18n()
  const pick = value => (value && (value[locale.value] || value.de)) || ''
  return {
    titleOf: booklet => pick(booklet.title),
    descriptionOf: booklet => pick(booklet.description),
    difficultyText: ({ difficulty: [from, to] }) => (from === to
      ? t('booklets.difficultyOne', { n: from })
      : t('booklets.difficulty', { from, to }))
  }
}
