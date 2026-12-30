// Keeps rooms over a restart of the server: one small file per room, written a
// moment after something has happened. A file belongs to the process that wrote
// it last. While a site is being restarted, the old process may live on for a
// while next to the new one; it notices here that the room is no longer its own.
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const DELAY = 150 // milliseconds; what happens in between goes into the same file
const END = '.room'

export class RoomStore {
  constructor (folder, id) {
    Object.assign(this, { folder, id, waiting: new Map(), mine: new Set() })
    try { mkdirSync(folder, { recursive: true, mode: 0o700 }) } catch (error) { this.complain(error) }
  }

  complain (error) {
    if (!this.told) console.error('Minigolf: rooms cannot be saved and will end with a restart:', error.message)
    this.told = true
  }

  path (code) { return join(this.folder, code + END) }
  read (code) { try { return JSON.parse(readFileSync(this.path(code), 'utf8')) } catch { return null } }

  /** what(): the data, or null to leave it. lost(): another process has the room now. */
  save (code, what, lost) {
    if (this.waiting.has(code)) return
    const go = () => { this.waiting.delete(code); this.write(code, what, lost) }
    const timer = setTimeout(go, DELAY)
    timer.unref?.()
    this.waiting.set(code, { timer, go })
  }

  write (code, what, lost) {
    try {
      const data = what()
      if (!data) return
      if (this.mine.has(code)) {
        const { by } = this.read(code) || {}
        if (by && by !== this.id) { this.mine.delete(code); return lost() }
      }
      const path = this.path(code), draft = `${path}.${this.id}`
      writeFileSync(draft, JSON.stringify({ by: this.id, ...data }), { mode: 0o600 })
      renameSync(draft, path) // never half a file
      this.mine.add(code)
    } catch (error) { this.complain(error) }
  }

  /** A room of an earlier process; from now on it belongs to this one. */
  load (code) {
    const data = this.read(code)
    return data && Array.isArray(data.members) && data.members.length ? data : null
  }

  remove (code) {
    const w = this.waiting.get(code)
    if (w) { clearTimeout(w.timer); this.waiting.delete(code) }
    this.mine.delete(code)
    try { rmSync(this.path(code), { force: true }) } catch { /* tidy() tries again */ }
  }

  flush () { for (const { timer, go } of [...this.waiting.values()]) { clearTimeout(timer); go() } }

  tidy (idle) {
    try { for (const f of readdirSync(this.folder)) if (f.includes(END) && !this.mine.has(f.slice(0, -END.length)) && Date.now() - statSync(join(this.folder, f)).mtimeMs > idle) rmSync(join(this.folder, f), { force: true }) } catch { /* next time */ }
  }
}
