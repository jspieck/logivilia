// The paper sheets over the scene: setup, room, help, menu, result.
import { ANIMALS, PAIR, esc } from './words.js'
import { GOALS, TIMES, LEVEL_NAMES, describe, normalize } from '../core/options.js'
import { NAMES } from '../scene/quality.js'
import { cleanCode, cleanName, CODE_LENGTH } from '../net/names.js'
import { errorText } from '../net/room.js'

let pictures = []
export const setPictures = list => { pictures = list }
export const picture = i => `<img src="${pictures[i]}" alt="" width="240" height="240">`

const choice = (name, legend, list, now) => `
  <fieldset><legend>${legend}</legend><div class="choice">
    ${list.map(([v, text]) => `<label><input type="radio" name="${name}" value="${v}" ${String(v) === String(now) ? 'checked' : ''}><span>${text}</span></label>`).join('')}
  </div></fieldset>`

const rules = (o, solo) => `
  ${choice('goals', 'Tore zum Sieg', GOALS.map(g => [g, g]), o.goals)}
  ${choice('time', 'Zeit zum Planen', TIMES.map(t => [t, t ? `${t} s` : 'Ohne Limit']), o.time)}
  ${choice('level', 'Computer', Object.entries(LEVEL_NAMES), o.level)}
  ${choice('both', solo ? 'Dein Partner' : 'Wer keinen Mitspieler hat', solo ? [[false, 'Führt der Computer'], [true, 'Führst du auch']] : [[false, 'Bekommt den Computer'], [true, 'Führt beide Tiere']], o.both)}`

const read = form => {
  const f = new FormData(form)
  return normalize({ goals: Number(f.get('goals')), time: Number(f.get('time')), level: f.get('level'), both: f.get('both') === 'true' })
}

function sheet (cls = '') {
  const el = document.createElement('dialog')
  el.className = cls
  document.body.append(el)
  // A click beside the sheet closes it where closing is allowed.
  el.addEventListener('click', e => { if (e.target === el && !el.dataset.stay) { const r = el.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) el.close() } })
  el.addEventListener('cancel', e => { if (el.dataset.stay) e.preventDefault() })
  return el
}
const show = el => { if (!el.open) el.showModal(); el.scrollTop = 0 }
const once = (el, map) => { el.onclick = e => { const b = e.target.closest('[data-do]'); if (b) map[b.dataset.do]?.(b) } }

// ---- Help -------------------------------------------------------------------

const help = sheet()
help.setAttribute('aria-label', 'So geht’s')
export function openHelp () {
  help.innerHTML = `
    <h2>So geht’s</h2>
    <p class="lead">Zwei gegen zwei. Alle vier planen gleichzeitig, dann laufen alle auf einmal los.</p>
    <ol class="steps">
      <li><b>Aufziehen:</b> Zieh von deinem Tier aus in die Richtung, in die es laufen soll. Je länger der Pfeil, desto mehr Schwung. Der Kreis zeigt, wie weit das Tier kommt oder wo es zuerst anstößt, die weißen Punkte, wohin der Ball rollt, wenn ihm niemand in die Quere kommt.</li>
      <li><b>Nachbessern:</b> Fass den Pfeil an der Spitze und zieh ihn, wohin du willst. Schwung und Start änderst du mit den Reglern unten.</li>
      <li><b>Absprechen:</b> Den Weg deines Partners siehst du beim Planen. Was die Gegner vorhaben, erfährst du erst beim Loslaufen, und sie von euch auch.</li>
      <li><b>Passen:</b> Ein Tier kann bis zu zwei Sekunden später starten. So läuft es in den Pass des anderen hinein. Ein gefüllter Kreis in seiner Farbe zeigt, wo der Ball bei seinem Start gerade ist.</li>
      <li><b>Über Bande:</b> Der Ball bleibt immer im Spiel und prallt vom Holzrand ab.</li>
    </ol>
    <div class="animals gap">${ANIMALS.map((a, i) => `<button type="button" disabled class="${a.team ? 'blue' : ''}">${picture(i)}<b>${a.name}</b><small>${a.trait}</small></button>`).join('')}</div>
    <p class="gap">Fallen zehn Züge lang keine Tore oder klemmt der Ball, gibt es neuen Anstoß. Dauert ein Spiel sehr lange, gewinnt, wer vorne liegt. Bei Gleichstand entscheidet das nächste Tor.</p>
    <p class="gap">Mit der Tastatur: Pfeiltasten links und rechts drehen, hoch und runter geben Schwung. V verschiebt den Start nach hinten, C wieder nach vorn, W wechselt das Tier, Enter lässt los.</p>
    <div class="ends"><button class="main" data-do="ok">Verstanden</button></div>`
  once(help, { ok: () => help.close() })
  show(help)
}

// ---- Alone against the computer ------------------------------------------------

