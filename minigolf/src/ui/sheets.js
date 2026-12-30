// The paper sheets over the scene: setup, room, help, menu, scorecard, result.
import { FIGURES, FIELDS, esc, plural } from './words.js'
import { TOURS, LENGTHS, TURNS, TIMES, FINISHES, LATE, LEVEL_NAMES, describe, normalize } from '../core/options.js'
import { COURSES, SETS } from '../courses/courses.js'
import { NAMES } from '../scene/quality.js'
import { cleanCode, cleanName, CODE_LENGTH } from '../net/names.js'
import { errorText } from '../net/room.js'

let pictures = [], fields = {}
export const setPictures = (list, more) => { pictures = list; fields = more }
export const picture = i => `<img src="${pictures[i]}" alt="" width="240" height="240">`
export const fieldPicture = k => `<img src="${fields[k]}" alt="" width="200" height="200">`

const choice = (name, legend, list, now) => `
  <fieldset><legend>${legend}</legend><div class="choice">
    ${list.map(([v, text]) => `<label><input type="radio" name="${name}" value="${v}" ${String(v) === String(now) ? 'checked' : ''}><span>${text}</span></label>`).join('')}
  </div></fieldset>`

const rules = (o, solo) => `
  <label class="field">Runde<select name="tour">
    ${Object.entries(TOURS).map(([v, t]) => `<option value="${v}" ${v === o.tour ? 'selected' : ''}>${t}</option>`).join('')}
    ${SETS.map((t, k) => `<optgroup label="Nur eine Bahn: ${esc(t.name)}">${t.courses.map((c, i) => `<option value="${c.id}" ${c.id === o.tour ? 'selected' : ''}>${k * 10 + i + 1}. ${esc(c.name)}</option>`).join('')}</optgroup>`).join('')}
  </select></label>
  ${choice('length', 'Länge', Object.entries(LENGTHS), o.length)}
  ${choice('bots', solo ? 'Gegner' : 'Computer auf freien Plätzen', [[0, 'Keine'], [1, '1'], [2, '2'], [3, '3']], o.bots)}
  ${choice('level', 'Computer', Object.entries(LEVEL_NAMES), o.level)}
  ${choice('turns', 'Wer schlägt wann?', Object.entries(TURNS), o.turns)}
  ${choice('bump', 'Kugeln der anderen', [[true, 'Stoßen an'], [false, 'Stören nicht']], o.bump)}
  ${choice('finish', 'Sobald jemand fertig ist, bleiben', FINISHES.map(t => [t, `${t} s`]), o.finish)}
  ${choice('late', 'Wer nicht fertig wird, bekommt das schlechteste Ergebnis', LATE.map(n => [n, `+ ${n}`]), o.late)}
  ${solo ? '' : choice('time', 'Zeit pro Schlag', TIMES.slice(1).map(t => [t, `${t} s`]), o.time)}`

