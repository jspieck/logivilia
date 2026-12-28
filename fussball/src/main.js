// Start screen and the way into a game: alone, or in a room (#neu, #CODE); #allein opens the setup.
import '@fontsource/oleo-script/latin-700.css'
import '@fontsource/alfa-slab-one/latin-400.css'
import '@fontsource/cabin/latin-400.css'
import '@fontsource/cabin/latin-600.css'
import './ui/style.css'
import { Stage, calm } from './scene/stage.js'
import { Game } from './game.js'
import { LocalGame } from './net/local.js'
import { RoomConnection, createRoom, joinRoom, savedName, saveName, savedToken, saveToken, errorText } from './net/room.js'
import { cleanCode } from './net/names.js'
import { normalize } from './core/options.js'
import { kickoff } from './core/sim.js'
import * as sheets from './ui/sheets.js'

const root = document.getElementById('ui')
const store = { get (k) { try { return JSON.parse(localStorage.getItem(`fussball.${k}`)) } catch { return null } }, set (k, v) { try { localStorage.setItem(`fussball.${k}`, JSON.stringify(v)) } catch { /* private mode */ } } }

let stage
try {
  await Promise.all(['700 40px "Oleo Script"', '400 40px "Alfa Slab One"', '400 20px Cabin', '600 20px Cabin'].map(f => document.fonts.load(f))).catch(() => {})
  stage = new Stage(document.getElementById('view'), { quality: store.get('quality') || 'auto' })
} catch (error) {
  console.error(error)
  document.body.innerHTML = '<div class="nogl" role="alert"><h1 class="sr">Aufgezogen!</h1><p>Das Spielfeld lässt sich hier nicht anzeigen. Das liegt meist daran, dass WebGL im Browser ausgeschaltet ist.</p></div>'
  throw error
}
sheets.setPictures(stage.portraits())

let game = null, local = null, connection = null, room = null, visit = 0

// ---- The start screen ------------------------------------------------------------

/** Two pairs, turned towards whoever opens the suitcase. */
function lineUp () {
  const s = kickoff(), tall = stage.tall
  const at = tall ? [[5, 13, 0.1], [-8, 6, 0.35], [9, -3, -0.2], [-4, -9, 0.2]] : [[-9, 5, 0.3], [-19, 0, 0.55], [19, 2, -0.55], [9, -4, -0.3]]
  const put = (o, [x, z]) => { o.x = tall ? -z : x; o.y = tall ? x : z }
  s.men.forEach((m, i) => { put(m, at[i]); m.a = at[i][2] - (tall ? Math.PI / 2 : 0) })
  put(s.ball, tall ? [-2, 12] : [1, 7])
  return s
}
stage.onFrame(dt => { if (!game) stage.pose(lineUp(), dt) })

/** Changes the view behind a short fade, because the attic is drawn anew. */
async function change (fn) {
  document.body.classList.add('changing')
  await new Promise(resolve => setTimeout(resolve, calm ? 0 : 170))
  fn()
  requestAnimationFrame(() => document.body.classList.remove('changing'))
}

function home () {
  leave()
  document.title = 'Aufgezogen! Blechfußball für vier'
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
  if (stage.view !== 'start' || stage.side) change(() => { stage.setScore([0, 0]); stage.setView('start', 0) })
  root.innerHTML = `
    <main class="start">
      <h1 class="sr">Aufgezogen!</h1>
      <p>Fußball mit aufziehbaren Blechtieren, zwei gegen zwei. Alle planen gleichzeitig, dann laufen alle auf einmal los.</p>
      <div><button class="main" id="solo">Gegen den Computer</button><button id="multi">Mit anderen spielen</button><button class="link" id="help">So geht’s</button></div>
    </main>`
  document.getElementById('solo').onclick = () => sheets.openSetup({ options: normalize({ time: 0, ...store.get('solo')?.options }), seat: store.get('solo')?.seat ?? 0, onStart: solo })
  document.getElementById('multi').onclick = () => { location.hash = '#neu' }
  document.getElementById('help').onclick = sheets.openHelp
}

function leave () {
  visit++
  sheets.closeAll()
  game?.close()
  local?.close()
  connection?.close()
  game = local = connection = room = null
}

const isNew = () => { const first = !store.get('played'); store.set('played', true); return first }

