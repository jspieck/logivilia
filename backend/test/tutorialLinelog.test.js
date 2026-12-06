// The linelog tutorial path (backend/tutorials/linelog.json and
// frontend/src/tutorials/linelog.js): every puzzle is valid and has one
// picture, the techniques a lesson teaches are enough to solve it, and every
// guided step asks for a move that is forced at that point.

const { test, describe, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const entries = require('../tutorials/linelog.json');
const LESSONS_FILE = path.join(__dirname, '..', '..', 'frontend', 'src', 'tutorials', 'linelog.js');

let plugin, content, joined;
before(async () => {
  plugin = (await import('../../shared/puzzles/linelog.js')).default;
  // The frontend package is not "type": "module"; the file has no imports,
  // so it loads as a data URL.
  const source = fs.readFileSync(LESSONS_FILE, 'utf8');
  const lessons = await import('data:text/javascript,' + encodeURIComponent(source));
  content = lessons.default;
  joined = lessons.joined;
});

// ---------------------------------------------------------------------------
// A solver that only uses the techniques of the path, in three levels:
//   straight: a number whose only partner in reach (colour, distance,
//             chessboard parity) is exactly number - 1 steps away and has a
//             single shortest route (lessons 1-2)
//   route:    a number with a single possible route given the lines so far
//             (corridors, dead ends, parity, long lines last; lessons 3-8, 10)
//   room:     also drops a route that leaves another number without any
//             route to its partner (lesson 9)
// ---------------------------------------------------------------------------

const LEVELS = ['straight', 'route', 'room'];
const key = (x, y) => `${x},${y}`;

function boardOf (data) {
  const info = data.information.map(row => row.map(Number));
  const colors = info.map((row, y) => row.map((n, x) => (n ? data.solution[y][x] : 0)));
  return { width: data.width, height: data.height, info, colors };
}

/** Partners of number s in reach: same number and colour, distance and parity fit. */
function partnersOf (board, connected, [sx, sy]) {
  const n = board.info[sy][sx];
  const list = [];
  board.info.forEach((row, y) => row.forEach((m, x) => {
    if ((x === sx && y === sy) || m !== n || board.colors[y][x] !== board.colors[sy][sx] || connected.has(key(x, y))) return;
    const d = Math.abs(x - sx) + Math.abs(y - sy);
    if (d <= n - 1 && (n - 1 - d) % 2 === 0) list.push([x, y]);
  }));
  return list;
}

/** Every route (list of [x, y]) from number s to a free partner, at most `cap`. */
function routes (board, occupied, connected, s, cap = 5000) {
  const { width, height, info } = board;
  const n = info[s[1]][s[0]];
  const partners = partnersOf(board, connected, s);
  const found = [];
  if (!partners.length) return found;
  const route = [s];
  const on = new Set([key(...s)]);
  const reach = (x, y) => Math.min(...partners.map(([px, py]) => Math.abs(px - x) + Math.abs(py - y)));
  const walk = (x, y, remaining) => {
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (found.length >= cap) return;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (remaining === 1) {
        if (partners.some(([px, py]) => px === nx && py === ny)) found.push([...route, [nx, ny]]);
        continue;
      }
      if (info[ny][nx] !== 0 || occupied.has(key(nx, ny)) || on.has(key(nx, ny)) || reach(nx, ny) > remaining - 1) continue;
      route.push([nx, ny]);
      on.add(key(nx, ny));
      walk(nx, ny, remaining - 1);
      route.pop();
      on.delete(key(nx, ny));
    }
  };
  walk(s[0], s[1], n - 1);
  return found;
}

const openNumbers = (board, connected) => {
  const list = [];
  board.info.forEach((row, y) => row.forEach((n, x) => { if (n > 1 && !connected.has(key(x, y))) list.push([x, y]); }));
  return list;
};

function makeState () {
  const occupied = new Set();
  const connected = new Set();
  const placed = [];
  const place = route => {
    route.forEach(([x, y]) => occupied.add(key(x, y)));
    connected.add(key(...route[0]));
    connected.add(key(...route[route.length - 1]));
    placed.push(route);
  };
  return { occupied, connected, placed, place };
}

/** Solves with the techniques up to `level`; returns the routes or null if stuck. */
function solveWith (board, level) {
  const max = LEVELS.indexOf(level);
  const state = makeState();
  for (;;) {
    const open = openNumbers(board, state.connected);
    if (!open.length) return state.placed;
    let move = null;
    for (const s of open) {
      const list = routes(board, state.occupied, state.connected, s);
      if (list.length !== 1) continue;
      const end = list[0][list[0].length - 1];
      const distance = Math.abs(end[0] - s[0]) + Math.abs(end[1] - s[1]);
      if (max === 0 && (partnersOf(board, state.connected, s).length !== 1 || distance !== list[0].length - 1)) continue;
      move = list[0];
      break;
    }
    if (!move && max >= 2) {
      for (const s of open) {
        const list = routes(board, state.occupied, state.connected, s, 200);
        if (list.length < 2 || list.length >= 200) continue;
        const fitting = list.filter(route => {
          const occupied = new Set(state.occupied);
          route.forEach(([x, y]) => occupied.add(key(x, y)));
          const connected = new Set(state.connected);
          connected.add(key(...route[0]));
          connected.add(key(...route[route.length - 1]));
          return openNumbers(board, connected).every(o => routes(board, occupied, connected, o, 1).length > 0);
        });
        if (fitting.length === 1) { move = fitting[0]; break; }
      }
    }
    if (!move) return null;
    state.place(move);
  }
}