const read = (form, room) => {
  const f = new FormData(form)
  return normalize({ tour: f.get('tour'), length: f.get('length'), turns: f.get('turns'), bump: f.get('bump') === 'true', time: Number(f.get('time') || 0), finish: Number(f.get('finish')), late: Number(f.get('late')), bots: Number(f.get('bots')), level: f.get('level') }, { room })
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
    <p class="lead">Bring die Kugel mit möglichst wenigen Schlägen ins Loch. Wer am Ende insgesamt die wenigsten hat, gewinnt.</p>
    <ol class="steps">
      <li><b>Zielen:</b> Zieh irgendwo auf dem Bild nach hinten, wie bei einer Schleuder. Je weiter, desto kräftiger. Die Punkte zeigen nur den Anfang des Weges.</li>
      <li><b>Schlagen:</b> Lass los. Wenn du es dir anders überlegst, zieh zurück zum Anfang.</li>
      <li><b>Zählen:</b> Par ist die Zahl der Schläge, mit der man gut dabei ist. Nach der Höchstzahl geht es weiter, und ein Schlag mehr wird angeschrieben.</li>
      <li><b>Strafschlag:</b> Landet die Kugel im Wasser oder fliegt sie über den Rand, zählt das einen Schlag extra, und sie kommt an ihren alten Platz zurück.</li>
      <li><b>Anstoßen:</b> Stoßen Kugeln sich an, darfst du andere wegschieben, sogar ins Loch.</li>
      <li><b>Alle zugleich:</b> Auf Wunsch wartet niemand, jeder spielt seine Kugel. Ist der Erste fertig, läuft für die anderen die Zeit. Wer es nicht schafft, bekommt das schlechteste Ergebnis der Bahn und dazu ein paar Schläge.</li>
      <li><b>Umsehen:</b> Dreh die Bahn mit den runden Pfeilen unten rechts, mit gedrückter rechter Maustaste oder mit zwei Fingern.</li>
    </ol>
    <h3 class="gap">Die Felder</h3>
    <ul class="fields">${Object.entries(FIELDS).map(([k, [name, text]]) => `<li>${fieldPicture(k)}<p><b>${name}</b><br>${text}</p></li>`).join('')}</ul>
    <p class="gap">Näher heran kommst du mit dem Knopf unten rechts, dem Mausrad oder zwei Fingern. Mit der Tastatur: Pfeiltasten links und rechts drehen, hoch und runter geben Kraft, mit der Umschalttaste geht es feiner, Enter schlägt, Q und E drehen die Bahn.</p>
    <div class="ends"><button class="main" data-do="ok">Verstanden</button></div>`
  once(help, { ok: () => help.close() })
  show(help)
}

// ---- Alone -------------------------------------------------------------------------

const setup = sheet()
setup.setAttribute('aria-label', 'Allein spielen')
export function openSetup ({ options, seat, onStart }) {
  setup.innerHTML = `
    <form method="dialog">
      <h2>Allein spielen</h2>
      <fieldset class="gap"><legend>Dein Tier</legend><div class="animals">
        ${FIGURES.map((a, i) => `<label style="--c:${a.line || a.main}"><input type="radio" name="seat" value="${i}" ${i === seat ? 'checked' : ''}>${picture(i)}<b>${a.name}</b></label>`).join('')}
      </div></fieldset>
      <div class="rows gap">${rules(options, true)}</div>
      <div class="ends"><button class="main">Los geht’s</button><button type="button" class="link" data-do="close">Zurück</button></div>
    </form>`
  once(setup, { close: () => setup.close() })
  const form = setup.querySelector('form')
  form.onsubmit = e => { e.preventDefault(); setup.close(); onStart(read(form, false), Number(new FormData(form).get('seat'))) }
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
      <p class="lead">${code ? 'Jemand hat dich zu einer Runde Minigolf eingeladen.' : 'Für zwei bis vier Leute an verschiedenen Geräten. Auf Wunsch spielen Computer mit.'}</p>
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

/** The room before the round: who plays which animal. */
export function showRoom (room, { onAct, onLeave }) {
  const isHost = room.host === room.you, at = p => room.members.find(m => m.place === p)
  const seat = i => {
    const m = at(i), mine = m?.id === room.you
    const note = m ? [mine && 'du', m.id === room.host && 'hat eröffnet', !m.online && 'nicht da'].filter(Boolean).join(', ') : ''
    const text = m ? note || (isHost ? 'Platz tauschen' : 'dabei') : 'noch frei'
    return `<button type="button" data-seat="${i}" style="--c:${FIGURES[i].line || FIGURES[i].main}" class="${mine ? 'mine' : ''}" ${mine || (m && !isHost) ? 'disabled' : ''}>${picture(i)}<b>${m ? esc(m.name) : FIGURES[i].name}</b><small>${text}</small></button>`
  }
  const focus = roomSheet.contains(document.activeElement) ? document.activeElement.dataset : {}
  const open = roomSheet.querySelector('details')?.open
  roomSheet.setAttribute('aria-label', `Raum ${room.code}`)
  roomSheet.innerHTML = `
    <div class="code"><div><p>Code des Raums</p><b>${esc(room.code)}</b></div><button type="button" data-do="copy">Link kopieren</button></div>
    <h3 class="gap">Wer spielt welches Tier?</h3>
    <div class="animals" style="margin-top:8px">${[0, 1, 2, 3].map(seat).join('')}</div>
    ${isHost
      ? `<details class="gap" ${open ? 'open' : ''}><summary>${esc(describe(room.options))} <u>Ändern</u></summary><form class="rows gap">${rules(room.options, false)}</form></details>`
      : `<p class="gap">${esc(describe(room.options))}</p>`}
    <p class="error" role="alert" hidden></p>
    <div class="ends">${isHost ? '<button type="button" class="main" data-do="start">Los geht’s</button>' : `<p role="status">${esc(room.members.find(m => m.id === room.host)?.name)} startet die Runde.</p>`}<button type="button" class="link" data-do="help">So geht’s</button><button type="button" class="link" data-do="leave">Raum verlassen</button></div>`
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
  if (form) form.onchange = () => onAct({ type: 'options', options: read(form, true) })
  const again = focus.seat ? `[data-seat="${focus.seat}"]` : focus.do ? `[data-do="${focus.do}"]` : null
  if (!roomSheet.open) show(roomSheet)
  if (again) roomSheet.querySelector(again)?.focus()
}

async function copyLink (button, onError) {
  const link = location.origin + location.pathname + location.hash
  try { await navigator.clipboard.writeText(link); button.textContent = 'Link kopiert' } catch { onError(`Kopieren ging nicht. Der Link: ${link}`) }
}

// ---- Menu ----------------------------------------------------------------------------

const menu = sheet()
menu.setAttribute('aria-label', 'Menü')
/** room: { code, isHost } in a room, otherwise null. card: scores for the scorecard, or null. */
export function openMenu ({ quality, level, push, room, card, onQuality, onPush, onLeave, onStop, onClose }) {
  menu.innerHTML = `
    <h2>${room ? 'Menü' : 'Pause'}</h2>
    ${room ? `<div class="code gap"><div><p>Code des Raums</p><b>${esc(room.code)}</b></div><button type="button" data-do="copy">Link kopieren</button></div><p>Die Runde läuft für die anderen weiter.</p><p class="error" hidden></p>` : ''}
    ${card ? `<div class="gap">${scoreTable(card)}</div>` : ''}
    <form class="rows gap">
      ${choice('push', 'Ziehen beim Zielen', [[false, 'Nach hinten'], [true, 'In Schussrichtung']], push)}
      ${choice('quality', `Grafik${quality === 'auto' ? ` (gerade ${NAMES[level].toLowerCase()})` : ''}`, Object.entries(NAMES), quality)}
    </form>
    <div class="ends">
      <button class="main" data-do="close">Weiterspielen</button>
      <button data-do="help">So geht’s</button>
      ${room?.isHost ? '<button data-do="stop">Runde für alle beenden</button>' : ''}
      <button class="link" data-do="leave">${room ? 'Raum verlassen' : 'Runde verlassen'}</button>
    </div>`
  once(menu, {
    close: () => menu.close(),
    help: openHelp,
    stop: () => { menu.close(); onStop() },
    leave: () => { menu.close(); onLeave() },
    copy: b => copyLink(b, t => { const p = menu.querySelector('.error'); p.textContent = t; p.hidden = false })
  })
  menu.querySelector('form').onchange = e => (e.target.name === 'push' ? onPush(e.target.value === 'true') : onQuality(e.target.value))
  menu.onclose = onClose
  show(menu)
}

// ---- Scorecard and result ----------------------------------------------------------------

/** One row for each course, one column for each player. */
function scoreTable ({ scores, seats, tour, me }) {
  const who = [0, 1, 2, 3].filter(i => seats[i]), done = Math.max(0, ...who.map(i => scores[i].length))
  const sum = l => l.reduce((a, b) => a + b, 0), par = sum(tour.slice(0, done).map(n => COURSES[n].par))
  const name = i => (i === me ? 'Du' : seats[i].computer ? FIGURES[i].name : seats[i].name)
  const cell = (v, n) => { const c = COURSES[n]; return v === undefined ? '<td></td>' : `<td class="${v < c.par ? 'under' : v > c.par ? 'over' : ''}">${v}</td>` }
  return `<table class="scores">
    <thead><tr><th scope="col">Bahn</th><th scope="col">Par</th>${who.map(i => `<th scope="col" style="--c:${FIGURES[i].line || FIGURES[i].main}">${picture(i)}<span>${esc(name(i))}</span></th>`).join('')}</tr></thead>
    <tbody>${tour.map((n, k) => `<tr class="${k === done - 1 ? 'now' : ''}"><th scope="row">${n + 1}. ${esc(COURSES[n].name)}</th><td>${COURSES[n].par}</td>${who.map(i => cell(scores[i][k], n)).join('')}</tr>`).join('')}</tbody>
    <tfoot><tr><th scope="row">Gesamt</th><td>${par || ''}</td>${who.map(i => `<td>${sum(scores[i]) || ''}</td>`).join('')}</tr></tfoot>
  </table>`
}

/** Everyone at once: who did not make it in time, and what that costs. */
function lateNote ({ late, seats, me, scores, extra }) {
  if (!late?.length) return ''
  const names = late.map(i => (i === me ? 'du' : seats[i].computer ? FIGURES[i].name : seats[i].name)), list = names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names.at(-1)}` : names[0]
  return `<p class="lead">Nicht rechtzeitig fertig: ${esc(list)}. Dafür gibt es das schlechteste Ergebnis plus ${extra}.</p>`
}

