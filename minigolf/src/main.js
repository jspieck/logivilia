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
import { COURSES } from './courses/courses.js'
import { FIELDS } from './ui/words.js'
import * as sheets from './ui/sheets.js'

const root = document.getElementById('ui')
const store = { get (k) { try { return JSON.parse(localStorage.getItem(`minigolf.${k}`)) } catch { return null } }, set (k, v) { try { localStorage.setItem(`minigolf.${k}`, JSON.stringify(v)) } catch { /* private mode */ } } }

let stage
try {
  await Promise.all(['700 40px "Oleo Script"', '400 40px "Alfa Slab One"', '400 20px Cabin', '600 20px Cabin'].map(f => document.fonts.load(f))).catch(() => {})
  stage = new Stage(document.getElementById('view'), { quality: store.get('quality') || 'auto' })
} catch (error) {
  console.error(error)
  document.body.innerHTML = '<div class="nogl" role="alert"><h1 class="sr">Eingelocht!</h1><p>Die Minigolfbahn lässt sich hier nicht anzeigen. Das liegt meist daran, dass WebGL im Browser ausgeschaltet ist.</p></div>'
  throw error
}
const START = COURSES.findIndex(c => c.id === 'muehle') // the course on the table behind the start screen
stage.setCourse(COURSES[START], START + 1, 'start')
stage.onFrame((dt, now) => { if (!game) stage.time = now / 1000 })
sheets.setPictures(stage.portraits(), stage.fieldPictures(Object.keys(FIELDS)))

let game = null, local = null, connection = null, room = null, visit = 0

// ---- The start screen ------------------------------------------------------------

const table = () => { stage.setPlayers([0, 1, 2, 3]); stage.setCourse(COURSES[START], START + 1, 'start') }
const atStart = () => stage.view === 'start'

/** Changes the view behind a short fade, because the garden is drawn anew. */
async function change (fn) {
  document.body.classList.add('changing')
  await new Promise(resolve => setTimeout(resolve, calm ? 0 : 170))
  fn()
  requestAnimationFrame(() => document.body.classList.remove('changing'))
}

function home () {
  leave()
  document.title = 'Eingelocht! Minigolf auf dem Gartentisch'
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
  if (!atStart()) change(table)
  root.innerHTML = `
    <main class="start">
      <h1 class="sr">Eingelocht!</h1>
      <p>Fünfzig Bahnen aus Holz und Filz, mit Mühle, Sprungfedern und Looping. Allein oder zu viert.</p>
      <div><button class="main" id="solo">Allein spielen</button><button id="multi">Mit anderen spielen</button><button class="link" id="help">So geht’s</button></div>
    </main>`
  document.getElementById('solo').onclick = () => sheets.openSetup({ options: normalize({ ...store.get('solo')?.options, time: 0 }), seat: store.get('solo')?.seat ?? 0, onStart: solo })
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

/** What this person has met already: seen(key) asks, seen(key, true) remembers. */
const seen = (key, now) => { const all = store.get('seen') || {}; if (now && !all[key]) store.set('seen', { ...all, [key]: true }); return Boolean(all[key]) }
const settings = () => ({ push: store.get('push') === true })
const newGame = more => new Game({ stage, root, onMenu: menu, fade: change, seen, settings, onReady: sheets.cardReady, ...more })

function menu () {
  local?.pause(true)
  sheets.openMenu({
    quality: stage.quality,
    level: stage.level,
    push: settings().push,
    card: game?.tour?.length > 1 && game.scores?.some(l => l?.length) ? { scores: game.scores, seats: game.seats, tour: game.tour, me: game.seat } : null,
    room: room && { code: room.code, isHost: room.host === room.you },
    onQuality: q => { store.set('quality', q); stage.setQuality(q); game?.redraw() },
    onPush: v => { store.set('push', v); game?.hint() },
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
  root.innerHTML = ''
  game = newGame({
    send: a => local.send(a),
    onCard: e => sheets.openCard(e, () => { sheets.closeCard(); local.send({ type: 'next' }).catch(() => {}) }),
    onOver: e => sheets.openResult({ ...e, again: { text: 'Noch einmal', run: () => solo(options, seat) }, leave: { text: 'Zum Gartentisch', run: home } })
  })
  local = new LocalGame({ options, seat, name: 'Du', onEvent: e => { if (mine === visit) game.take(e) } })
}

// ---- In a room -------------------------------------------------------------------------

function enter (code, error = '') {
  leave()
  if (!atStart()) change(table)
  root.innerHTML = '<h1 class="sr">Eingelocht!</h1>'
  const token = code && savedToken(code)
  if (token && !error) return connect(code, token)
  sheets.askRoom({
    code,
    name: savedName(),
    error,
    onBack: home,
    onGo: async (name, wanted) => {
      const mine = visit
      const r = wanted ? await joinRoom(wanted, name) : await createRoom(name, normalize(store.get('room'), { room: true }))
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
    if (!atStart()) change(table)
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
        document.title = `Raum ${e.code} · Eingelocht!`
        if (e.playing) return
        if (game && over) return // the last stroke is still running, then comes the result
        if (game) endGame()
        return lobby()
      }
      if (e.type === 'over') over = true
      if (e.type === 'begin' || e.type === 'snapshot') {
        sheets.closeRoom()
        sheets.closeCard()
        sheets.closeResult()
        over = false
        root.innerHTML = ''
        game?.close()
        game = newGame({
          send: a => connection.send(a),
          onCard: c => sheets.openCard(c, () => connection.send({ type: 'next' }).catch(() => {})),
          onOver: o => sheets.openResult({
            ...o,
            again: { text: 'Zurück in den Raum', run: () => { endGame(); if (!room.playing) lobby() } },
            leave: { text: 'Raum verlassen', run: quitRoom }
          })
        })
      }
      if (e.type === 'course') sheets.closeCard()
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

if (new URLSearchParams(location.search).has('debug')) window.__golf = { stage, get game () { return game }, get local () { return local } }
