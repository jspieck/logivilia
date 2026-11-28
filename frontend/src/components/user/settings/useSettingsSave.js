// Saving one settings section: PATCH /users/:id with the changes, update the
// store (and so the header, theme and language), report success or the
// error. Sections call `save(changes)` and emit 'saved' when it worked.
import { ref } from 'vue'
import { useOruga } from '@oruga-ui/oruga-next'
import { apiErrorMessage } from '@/i18n'
import { useMainStore } from '@/store/store'
import { saveSettings } from '@/settings/account'

export function useSettingsSave (emit) {
  const oruga = useOruga()
  const store = useMainStore()
  const saving = ref(false)

  const fail = err => oruga.notification.open({
    message: apiErrorMessage(err), duration: 4000, variant: 'danger', position: 'bottom-right'
  })

  async function save (changes) {
    saving.value = true
    try {
      const user = await saveSettings(store, changes)
      emit('saved')
      return user
    } catch (err) {
      console.error('Saving settings failed:', err)
      fail(err)
      return null
    } finally {
      saving.value = false
    }
  }

  return { store, saving, save, fail }
}