const card = sheet('card')
card.dataset.stay = '1'
export const closeCard = () => { if (card.open) card.close() }
export function openCard (e, onNext) {
  card.setAttribute('aria-label', 'Zwischenstand')
  card.innerHTML = `<h2>Zwischenstand</h2>${lateNote(e)}<div class="gap">${scoreTable(e)}</div><div class="ends">${e.me >= 0 ? '<button class="main" data-do="next">Nächste Bahn</button>' : ''}<p role="status"></p></div>`
  once(card, { next: b => { b.disabled = true; card.querySelector('[role=status]').textContent = 'Warten auf die anderen …'; onNext() } })
  show(card)
  cardReady(e.ready)
}
export function cardReady (ready) {
  const n = ready.filter(Boolean).length, b = card.querySelector('.main')
  if (b?.disabled && n) card.querySelector('[role=status]').textContent = 'Warten auf die anderen …'
}

const result = sheet('result')
result.dataset.stay = '1'
export const closeResult = () => { if (result.open) result.close() }
/** again / leave: { text, run } */
export function openResult ({ winners, total, seats, me, again, leave, ...e }) {
  const alone = seats.filter(Boolean).length === 1, won = winners.includes(me), name = i => (i === me ? 'du' : seats[i].computer ? (i === 3 ? 'der Frosch' : `der ${FIGURES[i].name}`) : seats[i].name)
  const par = e.tour.reduce((s, n) => s + COURSES[n].par, 0), diff = total[me] - par
  const title = alone ? 'Geschafft!' : won ? (winners.length > 1 ? 'Gleichstand!' : 'Gewonnen!') : 'Runde vorbei'
  const names = winners.map(name), list = names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names.at(-1)}` : names[0]
  const text = alone ? `${plural(total[me])}, ${diff === 0 ? 'genau Par' : `${Math.abs(diff)} ${diff < 0 ? 'unter' : 'über'} Par`}.`
    : winners.length > 1 ? `${list[0].toUpperCase()}${list.slice(1)} liegen mit je ${plural(total[winners[0]])}n gleichauf.`.replace('Schlagn', 'Schlag')
      : won ? `Du hast nur ${plural(total[me])} gebraucht.` : `${list[0].toUpperCase()}${list.slice(1)} gewinnt mit ${plural(total[winners[0]])}${total[winners[0]] === 1 ? '' : 'n'}.`
  result.setAttribute('aria-label', title)
  result.innerHTML = `
    <h2>${title}</h2>
    <div class="final">${winners.map(picture).join('')}</div>
    <p>${esc(text)}</p>
    ${lateNote({ ...e, seats, me })}
    <div class="gap">${scoreTable({ ...e, seats, me })}</div>
    <div class="ends">${again ? `<button class="main" data-do="again">${again.text}</button>` : ''}<button class="link" data-do="leave">${leave.text}</button></div>`
  once(result, { again: () => { result.close(); again.run() }, leave: () => { result.close(); leave.run() } })
  show(result)
}
export const closeAll = () => { for (const d of [setup, menu, help, roomSheet, card, result]) if (d.open) d.close() }
