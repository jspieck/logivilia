// Asks before unsaved changes are lost: on a route change (another settings
// section, another page) and when the tab is closed or reloaded.
//
//   useUnsavedChanges(dirty, () => t('common.unsavedConfirm'))
//
// Use it in a component rendered inside <router-view> (the route guards
// belong to the matched route).

import { onMounted, onBeforeUnmount, unref } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'

/**
 * May the page be left? True without changes, or if the player confirms.
 * @param {boolean} dirty
 * @param {(message: string) => boolean} ask e.g. window.confirm
 * @param {string} message
 */
export function leaveAllowed (dirty, ask, message) {
  return !dirty || Boolean(ask(message))
}

/**
 * The beforeunload handler: with changes, the browser asks its own question
 * (the text is the browser's; preventDefault and returnValue start it).
 */
export function unloadHandler (isDirty) {
  return (event) => {
    if (!isDirty()) return
    event.preventDefault()
    event.returnValue = ''
  }
}

/**
 * @param {import('vue').Ref<boolean> | (() => boolean)} dirty
 * @param {() => string} message the question to ask
 */
export function useUnsavedChanges (dirty, message) {
  const isDirty = () => Boolean(typeof dirty === 'function' ? dirty() : unref(dirty))
  const guard = () => leaveAllowed(isDirty(), text => window.confirm(text), message())
  onBeforeRouteLeave(guard)
  onBeforeRouteUpdate(guard)
  const onUnload = unloadHandler(isDirty)
  onMounted(() => window.addEventListener('beforeunload', onUnload))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', onUnload))
}
