import { defineConfig } from 'vite'
import { roomsHandler } from './server/rooms.js'

// "build" writes to ./dist. "build:logivilia" writes into the built Logivilia
// site (frontend/dist/minigolf). Run it after the site's own build, because
// that one empties frontend/dist.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [{
    name: 'minigolf-rooms',
    configureServer (server) { server.middlewares.use(roomsHandler()) }
  }],
  server: { port: 8100, strictPort: true },
  build: {
    outDir: mode === 'logivilia' ? '../frontend/dist/minigolf' : 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000
  }
}))
