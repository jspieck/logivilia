// Prototype player for a story-mode case. Reads the case data from backend/story/s1-01-zug/*.json
// and plays it: scenes with hotspots, dialog with typewriter text, clue cards,
// the Fallakte, two real Kopfnuss blocks (answer, spot) and stubs for the rest.
'use strict';

const AVATARS = '../../../../frontend/src/assets/';
const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

let C, S, P, K; // case, script, puzzles, clues
const st = {
  scene: null, solved: new Set(), cards: [], stamped: new Set(), lupen: 0,
  found: new Set(), kiki: false, arrived: new Set(), events: new Set(), busy: 0
};

const puzzle = id => P.find(p => p.id === id);
const clue = id => K.find(c => c.id === id);
const sceneOf = id => C.scenes.find(s => s.id === id);
const allSolved = ids => (ids || []).every(id => st.solved.has(id));
const met = req => !req || (allSolved(req.solved) && (req.cards || []).every(c => st.cards.includes(c)));

// ------------------------------------------------------------------ dialog
let advance = null;
function waitClick () { return new Promise(resolve => { advance = resolve; }); }

function say (step) {
  const ch = C.characters[step.who];
  const dlg = $('dlg'); const txt = $('txt');
  $('porImg').src = AVATARS + ch.avatar + '.svg';
  $('por').className = 'por m-' + step.mood;
  $('mood').textContent = step.mood;
  $('who').textContent = ch.name;
  dlg.classList.remove('off', 'done');
  dlg.classList.add('pop');
  requestAnimationFrame(() => requestAnimationFrame(() => dlg.classList.remove('pop')));
  const full = step.text;
  let i = 0; let timer = null;
  const finish = () => { clearInterval(timer); txt.textContent = full; dlg.classList.add('done'); };
  if (still) finish();
  else {
    txt.textContent = '';
    timer = setInterval(() => { i += 1; txt.textContent = full.slice(0, i); if (i >= full.length) finish(); }, 24);
  }
  return new Promise(resolve => {
    advance = () => {
      if (!dlg.classList.contains('done')) { finish(); return; }
      advance = null; resolve();
    };
  });
}
$('dlg').addEventListener('click', () => advance && advance());
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && advance && !$('dlg').classList.contains('off')) { e.preventDefault(); advance(); }
});

async function play (steps) {
  st.busy += 1;
  for (const step of steps || []) {
    if (!step.do) { await say(step); continue; }
    $('dlg').classList.add('off');
    switch (step.do) {
      case 'card': await showCard(step.card, false); break;
      case 'stamp': await showCard(step.card, true); break;
      case 'openAkte': openAkte(true); break;
      case 'closeAkte': openAkte(false); break;
      case 'lupe': st.lupen += 1; bump('lupen'); break;
      case 'kiki': st.kiki = true; break;
      case 'scene': await goScene(step.scene, true); break;
      case 'colour': $('app').classList.remove('grey'); $('app').classList.add('colour'); await pause(1800); break;
      case 'letter': await showLetter(S.letters[step.letter]); break;
      case 'solved': showSolved(); break;
    }
    updateBar();
  }
  $('dlg').classList.add('off');
  st.busy -= 1;
}
const pause = ms => new Promise(r => setTimeout(r, still ? 0 : ms));