const setup = sheet()
setup.setAttribute('aria-label', 'Gegen den Computer')
export function openSetup ({ options, seat, onStart }) {
  setup.innerHTML = `
    <form method="dialog">
      <h2>Gegen den Computer</h2>
      <fieldset class="gap"><legend>Dein Tier</legend><div class="animals">
        ${ANIMALS.map((a, i) => `<label class="${a.team ? 'blue' : ''}"><input type="radio" name="seat" value="${i}" ${i === seat ? 'checked' : ''}>${picture(i)}<b>${a.name}</b><small>${a.trait}</small></label>`).join('')}
      </div></fieldset>
      <div class="rows gap">${rules(options, true)}</div>
      <div class="ends"><button class="main">Anstoß</button><button type="button" class="link" data-do="close">Zurück</button></div>
    </form>`
  once(setup, { close: () => setup.close() })
  const form = setup.querySelector('form')
  form.onsubmit = e => { e.preventDefault(); setup.close(); onStart(read(form), Number(new FormData(form).get('seat'))) }
  show(setup)
}

// ---- Rooms ------------------------------------------------------------------------

const roomSheet = sheet()
roomSheet.dataset.stay = '1'
export const closeRoom = () => { if (roomSheet.open) roomSheet.close() }
export const roomError = text => { const p = roomSheet.querySelector('.error'); if (p) { p.textContent = text; p.hidden = !text } }

