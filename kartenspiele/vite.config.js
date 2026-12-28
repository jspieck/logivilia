import { defineConfig } from 'vite'
import { roomsHandler } from './server/rooms.js'

// "build" writes to ./dist. "build:logivilia" writes into the built
// Logivilia site (frontend/dist/kartenspiele), which serves it at
// /kartenspiele/index.html. Run it after the site's own build, because that
// one empties frontend/dist.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [{
    name: 'card-rooms',
    configureServer (server) { server.middlewares.use(roomsHandler()) }
  }],
  server: { port: 8095, strictPort: true },
  build: {
    outDir: mode === 'logivilia' ? '../frontend/dist/kartenspiele' : 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 900
  }
}))
