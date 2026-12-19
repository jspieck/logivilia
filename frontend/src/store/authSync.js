// Keeps the login the same in every open tab of the site.
//
// The login (token and user) is kept in sessionStorage, which belongs to one
// tab (the privacy page promises it goes when the browser closes). So a
// login, a logout or a changed profile in one tab is told to the others over
// a BroadcastChannel, and a newly opened tab asks the open ones for theirs.
// Nothing is written anywhere else.
//
// Messages: { type: 'ask' } from a tab without a login;
// { type: 'state', token, user } after every change, and in answer to 'ask'
// from tabs that have a login. A tab ignores a state equal to its own, so
// the echo of a change ends there.

export const AUTH_CHANNEL = 'logivilia-auth'

const plain = value => (value == null ? null : JSON.parse(JSON.stringify(value)))
const sameState = (store, data) =>
  (store.token || null) === (data.token || null) &&
  JSON.stringify(store.user ?? null) === JSON.stringify(data.user ?? null)

/**
 * @param {{ token: string | null, user: object | null,
 *   setToken: (t: string) => void, setUser: (u: object) => void, logout: () => void,
 *   $subscribe: (cb: () => void) => () => void }} store the main store
 * @param {{ Channel?: typeof BroadcastChannel }} [options]
 * @returns {() => void} stops syncing
 */
export function startAuthSync (store, { Channel = typeof BroadcastChannel === 'undefined' ? undefined : BroadcastChannel } = {}) {
  if (typeof Channel !== 'function') return () => {}
  const channel = new Channel(AUTH_CHANNEL)
  const post = message => {
    try { channel.postMessage(message) } catch { /* closed */ }
  }
  const state = () => ({ type: 'state', token: store.token || null, user: plain(store.user) })

  channel.onmessage = ({ data }) => {
    if (!data || typeof data !== 'object') return
    if (data.type === 'ask') {
      if (store.token) post(state())
      return
    }
    if (data.type !== 'state' || sameState(store, data)) return
    if (data.token) {
      store.setToken(data.token)
      store.setUser(data.user ?? null)
    } else if (store.token) {
      store.logout()
    }
  }

  // A login sets token and user one after the other: send once, after both.
  let queued = false
  const unsubscribe = store.$subscribe(() => {
    if (queued) return
    queued = true
    Promise.resolve().then(() => {
      queued = false
      post(state())
    })
  })
  if (!store.token) post({ type: 'ask' })

  return () => {
    unsubscribe()
    channel.close()
  }
}