/** Before one is in a room. onGo(name, code) may reject with an error code; code '' opens a new one. */
export function askRoom ({ code = '', name = '', error = '', onGo, onBack }) {
  roomSheet.setAttribute('aria-label', 'Mit anderen spielen')
  roomSheet.innerHTML = `
    <form>
      <h2>${code ? `Raum ${esc(code)}` : 'Mit anderen spielen'}</h2>
      <p class="lead">${code ? 'Jemand hat dich zu einem Spiel eingeladen.' : 'Für zwei bis vier Leute an verschiedenen Geräten. Freie Tiere übernimmt der Computer.'}</p>
      <label class="field gap">Dein Name<input name="name" maxlength="14" autocomplete="nickname" value="${esc(name)}"></label>
      ${code ? '' : `<div class="gap"><button class="main" value="new">Raum eröffnen</button></div>
        <div class="pair gap"><label class="field">Oder mit einem Code<input name="code" maxlength="${CODE_LENGTH + 2}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><button value="join">Beitreten</button></div>`}
      <p class="error" role="alert" ${error ? '' : 'hidden'}>${esc(error)}</p>
      <div class="ends">${code ? '<button class="main" value="join">Mitspielen</button>' : ''}<button type="button" class="link" data-do="back">Zurück</button></div>
    </form>`
  once(roomSheet, { back: () => { closeRoom(); onBack() } })
  const form = roomSheet.querySelector('form')
  form.onkeydown = e => {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return
    e.preventDefault()
    const join = form.querySelector('[value=join]')
    ;(code || form.elements.code.value ? join : form.querySelector('[value=new]')).click()
  }
  form.onsubmit = async e => {
    e.preventDefault()
    const fresh = e.submitter?.value === 'new'
    const wanted = fresh ? '' : cleanCode(code || form.elements.code.value), who = cleanName(form.elements.name.value)
    if (!who) { roomError(errorText('name')); return form.elements.name.focus() }
    if (!fresh && wanted.length !== CODE_LENGTH) { roomError(`Ein Code hat ${CODE_LENGTH} Zeichen.`); return form.elements.code?.focus() }
    const buttons = [...form.querySelectorAll('button')]
    buttons.forEach(b => { b.disabled = true })
    roomError('')
    try { await onGo(who, wanted) } catch (err) { roomError(errorText(err.message)); buttons.forEach(b => { b.disabled = false }) }
  }
  show(roomSheet)
  form.elements.name.focus()
}

/** The room before the game: who leads which animal. */
export function showRoom (room, { onAct, onLeave }) {
  const isHost = room.host === room.you, at = p => room.members.find(m => m.place === p)
  const seat = i => {
    const m = at(i), mine = m?.id === room.you
    const note = m ? [mine && 'du', m.id === room.host && 'hat eröffnet', !m.online && 'nicht da'].filter(Boolean).join(', ') : ''
    const text = m ? note || (isHost ? 'Platz tauschen' : 'dabei') : 'noch frei'
    return `<button type="button" data-seat="${i}" class="${ANIMALS[i].team ? 'blue' : ''} ${mine ? 'mine' : ''}" ${mine || (m && !isHost) ? 'disabled' : ''}>${picture(i)}<b>${m ? esc(m.name) : ANIMALS[i].name}</b><small>${m ? `${ANIMALS[i].name}, ${text}` : text}</small></button>`
  }
  const focus = roomSheet.contains(document.activeElement) ? document.activeElement.dataset : {}
  const open = roomSheet.querySelector('details')?.open
  roomSheet.setAttribute('aria-label', `Raum ${room.code}`)
  roomSheet.innerHTML = `
    <div class="code"><div><p>Code des Raums</p><b>${esc(room.code)}</b></div><button type="button" data-do="copy">Link kopieren</button></div>
    <h3 class="gap">Wer führt welches Tier?</h3>
    <div class="animals" style="margin-top:8px">${[0, 1, 2, 3].map(seat).join('')}</div>
    ${isHost
      ? `<details class="gap" ${open ? 'open' : ''}><summary>${esc(describe(room.options))} <u>Ändern</u></summary><form class="rows gap">${rules(room.options, false)}</form></details>`
      : `<p class="gap">${esc(describe(room.options))}</p>`}
    <p class="error" role="alert" hidden></p>
    <div class="ends">${isHost ? '<button type="button" class="main" data-do="start">Anstoß</button>' : `<p role="status">${esc(room.members.find(m => m.id === room.host)?.name)} startet das Spiel.</p>`}<button type="button" class="link" data-do="help">So geht’s</button><button type="button" class="link" data-do="leave">Raum verlassen</button></div>`
  roomSheet.onclick = async e => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.dataset.seat) return onAct({ type: 'sit', seat: Number(b.dataset.seat) })
    if (b.dataset.do === 'start') return onAct({ type: 'start' })
    if (b.dataset.do === 'help') return openHelp()
    if (b.dataset.do === 'leave') { closeRoom(); return onLeave() }
    if (b.dataset.do === 'copy') copyLink(b, roomError)
  }
  const form = roomSheet.querySelector('form')
  if (form) form.onchange = () => onAct({ type: 'options', options: read(form) })
  const again = focus.seat ? `[data-seat="${focus.seat}"]` : focus.do ? `[data-do="${focus.do}"]` : null
  if (!roomSheet.open) show(roomSheet)
  if (again) roomSheet.querySelector(again)?.focus()
}

async function copyLink (button, onError) {
  const link = location.origin + location.pathname + location.hash
  try { await navigator.clipboard.writeText(link); button.textContent = 'Link kopiert' } catch { onError(`Kopieren ging nicht. Der Link: ${link}`) }
}

// ---- Menu and result ------------------------------------------------------------------

const menu = sheet()
menu.setAttribute('aria-label', 'Menü')
/** room: { code, isHost } in a room, otherwise null. */
export function openMenu ({ quality, level, room, onQuality, onLeave, onStop, onClose }) {
  menu.innerHTML = `
    <h2>Pause</h2>
    ${room ? `<div class="code gap"><div><p>Code des Raums</p><b>${esc(room.code)}</b></div><button type="button" data-do="copy">Link kopieren</button></div><p>Das Spiel läuft für die anderen weiter.</p><p class="error" hidden></p>` : ''}
    <form class="gap">${choice('quality', `Grafik${quality === 'auto' ? ` (gerade ${NAMES[level].toLowerCase()})` : ''}`, Object.entries(NAMES), quality)}</form>
    <div class="ends">
      <button class="main" data-do="close">Weiterspielen</button>
      <button data-do="help">So geht’s</button>
      ${room?.isHost ? '<button data-do="stop">Spiel für alle beenden</button>' : ''}
      <button class="link" data-do="leave">${room ? 'Raum verlassen' : 'Spiel verlassen'}</button>
    </div>`
  if (room) menu.querySelector('h2').textContent = 'Menü'
  once(menu, {
    close: () => menu.close(), help: openHelp,
    stop: () => { menu.close(); onStop() }, leave: () => { menu.close(); onLeave() },
    copy: b => copyLink(b, t => { const p = menu.querySelector('.error'); p.textContent = t; p.hidden = false })
  })
  menu.querySelector('form').onchange = e => onQuality(e.target.value)
  menu.onclose = onClose
  show(menu)
}

const result = sheet('result')
result.dataset.stay = '1'
export const closeResult = () => { if (result.open) result.close() }
/** again / leave: { text, run }; again is null for guests of a room. */
export function openResult ({ winner, score, myTeam, reason, moves, again, leave }) {
  const title = winner === null ? 'Unentschieden' : winner === myTeam ? 'Gewonnen!' : 'Verloren'
  const text = winner === null
    ? `Nach ${moves} Zügen hat niemand mehr getroffen.`
    : `${PAIR[winner]} gewinnen nach ${moves} Zügen${reason === 'limit' ? ', weil sie vorne liegen' : ''}.`
  result.setAttribute('aria-label', title)
  result.innerHTML = `
    <h2>${title}</h2>
    <div class="final">${picture(0)}<b>${score[0]}</b><span>zu</span><b>${score[1]}</b>${picture(2)}</div>
    <p class="gap">${text}</p>
    <div class="ends">${again ? `<button class="main" data-do="again">${again.text}</button>` : ''}<button class="link" data-do="leave">${leave.text}</button></div>`
  once(result, { again: () => { result.close(); again.run() }, leave: () => { result.close(); leave.run() } })
  show(result)
}
export const closeAll = () => { for (const d of [setup, menu, help, roomSheet, result]) if (d.open) d.close() }
