// Kopfnüsse of the story mode (puzzle type 'nut'): answer checking on the
// server, so the answers never reach the browser. See utils/story.js.
//
// One function per engine; each takes the riddle (from puzzles.json) and the
// player's answer and returns { solved, ...extra }. The shapes of `answer`:
//   answer   { value }                       number, choice or "hh:mm"
//   spot     { points: [[x, y], ...] }       clicks in percent of the picture;
//                                            returns the targets they hit
//   arrange  { [pieceId]: { at: [col, row], rot } }   every piece placed
//   slide    { moves: [[pieceId, dx, dy], ...] }       replayed from the start
//   matches  { sticks: [[slot, ...], ...] }  lit slots per position
// publicNut() strips what would give the answer away.

// --- answer --------------------------------------------------------------

/** "9:05", "09.05", "905" → "9:05"; other text trimmed and lower-cased. */
function normalizeAnswer (value, input) {
  const text = String(value ?? '').trim().toLowerCase();
  if (input === 'time') {
    const m = text.replace(/\s*uhr$/, '').match(/^(\d{1,2})\s*[:.,h ]?\s*(\d{2})$/);
    return m ? `${Number(m[1])}:${m[2]}` : text;
  }
  if (input === 'number') {
    return /^-?\d+$/.test(text) ? String(Number(text)) : text;
  }
  return text;
}

function checkAnswer (data, answer) {
  const given = normalizeAnswer(answer && answer.value, data.input);
  return { solved: given !== '' && given === normalizeAnswer(data.answer, data.input) };
}

// --- spot ----------------------------------------------------------------

const inRect = ([x, y], [rx, ry, rw, rh]) => x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;

function checkSpot (data, answer) {
  const points = Array.isArray(answer && answer.points) ? answer.points.slice(0, 50) : [];
  const hits = [];
  for (const point of points) {
    if (!Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite)) continue;
    const target = data.targets.find(t => inRect(point, t.rect) && !hits.some(h => h.id === t.id));
    if (target) hits.push({ id: target.id, label: target.label, rect: target.rect });
  }
  return { solved: hits.length === data.targets.length, hits };
}

// --- arrange -------------------------------------------------------------

function checkArrange (data, answer) {
  if (!answer || typeof answer !== 'object') return { solved: false };
  const solved = data.pieces.every(piece => {
    const placed = answer[piece.id];
    if (!placed || !Array.isArray(placed.at)) return false;
    const rot = ((Number(placed.rot) % 360) + 360) % 360;
    return placed.at[0] === piece.home[0] && placed.at[1] === piece.home[1] && rot === 0;
  });
  return { solved };
}

// --- slide ---------------------------------------------------------------

const cellsOf = p => {
  const out = [];
  for (let i = 0; i < p.w; i++) for (let j = 0; j < p.h; j++) out.push([p.x + i, p.y + j]);
  return out;
};

/**
 * Replays `moves` on the start position; null if one is not allowed
 * (crates only along their length, nothing through other pieces or walls).
 */
function replaySlide (data, moves) {
  const [width, height] = data.grid;
  const pieces = data.pieces.map(p => ({ ...p }));
  for (const move of moves) {
    if (!Array.isArray(move) || move.length !== 3) return null;
    const [id, dx, dy] = move;
    const piece = pieces.find(p => p.id === id);
    if (!piece || !Number.isInteger(dx) || !Number.isInteger(dy) || (dx && dy) || (!dx && !dy)) return null;
    if (piece.kind !== 'box' && ((piece.w > 1 && dy) || (piece.h > 1 && dx))) return null;
    const step = [Math.sign(dx), Math.sign(dy)];
    for (let s = 0; s < Math.abs(dx + dy); s++) {
      piece.x += step[0];
      piece.y += step[1];
      const blocked = cellsOf(piece).some(([x, y]) => x < 0 || y < 0 || x >= width || y >= height ||
        pieces.some(other => other !== piece && cellsOf(other).some(([ox, oy]) => ox === x && oy === y)));
      if (blocked) return null;
    }
  }
  return pieces;
}

function checkSlide (data, answer) {
  const moves = Array.isArray(answer && answer.moves) ? answer.moves : [];
  if (moves.length > 500) return { solved: false };
  const pieces = replaySlide(data, moves);
  const box = pieces && pieces.find(p => p.kind === 'box');
  const [width] = data.grid;
  const exitX = data.exit.side === 'right' ? width - 1 : 0;
  return { solved: Boolean(box && box.x === exitX && box.y === data.exit.row) };
}

