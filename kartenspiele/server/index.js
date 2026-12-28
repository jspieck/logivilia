// The card games on their own: serves ./dist and the rooms.
//   npm run build && npm start        (PORT, default 8096)
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { roomsHandler } from './rooms.js'

const DIST = fileURLToPath(new URL('../dist', import.meta.url))
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff' }
const PORT = process.env.PORT || 8096
const rooms = roomsHandler()

createServer((req, res) => rooms(req, res, async () => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    const file = normalize(join(DIST, path.endsWith('/') ? `${path}index.html` : path))
    if (!file.startsWith(DIST + sep)) throw new Error('outside')
    const body = await readFile(file)
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' }).end(body)
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found')
  }
})).listen(PORT, () => console.log(`Kartenspiele: http://localhost:${PORT}`))
