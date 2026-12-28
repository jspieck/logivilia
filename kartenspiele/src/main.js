// Start page and routing (#spades, #hearts). Knows nothing about 3D.
import '@fontsource/marcellus/latin-400.css'
import '@fontsource/jost/latin-400.css'
import '@fontsource/jost/latin-500.css'
import './ui/base.css'
import { suitSvg } from './ui/suits.js'
import { cleanCode } from './net/names.js'
import { games } from './games/registry.js'

const app = document.getElementById('app')
let current = null
let visit = 0

function lobby () {
  document.title = 'Kartenspiele'
  app.innerHTML = `
    <main class="lobby">
      <h1>Kartenspiele</h1>
      <p class="lobby-lead">Mit Freunden in einem privaten Raum oder allein gegen den Computer.</p>
      <ul class="lobby-games">
        ${games.map(g => `
          <li>
            <div class="lobby-game ${g.load ? '' : 'is-later'}">
              ${suitSvg(g.suit)}
              <span class="lobby-name">${g.name}</span>
              <span class="lobby-text">${g.text}</span>
              ${g.load
                ? `<span class="lobby-go"><a href="#${g.id}/neu">Mit anderen spielen</a><a href="#${g.id}">Gegen den Computer</a></span>`
                : '<span class="lobby-go">Noch nicht spielbar</span>'}
            </div>
          </li>`).join('')}
      </ul>
    </main>`
}

async function route () {
  const mine = ++visit
  current?.unmount()
  current = null
  const [id, room = null] = location.hash.slice(1).split('/')
  const game = games.find(g => g.load && g.id === id)
  if (!game) return lobby()

  document.title = game.name
  app.innerHTML = '<div class="loading" role="status">Der Tisch wird gedeckt …</div>'
  try {
    const { mount } = await game.load()
    if (mine !== visit) return
    const instance = await mount(app, {
      room: room && (room === 'neu' ? room : cleanCode(room)),
      // Puts the code into the address, so that it can be shared and reloaded.
      setRoom: code => history.replaceState(null, '', `#${id}/${code}`),
      // The code belongs to a room of another game: go to that table instead.
      openRoom: (other, code) => location.replace(`#${other}/${code}`),
      onExit: () => { location.hash = '' }
    })
    if (mine !== visit) return instance.unmount()
    current = instance
  } catch (error) {
    console.error(error)
    if (mine !== visit) return
    app.innerHTML = `
      <div class="loading" role="alert">
        <p>Der 3D-Tisch lässt sich hier nicht anzeigen. Das liegt meist daran, dass WebGL im Browser ausgeschaltet ist.</p>
        <a href="#">Zurück zur Übersicht</a>
      </div>`
  }
}

addEventListener('hashchange', route)
route()