/** The picture the routes draw (stored encoding), with the 1s. */
function pictureOf (board, placed) {
  const grid = board.info.map((row, y) => row.map((n, x) => (n === 1 ? board.colors[y][x] : 0)));
  for (const route of placed) {
    const colour = board.colors[route[0][1]][route[0][0]];
    route.forEach(([x, y]) => { grid[y][x] = colour; });
  }
  return grid;
}

// What each lesson teaches (see the lesson texts).
const LEVEL_OF = {
  'linelog-01': 'straight',
  'linelog-02': 'straight',
  'linelog-03': 'route',
  'linelog-04': 'route',
  'linelog-05': 'route',
  'linelog-06': 'route',
  'linelog-07': 'route',
  'linelog-08': 'route',
  'linelog-09': 'room',
  'linelog-10': 'route'
};

describe('linelog tutorial puzzles', () => {
  test('ten puzzles, keys in order, matching the lessons', () => {
    assert.deepEqual(entries.map(e => e.key), Array.from({ length: 10 }, (_, i) => `linelog-${String(i + 1).padStart(2, '0')}`));
    assert.deepEqual(content.lessons.map(l => l.key), entries.map(e => e.key));
    assert.equal(content.type, 'linelog');
  });

  for (const entry of entries) {
    test(`${entry.key} is valid and has one picture`, () => {
      assert.equal(plugin.checkData(entry.data), null);
      assert.equal(plugin.checkSolvable(entry.data), null);
      assert.ok(entry.difficulty >= 1 && entry.difficulty <= 5);
    });

    test(`${entry.key}: the lesson's techniques solve it`, () => {
      const board = boardOf(entry.data);
      const level = LEVEL_OF[entry.key];
      const placed = solveWith(board, level);
      assert.ok(placed, `not solvable with "${level}"`);
      assert.deepEqual(pictureOf(board, placed), entry.data.solution.map(row => row.map(Number)));
      const easier = LEVELS[LEVELS.indexOf(level) - 1];
      if (easier && level === 'room') {
        // The lesson about leaving room really needs it.
        assert.equal(solveWith(board, easier), null, `already solvable with "${easier}"`);
      }
    });
  }
});

describe('linelog lessons', () => {
  const sameCell = (a, b) => a[0] === b[0] && a[1] === b[1];

  test('texts in German and English', () => {
    const texts = [content.title, content.summary];
    for (const lesson of content.lessons) {
      texts.push(lesson.title, lesson.technique, lesson.outro, ...lesson.intro, ...(lesson.tip ? [lesson.tip] : []));
      lesson.steps.forEach(step => texts.push(step.text));
    }
    for (const text of texts) {
      assert.ok(typeof text === 'object' && text.de && text.en, JSON.stringify(text));
    }
  });

  test('lessons 1-4 fully guided, 5-7 partly, 8-10 alone', () => {
    content.lessons.forEach((lesson, i) => {
      if (i < 7) assert.ok(lesson.steps.some(step => step.until), `${lesson.key} has guided steps`);
      else assert.deepEqual(lesson.steps, [], `${lesson.key} is solved alone`);
    });
  });

  for (const [index, entry] of entries.entries()) {
    test(`${entry.key}: highlights fit the grid, every guided move is forced`, () => {
      const lesson = content.lessons[index];
      const board = boardOf(entry.data);
      const inGrid = c => Array.isArray(c) && c[0] >= 0 && c[1] >= 0 && c[0] < board.width && c[1] < board.height;
      const state = makeState();
      // The board's reported state, built from the moves so far.
      const reported = () => ({
        width: board.width,
        height: board.height,
        total: openNumbers(board, new Set()).length / 2,
        paths: state.placed.map(cells => ({ color: board.colors[cells[0][1]][cells[0][0]], length: cells.length, cells, complete: true }))
      });
      for (const step of lesson.steps) {
        const mark = step.highlight || {};
        for (const field of ['cells', 'path', 'blocked']) {
          (mark[field] || []).forEach(c => assert.ok(inGrid(c), `${field} ${c} outside the grid`));
        }
        (mark.blocked || []).forEach(([x, y]) => assert.equal(entry.data.solution[y][x], 0, `blocked ${x},${y} is coloured`));
        if (!step.until) continue;
        assert.ok(step.until.pairs, 'guided steps use joined()');
        assert.equal(step.until(reported()), false, 'step is done before the move');
        for (const [a, b] of step.until.pairs) {
          const list = routes(board, state.occupied, state.connected, a);
          assert.equal(list.length, 1, `${a} -> ${b}: ${list.length} routes`);
          assert.ok(sameCell(list[0][list[0].length - 1], b), `${a} does not end on ${b}`);
          if (mark.path && mark.path.length && sameCell(mark.path[0], a)) {
            assert.deepEqual(mark.path, list[0], 'the drawn route is the forced one');
          }
          state.place(list[0]);
        }
        assert.equal(step.until(reported()), true, 'step is done after the move');
      }
    });
  }

  test('joined() accepts a path drawn either way round, only when complete', () => {
    const until = joined([[0, 0], [2, 0]]);
    const cells = [[0, 0], [1, 0], [2, 0]];
    assert.equal(until({ paths: [{ cells, complete: true }] }), true);
    assert.equal(until({ paths: [{ cells: [...cells].reverse(), complete: true }] }), true);
    assert.equal(until({ paths: [{ cells, complete: false }] }), false);
    assert.equal(until({ paths: [] }), false);
  });
});