// ------------------------------------------------------------------ cards
function cardHtml (c, mini) {
  const out = st.stamped.has(c.id);
  // A false lead looks like a Hinweis until it is refuted.
  const label = c.kind === 'notiz' ? 'Notiz' : c.kind === 'wende' ? 'Wende' : out ? 'Falsche Fährte' : 'Hinweis';
  const cls = `${mini ? 'mini' : 'cardBig'} k-${c.kind}${out ? ' out' : ''}`;
  return `<div class="${cls}"><div class="chead"><span>${label}</span><span>${c.id}</span></div>` +
    `<div class="cbody"><h3>${c.title}</h3><p>${c.text}</p>` +
    (out ? `<div class="reb"><b>Widerlegt:</b> ${c.rebuttal.text}</div>` : '') +
    `</div>${out ? '<span class="stampMark">WIDERLEGT</span>' : ''}</div>`;
}
async function showCard (id, stamp) {
  const c = clue(id);
  if (stamp) st.stamped.add(id); else if (!st.cards.includes(id)) st.cards.push(id);
  const ov = $('cardOverlay');
  $('cardBig').outerHTML = cardHtml(c, false).replace('class="cardBig', 'id="cardBig" class="cardBig in');
  ov.classList.remove('off');
  await new Promise(r => { $('cardOk').onclick = r; });
  const big = $('cardBig');
  big.classList.remove('in'); big.classList.add('fly');
  await pause(450);
  ov.classList.add('off');
  bump('akteBtn');
  renderAkte();
}
function bump (id) { const el = $(id); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

// ------------------------------------------------------------------ akte
function openAkte (open) { $('akte').classList.toggle('off', !open); if (open) renderAkte(); }
$('akteBtn').onclick = () => openAkte($('akte').classList.contains('off'));
function renderAkte () {
  const final = P.find(p => p.final);
  const ready = met(final.requires) && !st.solved.has(final.id);
  $('akte').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><h2>Fallakte</h2>` +
    `<button type="button" class="btn light" id="akteClose">Schließen</button></div>` +
    `<p style="margin:4px 0 0;color:var(--soft)">Pflicht-Rätsel: ${P.filter(p => p.required && st.solved.has(p.id)).length} von ${P.filter(p => p.required).length} · Lupen: ${st.lupen} · Kiki: ${st.kiki ? 'gefunden' : '–'}</p>` +
    `<div class="agrid">${st.cards.map(id => cardHtml(clue(id), true)).join('') || '<p>Noch keine Karten.</p>'}</div>` +
    `<div style="margin-top:14px"><button type="button" class="btn" id="solveBtn" ${ready ? '' : 'disabled'}>Fall lösen</button></div>`;
  $('akteClose').onclick = () => openAkte(false);
  $('solveBtn').onclick = async () => { openAkte(false); if (final.before) await play(S.dialogs[final.before]); startPuzzle(final); };
}

// ------------------------------------------------------------------ scenes
const BG = {
  gleis: '<rect width="1600" height="1000" fill="#1c1c4a"/><rect width="1600" height="380" fill="#262664"/><rect y="600" width="1600" height="400" fill="#3a3a6a"/><rect y="600" width="1600" height="12" fill="#f2b544" opacity=".7"/><rect x="990" y="220" width="610" height="380" rx="22" fill="#4a4a7a"/><g fill="#2a2a55"><rect x="1040" y="270" width="110" height="100" rx="10"/><rect x="1190" y="270" width="110" height="100" rx="10"/><rect x="1340" y="270" width="110" height="100" rx="10"/></g><rect x="480" y="50" width="420" height="120" rx="12" fill="#0f0f2e"/><rect x="0" y="240" width="140" height="360" fill="#0f0f2e"/><rect x="16" y="260" width="108" height="340" fill="#f2b544" opacity=".3"/><path d="M760 200 L600 600 L900 600Z" fill="#f2b544" opacity=".1"/><rect x="660" y="560" width="190" height="130" rx="14" fill="#8b5a2b"/><rect x="220" y="560" width="300" height="20" rx="6" fill="#8b5a2b"/><rect x="190" y="300" width="110" height="120" rx="8" fill="#e4572e"/>',
  wartesaal: '<rect width="1600" height="1000" fill="#5a3d24"/><rect y="760" width="1600" height="240" fill="#3d2816"/><rect x="0" y="0" width="1600" height="60" fill="#3d2816"/><rect x="220" y="400" width="200" height="200" fill="#f3efe2"/><rect x="460" y="300" width="80" height="100" fill="#fffdf8"/><rect x="1080" y="220" width="330" height="520" fill="#7a5532"/><g fill="#a77a4a"><rect x="1100" y="240" width="140" height="110"/><rect x="1260" y="240" width="130" height="110"/><rect x="1100" y="370" width="290" height="110"/><rect x="1100" y="500" width="130" height="220"/></g><rect x="830" y="360" width="150" height="340" rx="10" fill="#262664"/><rect x="480" y="640" width="110" height="140" fill="#9a9ab0"/><rect x="700" y="60" width="180" height="40" fill="#3d2816"/>',
  vorplatz: '<rect width="1600" height="1000" fill="#262664"/><rect y="640" width="1600" height="360" fill="#8a7a5a"/><rect x="40" y="240" width="380" height="420" fill="#7957d5"/><rect x="80" y="320" width="300" height="200" fill="#f2b544"/><rect x="880" y="100" width="300" height="300" fill="#3a3a5a"/><rect x="950" y="230" width="80" height="80" fill="#1c1c3a"/><rect x="1170" y="280" width="380" height="400" rx="30" fill="#e4572e"/><path d="M1260 330 L1360 330 L1310 430Z" fill="#f2b544"/><rect x="780" y="200" width="12" height="460" fill="#0f0f2e"/><circle cx="786" cy="200" r="22" fill="#f2b544"/><rect x="600" y="620" width="70" height="70" rx="8" fill="#3fa34d"/>',
  zug: '<rect width="1600" height="1000" fill="#20203f"/><rect y="0" width="1600" height="190" fill="#2a2a55"/><rect x="300" y="60" width="700" height="100" fill="#3a3a6a"/><g fill="#7957d5"><rect x="100" y="420" width="260" height="380" rx="24"/><rect x="520" y="420" width="260" height="380" rx="24"/><rect x="880" y="420" width="260" height="380" rx="24"/></g><rect x="620" y="280" width="160" height="120" fill="#fffdf8" opacity=".9"/><path d="M1300 0 L900 1000 L1600 1000 L1600 0Z" fill="#f2b544" opacity=".06"/>',
  morgen: '<rect width="1600" height="1000" fill="#fbd3c4"/><circle cx="1200" cy="300" r="110" fill="#f2b544"/><rect y="600" width="1600" height="400" fill="#cfe6b8"/><rect y="600" width="1600" height="12" fill="#f2b544"/><rect x="990" y="220" width="610" height="380" rx="22" fill="#7957d5"/><rect x="660" y="560" width="190" height="130" rx="14" fill="#8b5a2b"/>'
};
const ICON = {
  lupe: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="10" cy="10" r="6" fill="none" stroke="#f2b544" stroke-width="3"/><path d="M15 15l6 6" stroke="#f2b544" stroke-width="3"/></svg>',
  kiki: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M3 20 L6 6 L11 13 L13 13 L18 6 L21 20Z" fill="#f2b544"/></svg>'
};

async function goScene (id, silentArrive) {
  st.scene = id;
  const sc = sceneOf(id);
  $('where').textContent = `${sc.title} · ${sc.time}`;
  renderScene();
  if (!st.arrived.has(id)) {
    st.arrived.add(id);
    if (sc.arrive) await play(S.dialogs[sc.arrive]);
  }
  if (!silentArrive) await runEvents();
}
function renderScene () {
  const sc = sceneOf(st.scene);
  let html = `<svg class="bg" viewBox="0 0 1600 1000" preserveAspectRatio="none" aria-hidden="true">${BG[sc.id] || ''}</svg>` +
    `<div class="ph">Platzhalter: ${sc.placeholder}</div>`;
  for (const h of sc.hotspots) {
    const hidden = h.kind === 'lupe' || h.kind === 'kiki';
    if (hidden && st.found.has(sc.id + '/' + h.id)) continue;
    const locked = !met(h.requires);
    if (locked && h.invisibleUntilUnlocked) continue;
    const p = h.puzzle && puzzle(h.puzzle);
    const done = p && st.solved.has(p.id);
    const [x, y, w, hh] = h.rect;
    const tag = hidden ? ICON[h.kind] : `${h.label}${p ? `<br><small>${done ? '✓ gelöst' : p.required ? 'Rätsel' : 'Kür'}</small>` : ''}`;
    html += `<button type="button" class="hs${hidden ? ' hidden' : ''}${locked ? ' locked' : ''}" data-id="${h.id}" ` +
      `style="left:${x}%;top:${y}%;width:${w}%;height:${hh}%" aria-label="${h.label}">` +
      `<span class="box">${tag}</span>${hidden ? '' : `<span class="lbl">${h.label}</span>`}</button>`;
  }
  $('scene').innerHTML = html;
  for (const b of $('scene').querySelectorAll('.hs')) b.onclick = () => onHotspot(sc.hotspots.find(h => h.id === b.dataset.id));
  updateBar();
}
async function onHotspot (h) {
  if (st.busy) return;
  const key = st.scene + '/' + h.id;
  if (h.kind === 'lupe' || h.kind === 'kiki') {
    st.found.add(key);
    if (h.kind === 'lupe') { st.lupen += 1; bump('lupen'); }
    renderScene();
    await play(S.dialogs[h.dialog]);
    return;
  }
  if (!met(h.requires)) { await play(S.dialogs[h.blockedDialog] || [{ who: 'ignaz', mood: 'normal', text: 'Hier kommen wir noch nicht weiter.' }]); return; }
  if (h.kind === 'exit') { await goScene(h.to); return; }
  if (h.dialog === 'help') { await play(S.dialogs[helpDialog()]); return; }
  if (h.dialog) { await play(S.dialogs[h.dialog]); return; }
  if (h.puzzle) {
    const p = puzzle(h.puzzle);
    if (st.solved.has(p.id)) { await play([{ who: 'ignaz', mood: 'froh', text: 'Das haben wir schon erledigt, Lehrling.' }]); return; }
    if (!met(p.requires)) { await play(S.dialogs[p.blockedDialog] || [{ who: 'ignaz', mood: 'normal', text: 'Dafür ist es noch zu früh.' }]); return; }
    if (p.before) await play(S.dialogs[p.before]);
    startPuzzle(p);
  }
}
function helpDialog () {
  for (const rule of S.helpByState) {
    const w = rule.when;
    if (w.notSolved && allSolved(w.notSolved)) continue;
    if (w.wendeReady === false && met(puzzle('r11').requires)) continue;
    return rule.dialog;
  }
}
async function runEvents () {
  const sc = sceneOf(st.scene);
  for (const [i, ev] of (sc.events || []).entries()) {
    const k = sc.id + '#' + i;
    if (st.events.has(k) || !met(ev.when)) continue;
    st.events.add(k);
    await play(S.dialogs[ev.dialog]);
  }
}
function updateBar () {
  $('lupen').textContent = `Lupen: ${st.lupen}`;
  $('akteBtn').textContent = `Fallakte · ${st.cards.length} ${st.cards.length === 1 ? 'Karte' : 'Karten'}`;
}

// ------------------------------------------------------------------ puzzles
function startPuzzle (p) {
  const box = $('puzzle');
  const kind = p.type === 'nut' ? { answer: 'Antwort eingeben', spot: 'Im Bild suchen', arrange: 'Legen und Drehen', slide: 'Verschieben', matches: 'Streichhölzer' }[p.engine] : { nonogram: 'Nonogramm', linelog: 'Linelog', logical: 'Logical' }[p.type];
  const head = `<span class="tag">${p.type === 'nut' ? 'Kopfnuss · ' : ''}${kind}</span><h2>Rätsel ${p.no} · ${p.title}</h2><p style="margin:2px 0 0;color:var(--soft)">${'★'.repeat(p.difficulty)} · ${p.required ? 'Pflicht' : 'Kür'}</p>`;
  let body = '';
  if (p.engine === 'answer') body = answerUi(p);
  else if (p.engine === 'spot') body = spotUi(p);
  else body = stubUi(p);
  box.innerHTML = `<div class="pz">${head}${body}<div class="row"><button type="button" class="btn light" id="pzBack">Zurück zur Szene</button></div></div>`;
  box.classList.remove('off');
  $('pzBack').onclick = () => box.classList.add('off');
  if (p.engine === 'answer') wireAnswer(p);
  else if (p.engine === 'spot') wireSpot(p);
  else $('stubDone').onclick = () => solved(p);
}
async function solved (p) {
  st.solved.add(p.id);
  $('puzzle').classList.add('off');
  renderScene();
  if (p.after) await play(S.dialogs[p.after]);
  renderScene();
  await runEvents();
}
function hintUi (p) {
  return `<div id="hints"></div><button type="button" class="btn light" id="hintBtn" style="margin-top:10px;font-size:16px">Tipp ansehen · 1 Lupe</button>`;
}
function wireHints (p) {
  let n = 0;
  const hints = p.data.hints || [];
  $('hintBtn').onclick = () => {
    if (n >= hints.length) return;
    if (st.lupen < 1) { $('hints').insertAdjacentHTML('beforeend', '<div class="hint">Keine Lupe mehr. Such in den Szenen nach versteckten Lupen!</div>'); return; }
    st.lupen -= 1; updateBar();
    $('hints').insertAdjacentHTML('beforeend', `<div class="hint"><b>Tipp ${n + 1}:</b> ${hints[n]}</div>`);
    n += 1;
    if (n >= hints.length) $('hintBtn').disabled = true;
  };
}
function answerUi (p) {
  const d = p.data;
  const table = d.table ? `<table><thead><tr>${d.table.head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${d.table.rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '';
  const input = d.input === 'choice'
    ? d.options.map(o => `<button type="button" class="btn light opt" data-v="${o}">Uhr ${o}</button>`).join('')
    : `<div><label for="ans" style="display:block;font-weight:600;font-size:15px">Deine Antwort</label><input id="ans" type="text" inputmode="${d.input === 'number' ? 'numeric' : 'text'}" placeholder="${d.input === 'time' ? 'hh:mm' : ''}" autocomplete="off"></div><button type="button" class="btn" id="check">Prüfen</button>`;
  return `<p style="margin:12px 0 0">${d.intro || ''}</p>${table}${d.rule ? `<p><i>${d.rule}</i></p>` : ''}<h3 style="font-size:22px;margin-top:8px">${d.question}</h3><div class="row">${input}</div><div class="msg" id="msg"></div>${hintUi(p)}`;
}
function wireAnswer (p) {
  const d = p.data;
  const norm = v => String(v).trim().replace('.', ':').replace(/^0(\d:)/, '$1').toLowerCase();
  const test = v => {
    if (norm(v) === norm(d.answer)) { $('msg').textContent = 'Richtig!'; setTimeout(() => solved(p), still ? 0 : 500); } else $('msg').textContent = 'Noch nicht. Versuch es noch einmal.';
  };
  if (d.input === 'choice') for (const b of document.querySelectorAll('.opt')) b.onclick = () => test(b.dataset.v);
  else { $('check').onclick = () => test($('ans').value); $('ans').onkeydown = e => { if (e.key === 'Enter') test($('ans').value); }; $('ans').focus(); }
  wireHints(p);
}
function spotUi (p) {
  // Placeholder close-up; the targets' rects (percent) are where the art puts the details.
  return `<p style="margin:12px 0 0">${p.data.task} <b id="spotCount">0 von ${p.data.targets.length}</b></p>
  <div class="spot" id="spot"><svg viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true">
  <rect width="160" height="90" fill="#3a3a6a"/><rect y="62" width="160" height="28" fill="#4a4a7a"/>
  <rect x="40" y="26" width="80" height="44" rx="5" fill="#8b5a2b"/><rect x="66" y="18" width="28" height="10" rx="4" fill="none" stroke="#6a4320" stroke-width="3"/>
  <rect x="71" y="31" width="18" height="9" rx="2" fill="#c6c6d4"/><g fill="#1d1d4a" font-size="5"><text x="73" y="37.5">3 7 1</text></g>
  <g fill="#e4572e"><ellipse cx="55" cy="25" rx="4" ry="2"/><ellipse cx="80" cy="22" rx="3" ry="2"/><ellipse cx="100" cy="24" rx="4" ry="2"/><ellipse cx="62" cy="76" rx="3" ry="2"/><ellipse cx="96" cy="78" rx="3" ry="2"/></g>
  <rect x="124" y="44" width="36" height="5" fill="#8b5a2b"/><g fill="#8fbfe9" opacity=".8"><ellipse cx="135" cy="58" rx="7" ry="2"/><ellipse cx="150" cy="62" rx="5" ry="1.5"/><circle cx="130" cy="43" r="1.5"/><circle cx="146" cy="42" r="1.5"/></g>
  </svg></div><ul id="spotList" style="margin:8px 0 0;padding-left:20px"></ul>${hintUi(p)}`;
}
function wireSpot (p) {
  const found = new Set();
  $('spot').onclick = e => {
    const r = $('spot').getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * 100; const y = (e.clientY - r.top) / r.height * 100;
    const t = p.data.targets.find(t => !found.has(t.id) && x >= t.rect[0] && x <= t.rect[0] + t.rect[2] && y >= t.rect[1] && y <= t.rect[1] + t.rect[3]);
    if (!t) return;
    found.add(t.id);
    $('spot').insertAdjacentHTML('beforeend', `<span class="found" style="left:${t.rect[0]}%;top:${t.rect[1]}%;width:${t.rect[2]}%;height:${t.rect[3]}%"></span>`);
    $('spotList').insertAdjacentHTML('beforeend', `<li>${t.label}</li>`);
    $('spotCount').textContent = `${found.size} von ${p.data.targets.length}`;
    if (found.size === p.data.targets.length) setTimeout(() => solved(p), still ? 0 : 700);
  };
  wireHints(p);
}
function stubUi (p) {
  let what = '';
  if (p.type === 'nonogram' || p.type === 'linelog') what = `${p.size.join('×')}, Motiv: ${p.motif}. Gitter folgt.`;
  else if (p.type === 'logical') {
    const d = p.data;
    what = `${d.description}<br><b>${d.question}</b><ol>${p.clueCards.map((id, i) => `<li>${d.clues[i]} <small>(Karte ${id})</small></li>`).join('')}</ol>`;
  } else {
    const d = p.data;
    what = `${d.task || ''} ${d.start ? `Gelegt: <b>${d.start}</b>` : ''} ${d.result ? `<br>Ergebnis: ${d.result.join(' · ')}` : ''}`;
  }
  return `<p style="margin:12px 0 0">${what}</p><p style="color:var(--soft)">Im Prototyp ist dieser Baustein noch ein Platzhalter.</p><div class="row"><button type="button" class="btn" id="stubDone">Als gelöst markieren</button></div>`;
}

// ------------------------------------------------------------------ letter, solved
async function showLetter (l) {
  const box = $('puzzle');
  box.innerHTML = `<div class="letter"><p>${l.salutation}</p>${l.paragraphs.map(t => `<p>${t}</p>`).join('')}<p style="text-align:right">${l.signature}</p></div><button type="button" class="btn gold" id="letterOk">Brief einstecken</button>`;
  box.classList.remove('off');
  await new Promise(r => { $('letterOk').onclick = r; });
  box.classList.add('off');
}
function showSolved () {
  const r = C.rewards;
  const n = st.solved.size;
  const stars = [st.cards && true, ['gleis/lupe', 'wartesaal/lupe', 'vorplatz/lupe', 'zug/lupe'].every(k => st.found.has(k)), st.kiki];
  const xp = r.caseXp + r.perPuzzleXp * n + 20 * stars.slice(1).filter(Boolean).length;
  const box = $('puzzle');
  box.innerHTML = `<div class="pz" style="text-align:center"><h2 style="font-size:38px">${C.solvedScreen.title}</h2><p>${C.solvedScreen.text}</p>` +
    `<p>Alle Lupen: ${stars[1] ? '★' : '☆'} · Kiki: ${stars[2] ? '★' : '☆'} · Fallakte ohne Tipp: im Prototyp nicht gezählt</p>` +
    `<p style="font:800 30px 'Baloo 2',sans-serif;color:var(--navy)">+${xp} XP</p><p>${r.profileQuote.text} <small>(${C.characters[r.profileQuote.character].name})</small></p>` +
    `<div class="row" style="justify-content:center"><button type="button" class="btn" onclick="location.reload()">Noch einmal</button></div></div>`;
  box.classList.remove('off');
}

// ------------------------------------------------------------------ start
$('showHs').onchange = e => $('stage').classList.toggle('showAll', e.target.checked);
Promise.all(['case', 'script', 'puzzles', 'clues'].map(n => fetch(`../../../../backend/story/s1-01-zug/${n}.json`).then(r => r.json())))
  .then(([c, s, p, k]) => {
    C = c; S = s; P = p; K = k;
    st.lupen = C.lupenStart || 0;
    $('app').classList.add('grey');
    goScene(C.start);
  })
  .catch(err => { $('scene').innerHTML = `<p style="color:#fff;padding:20px">Fall konnte nicht geladen werden (${err.message}). Bitte über einen kleinen Webserver öffnen, siehe Kommentar in index.html.</p>`; });