function menu () {
  local?.pause(true)
  sheets.openMenu({
    quality: stage.quality,
    level: stage.level,
    room: room && { code: room.code, isHost: room.host === room.you },
    onQuality: q => { store.set('quality', q); stage.setQuality(q); game?.redraw() },
    onStop: () => connection.send({ type: 'stop' }).catch(() => {}),
    onLeave: room ? quitRoom : home,
    onClose: () => local?.pause(false)
  })
}

// ---- Alone ---------------------------------------------------------------------------

function solo (options, seat) {
  store.set('solo', { options, seat })
  leave()
  const mine = visit
  change(() => {
    if (mine !== visit) return
    root.innerHTML = ''
    game = new Game({
      stage, root, onMenu: menu, firstTime: isNew(),
      send: a => local.send(a),
      onOver: (e, myTeam) => sheets.openResult({ ...e, myTeam, again: { text: 'Revanche', run: () => solo(options, seat) }, leave: { text: 'Zum Koffer', run: home } })
    })
    local = new LocalGame({ options, seat, name: 'Du', onEvent: e => { if (mine === visit) game.take(e) } })
  })
}

// ---- In a room -------------------------------------------------------------------------

function enter (code, error = '') {
  leave()
  if (stage.view !== 'start') change(() => stage.setView('start', 0))
  root.innerHTML = '<h1 class="sr">Aufgezogen!</h1>'
  const token = code && savedToken(code)
  if (token && !error) return connect(code, token)
  sheets.askRoom({
    code,
    name: savedName(),
    error,
    onBack: home,
    onGo: async (name, wanted) => {
      const mine = visit
      const r = wanted ? await joinRoom(wanted, name) : await createRoom(name, normalize(store.get('room')))
      if (mine !== visit) return
      saveName(name)
      saveToken(r.code, r.token)
      history.replaceState(null, '', `#${r.code}`)
      connect(r.code, r.token)
    }
  })
}

function connect (code, token) {
  const mine = visit
  let over = false
  const act = action => connection.send(action).catch(e => sheets.roomError(errorText(e.message)))
  const lobby = () => sheets.showRoom(room, { onAct: a => { if (a.type === 'options') store.set('room', a.options); act(a) }, onLeave: quitRoom })
  const endGame = () => {
    over = false
    game?.close()
    game = null
    if (stage.view !== 'start') change(() => { stage.setScore([0, 0]); stage.setView('start', 0) })
  }
  connection = new RoomConnection({
    code,
    token,
    onState: state => {
      if (mine !== visit) return
      if (state === 'gone') { saveToken(code, null); return enter(code, errorText('no-room')) }
      game?.setLost(state === 'lost')
    },
    onEvent: e => {
      if (mine !== visit) return
      if (e.type === 'room') {
        room = e
        document.title = `Raum ${e.code} · Aufgezogen!`
        if (e.playing) return
        if (game && over) return // the last move is still running, then comes the result
        if (game) endGame()
        return lobby()
      }
      if (e.type === 'over') over = true
      if (e.type === 'snapshot') {
        sheets.closeRoom()
        sheets.closeResult()
        over = false
        if (!game) {
          game = new Game({
            stage, root, onMenu: menu, firstTime: isNew(),
            send: a => connection.send(a),
            onOver: (o, myTeam) => sheets.openResult({
              ...o, myTeam,
              again: { text: 'Zurück in den Raum', run: () => { endGame(); if (!room.playing) lobby() } },
              leave: { text: 'Raum verlassen', run: quitRoom }
            })
          })
        }
      }
      game?.take(e)
    }
  })
}

function quitRoom () {
  if (room) { connection?.send({ type: 'leave' }).catch(() => {}); saveToken(room.code, null) }
  home()
}

function route () {
  const wanted = location.hash.slice(1)
  if (!wanted) return home()
  if (wanted === 'allein') { home(); return document.getElementById('solo').click() }
  if (wanted === 'neu') return enter('')
  const code = cleanCode(wanted)
  if (room && room.code === code) return
  code ? enter(code) : home()
}
addEventListener('hashchange', route)
route()

if (new URLSearchParams(location.search).has('debug')) window.__spiel = { stage, get game () { return game }, get local () { return local } }