// --- matches -------------------------------------------------------------

// Seven-segment digits: a top, b top right, c bottom right, d bottom,
// e bottom left, f top left, g middle.
const DIGITS = {
  0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg'
};
const SLOTS = { digit: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], op: ['h', 'v'], eq: ['t', 'u'] };
const key = list => [...list].sort().join('');
const DIGIT_OF = Object.fromEntries(Object.entries(DIGITS).map(([d, segs]) => [key(segs), d]));

/** Lit slots per position for an equation like "6+4=4". */
function sticksOf (text, layout) {
  return [...text].map((ch, i) => {
    if (layout[i] === 'digit') return [...DIGITS[ch]];
    if (layout[i] === 'op') return ch === '+' ? ['h', 'v'] : ch === '-' ? ['h'] : [];
    return ch === '=' ? ['t', 'u'] : [];
  });
}

/** The equation the sticks show ("0+4=4"), or null when a position is no symbol. */
function readSticks (sticks, layout) {
  let text = '';
  for (let i = 0; i < layout.length; i++) {
    const lit = key(sticks[i] || []);
    if (layout[i] === 'digit') {
      if (!(lit in DIGIT_OF)) return null;
      text += DIGIT_OF[lit];
    } else if (layout[i] === 'op') {
      if (lit === 'hv') text += '+';
      else if (lit === 'h') text += '-';
      else return null;
    } else {
      if (lit !== 'tu') return null;
      text += '=';
    }
  }
  return text;
}

/** Is "a+b=c" / "a-b=c" (single digits, one operator) arithmetically true? */
function isTrue (text) {
  const m = text && text.match(/^(\d)([+-])(\d)=(\d)$/);
  if (!m) return false;
  const [, a, op, b, c] = m;
  return (op === '+' ? Number(a) + Number(b) : Number(a) - Number(b)) === Number(c);
}

function checkMatches (data, answer) {
  const layout = data.layout;
  const sticks = answer && Array.isArray(answer.sticks) ? answer.sticks : null;
  if (!sticks || sticks.length !== layout.length ||
      !sticks.every((list, i) => Array.isArray(list) && list.every(s => SLOTS[layout[i]].includes(s)) && new Set(list).size === list.length)) {
    return { solved: false };
  }
  const start = sticksOf(data.start, layout);
  let removed = 0;
  let added = 0;
  layout.forEach((_, i) => {
    removed += start[i].filter(s => !sticks[i].includes(s)).length;
    added += sticks[i].filter(s => !start[i].includes(s)).length;
  });
  const moves = data.moves || 1;
  if (removed !== added || removed < 1 || removed > moves) return { solved: false };
  const equation = readSticks(sticks, layout);
  return { solved: isTrue(equation), equation };
}

// --- dispatch --------------------------------------------------------------

const ENGINES = { answer: checkAnswer, spot: checkSpot, arrange: checkArrange, slide: checkSlide, matches: checkMatches };

/** Checks a Kopfnuss answer: { solved, ...engine extras }. */
function checkNut (riddle, answer) {
  const check = ENGINES[riddle.engine];
  if (!check) return { solved: false };
  return check(riddle.data, answer);
}

/** A Kopfnuss as the browser gets it: without answers. */
function publicNut (riddle) {
  const data = { ...riddle.data };
  delete data.answer;
  delete data.answers;
  delete data.explanation;
  delete data.solution;
  if (riddle.engine === 'spot') {
    data.targetCount = data.targets.length;
    delete data.targets;
  }
  if (riddle.engine === 'arrange') {
    // The pieces go into a tray in a fixed shuffle; where they belong stays here.
    const order = [...data.pieces];
    order.push(order.shift());
    data.pieces = order.reverse().map(({ home, ...piece }) => piece);
  }
  if (riddle.engine === 'matches') {
    data.sticks = sticksOf(data.start, data.layout);
  }
  return data;
}

/** The explanation shown once a Kopfnuss is solved (if it has one). */
const explanationOf = riddle => (riddle.data && riddle.data.explanation) || null;

module.exports = { checkNut, publicNut, explanationOf, normalizeAnswer, readSticks, sticksOf, replaySlide, SLOTS, DIGITS };
