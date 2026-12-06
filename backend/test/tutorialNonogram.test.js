// The nonogram tutorial path (audit B1): backend/tutorials/nonogram.json and
// the lessons in frontend/src/tutorials/nonogram.js.
// - every puzzle is valid, has exactly one solution and needs no guessing
//   (line logic alone solves it, so "Tipp" always has a next step);
// - the lessons match the puzzles in order and have German and English texts;
// - each guided step asks only for cells that follow from the lines it
//   highlights, given what the steps before it set, and its `until` waits
//   for exactly those cells; lessons 1-4 are guided to the end.

const { test, describe, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const puzzles = require('../puzzles');
const entries = require('../tutorials/nonogram.json');

const LESSONS_FILE = path.join(__dirname, '..', '..', 'frontend', 'src', 'tutorials', 'nonogram.js');
const UNKNOWN = -1;

let plugin;
let solver;
let content;
before(async () => {
  await puzzles.ready;
  plugin = puzzles.getPlugin('nonogram');
  solver = await import('../../shared/puzzles/nonogramSolver.js');
  // The frontend package is not "type": "module"; load the file as a module
  // from its source (it imports nothing).
  const source = fs.readFileSync(LESSONS_FILE, 'utf8');
  content = (await import('data:text/javascript,' + encodeURIComponent(source))).default;
});

const cluesOf = entry => {
  const { rowClues, columnClues } = plugin.computeClues(entry.data);
  return { rowClues, columnClues };
};

describe('puzzles', () => {
  test('ten lessons, keys in order', () => {
    assert.deepEqual(entries.map(e => e.key), Array.from({ length: 10 }, (_, i) => `nonogram-${String(i + 1).padStart(2, '0')}`));
  });

  for (const entry of entries) {
    test(`${entry.key} is valid, unique and solvable by line logic`, () => {
      assert.equal(plugin.checkData(entry.data), null);
      assert.equal(plugin.checkSolvable(entry.data), null);
      const result = solver.solveNonogram(cluesOf(entry), { limit: 2 });
      assert.equal(result.solutions.length, 1, 'exactly one solution');
      assert.equal(result.technique, 'line', 'no guessing or probing needed');
      assert.deepEqual(result.solutions[0], entry.data.solution);
      assert.equal(entry.data.numColor, entry.data.colors.length - 1);
    });
  }

  test('they get bigger along the path', () => {
    const sizes = entries.map(e => e.data.width * e.data.height);
    assert.equal(sizes[0], 9, 'starts with 3x3');
    assert.ok(sizes[9] >= 15 * 15, 'ends with a mid-size picture');
    assert.ok(entries[8].data.numColor > 1, 'lesson 9 has several colours');
  });
});

describe('lessons', () => {
  const texts = value => (Array.isArray(value) ? value : [value]);
  const hasBoth = text => text && typeof text.de === 'string' && text.de.trim() && typeof text.en === 'string' && text.en.trim();

  test('one lesson per puzzle, same order, texts in German and English', () => {
    assert.equal(content.type, 'nonogram');
    assert.deepEqual(content.lessons.map(l => l.key), entries.map(e => e.key));
    for (const lesson of content.lessons) {
      for (const text of [lesson.title, lesson.technique, lesson.outro, ...texts(lesson.intro), ...(lesson.tip ? [lesson.tip] : []),
        ...lesson.steps.map(s => s.text)]) {
        assert.ok(hasBoth(text), `${lesson.key}: ${JSON.stringify(text)}`);
      }
    }
  });

  test('1-4 are guided to the end, 5-7 partly, 8 and 10 solved alone', () => {
    const guided = content.lessons.map(l => l.steps.filter(s => s.until).length);
    for (let i = 0; i < 7; i++) assert.ok(guided[i] >= 2, `lesson ${i + 1} has guided steps`);
    assert.equal(content.lessons[7].steps.length, 0);
    assert.equal(content.lessons[9].steps.length, 0);
  });

  /** Masks for the solver: unknown = every colour, dot = empty, k = colour k. */
  const maskOf = (value, full) => (value === UNKNOWN ? full : 1 << value);
  const single = mask => mask !== 0 && (mask & (mask - 1)) === 0;
  const valueOf = mask => 31 - Math.clz32(mask);

  /**
   * What line logic on the given rows and columns alone (repeated until
   * nothing changes) decides, starting from the player's cells.
   */
  function deduce (cells, width, height, clues, rows, columns, full) {
    const masks = cells.map(value => maskOf(value, full));
    let changed = true;
    while (changed) {
      changed = false;
      for (const y of rows) {
        const line = masks.slice(y * width, (y + 1) * width);
        const next = solver.solveLine(line, clues.rowClues[y]);
        assert.ok(next, `row ${y} contradicts its clues`);
        next.forEach((mask, x) => {
          if (mask !== masks[y * width + x]) { masks[y * width + x] = mask; changed = true; }
        });
      }
      for (const x of columns) {
        const line = Array.from({ length: height }, (_, y) => masks[y * width + x]);
        const next = solver.solveLine(line, clues.columnClues[x]);
        assert.ok(next, `column ${x} contradicts its clues`);
        next.forEach((mask, y) => {
          if (mask !== masks[y * width + x]) { masks[y * width + x] = mask; changed = true; }
        });
      }
    }
    return masks;
  }

  for (let n = 0; n < 10; n++) {
    test(`lesson ${n + 1}: each step follows from its highlighted lines`, () => {
      const lesson = content.lessons[n];
      const entry = entries[n];
      const { width, height, solution, colors } = entry.data;
      const clues = cluesOf(entry);
      const full = (1 << colors.length) - 1;
      const cells = new Array(width * height).fill(UNKNOWN);
      const state = () => ({ width, height, cells: [...cells] });

      lesson.steps.forEach((step, i) => {
        const where = `step ${i + 1}`;
        const { rows = [], columns = [], cells: look = [], fill = [], dots = [] } = step.highlight || {};
        for (const y of rows) assert.ok(y >= 0 && y < height, `${where}: row ${y}`);
        for (const x of columns) assert.ok(x >= 0 && x < width, `${where}: column ${x}`);
        const targets = [...fill.map(([x, y, colour = 1]) => [x, y, colour]), ...dots.map(([x, y]) => [x, y, 0])];
        for (const [x, y] of [...look, ...targets]) assert.ok(x >= 0 && x < width && y >= 0 && y < height, `${where}: cell ${x},${y}`);
        if (!step.until) {
          assert.equal(targets.length, 0, `${where}: cells to set need an until`);
          return;
        }
        assert.ok(targets.length, `${where}: waits for something`);
        assert.equal(step.until(state()), false, `${where}: not done before the move`);

        const masks = deduce(cells, width, height, clues, rows, columns, full);
        for (const [x, y, value] of targets) {
          const k = y * width + x;
          assert.equal(cells[k], UNKNOWN, `${where}: cell ${x},${y} is still open`);
          assert.equal(solution[y][x], value, `${where}: cell ${x},${y} is ${value} in the solution`);
          assert.ok(single(masks[k]) && valueOf(masks[k]) === value,
            `${where}: cell ${x},${y} follows from rows ${rows} / columns ${columns}`);
        }
        for (const [x, y, value] of targets) cells[y * width + x] = value;
        assert.equal(step.until(state()), true, `${where}: done after the move`);
      });

      const answer = Array.from({ length: height }, (_, y) => cells.slice(y * width, (y + 1) * width).map(v => Math.max(v, 0)));
      if (n < 4) {
        assert.ok(plugin.validate(entry.data, answer), 'the guided steps solve the puzzle');
      }
      // Whatever the steps left open still follows by line logic alone.
      const rest = deduce(cells, width, height, clues, [...Array(height).keys()], [...Array(width).keys()], full);
      rest.forEach((mask, k) => assert.ok(single(mask), `cell ${k} decided`));
    });
  }
});
