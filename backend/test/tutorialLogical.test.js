// The Logikrätsel tutorial path ("Lernen", audit B1): the puzzles in
// backend/tutorials/logical.json and the lessons in
// frontend/src/tutorials/logical.js. Every puzzle has complete formal rules
// and exactly one solution (so "Tipp" can explain each step), the solver's
// hint engine (nextDeduction) needs the technique its lesson teaches, and
// every guided step can be finished with the marks of the solution.

const { test, describe, before } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { register } = require('node:module');
const { pathToFileURL } = require('url');

const puzzles = require('../puzzles');
const entries = require('../tutorials/logical.json');

const ROOT = pathToFileURL(path.join(__dirname, '..', '..') + path.sep).href;

// The lesson file is frontend code: resolve the Vite aliases and read its
// .js files as ES modules.
register('data:text/javascript,' + encodeURIComponent(`
const ROOT = ${JSON.stringify(ROOT)};
export async function resolve (spec, ctx, next) {
  if (spec.startsWith('@/')) return next(ROOT + 'frontend/src/' + spec.slice(2), ctx);
  if (spec.startsWith('@shared/')) return next(ROOT + 'shared/' + spec.slice(8), ctx);
  return next(spec, ctx);
}
export async function load (url, ctx, next) {
  if (url.startsWith(ROOT + 'frontend/src/') && url.endsWith('.js')) {
    const result = await next(url, { ...ctx, format: 'module' });
    return { ...result, format: 'module' };
  }
  return next(url, ctx);
}`));

let plugin;
let solver;
let grid;
let highlight;
let lessons;
before(async () => {
  await puzzles.ready;
  plugin = puzzles.getPlugin('logical');
  solver = await import('../../shared/puzzles/logicalSolver.js');
  grid = await import('../../shared/puzzles/logicalGrid.js');
  highlight = await import(ROOT + 'frontend/src/puzzles/logical/tutorialHighlight.js');
  lessons = (await import(ROOT + 'frontend/src/tutorials/logical.js')).default.lessons;
});

const byKey = key => {
  const entry = entries.find(e => e.key === key);
  assert.ok(entry, key);
  return entry.data;
};
const valueIndex = (data, attr, value) => data.attributes[attr].values.indexOf(value);
/** A fact for nextDeduction from value texts. */
const fact = (data, a, va, b, vb, same) => ({
  a: { attr: a, v: valueIndex(data, a, va) },
  b: { attr: b, v: valueIndex(data, b, vb) },
  same
});
const hasFact = (step, f) => step.facts.some(x =>
  x.same === f.same && ((x.a.attr === f.a.attr && x.a.v === f.a.v && x.b.attr === f.b.attr && x.b.v === f.b.v) ||
    (x.a.attr === f.b.attr && x.a.v === f.b.v && x.b.attr === f.a.attr && x.b.v === f.a.v)));

/** The hint walk from an empty grid: every step nextDeduction gives. */
function walk (data) {
  const facts = [];
  const steps = [];
  for (let i = 0; i < 500; i++) {
    const step = solver.nextDeduction(data, facts);
    if (step.kind === 'none') break;
    steps.push(step);
    facts.push(...step.facts);
  }
  const n = data.attributes.length;
  const m = data.attributes[0].values.length;
  return { steps, complete: facts.length === (n * (n - 1) / 2) * m * m };
}

/** Does value va of category a belong to vb of b in the solution? */
const truth = (data, a, va, b, vb) => data.solution.some(row =>
  row[a] === data.attributes[a].values[va] && row[b] === data.attributes[b].values[vb]);

describe('tutorial logicals', () => {
  test('ten puzzles, keys logical-01 … logical-10, difficulty rising', () => {
    assert.deepEqual(entries.map(e => e.key), Array.from({ length: 10 }, (_, i) => `logical-${String(i + 1).padStart(2, '0')}`));
    entries.forEach((e, i) => {
      assert.ok(e.name.trim(), e.key);
      if (i) assert.ok(e.difficulty >= entries[i - 1].difficulty, e.key);
    });
  });

  for (const entry of entries) {
    test(`${entry.key}: valid, fully formalised, exactly one solution, English complete`, () => {
      const data = entry.data;
      assert.equal(plugin.checkData(data), null);
      assert.equal(plugin.checkSolvable(data), null);
      const covered = new Set(data.rules.map(r => r.clue));
      data.clues.forEach((_, i) => assert.ok(covered.has(i), `clue ${i + 1} has a rule`));
      const result = solver.solveLogical(data, { limit: 2 });
      assert.equal(result.solutions.length, 1);
      assert.deepEqual(result.solutions[0], data.solution);
      const en = data.translations.en;
      assert.ok(en.name && en.description && en.question);
      assert.equal(en.clues.length, data.clues.length);
      assert.ok(en.clues.every(c => c.trim()));
      assert.equal(en.attributes.length, data.attributes.length);
    });
  }

  test('every puzzle can be solved step by step with "Tipp"', () => {
    for (const entry of entries) {
      assert.ok(walk(entry.data).complete, entry.key);
    }
  });
});

describe('the technique of each lesson is what the solver needs', () => {
  const kinds = data => walk(data).steps.map(s => s.kind);

  test('lessons 1-9 need no assumption, lesson 10 does', () => {
    entries.forEach((entry, i) => {
      const used = kinds(entry.data);
      if (i < 9) assert.ok(!used.includes('contradiction'), entry.key);
      else assert.ok(used.includes('contradiction'), entry.key);
    });
  });

  test('1-3: two categories; 3 has only bans, so the yes marks come from the last free cell', () => {
    for (const key of ['logical-01', 'logical-02', 'logical-03']) assert.equal(byKey(key).attributes.length, 2);
    const data = byKey('logical-03');
    assert.ok(data.rules.every(r => r.type === 'notSame'));
    // After clue 2 (three bans for the giraffe) the grid alone gives its yes.
    const facts = ['Fisch', 'Heu', 'Bananen'].map(f => fact(data, 0, 'Giraffe', 1, f, false));
    const step = solver.nextDeduction(data, facts);
    assert.equal(step.kind, 'grid');
    assert.ok(hasFact(step, fact(data, 0, 'Giraffe', 1, 'Blätter', true)));
  });

  test('2: a yes rules out its row and column (grid step)', () => {
    const data = byKey('logical-02');
    const step = solver.nextDeduction(data, [fact(data, 0, 'Mia', 1, 'Erdbeere', true)]);
    assert.equal(step.kind, 'grid');
    assert.equal(step.facts.filter(f => !f.same).length, 6);
  });

  test('4: a yes carries over to the third block', () => {
    const data = byKey('logical-04');
    const step = solver.nextDeduction(data, [fact(data, 0, 'Lena', 1, 'Hund', true), fact(data, 2, 'rot', 1, 'Hund', true)]);
    assert.equal(step.kind, 'grid');
    assert.ok(hasFact(step, fact(data, 0, 'Lena', 2, 'rot', true)));
  });

  test('5: a no carries over across a yes', () => {
    const data = byKey('logical-05');
    const step = solver.nextDeduction(data, [fact(data, 2, 'Marmelade', 1, 'Trommel', true), fact(data, 0, 'Mila', 2, 'Marmelade', false)]);
    assert.equal(step.kind, 'grid');
    assert.ok(hasFact(step, fact(data, 0, 'Mila', 1, 'Trommel', false)));
  });

  // The rules of one clue as a puzzle of their own.
  const only = (data, clue) => ({ ...data, rules: data.rules.filter(r => r.clue === clue) });

  test('6: "older than" rules out the ends', () => {
    const data = byKey('logical-06');
    assert.equal(data.rules[0].type, 'after');
    const step = solver.nextDeduction(only(data, 0), []);
    assert.equal(step.kind, 'clue');
    assert.ok(hasFact(step, fact(data, 0, 'Pia', 1, '7', false)));
    assert.ok(hasFact(step, fact(data, 0, 'Ida', 1, '10', false)));
  });

  test('7: an either-or clue decides once one half is known', () => {
    const data = byKey('logical-07');
    assert.equal(data.rules[0].type, 'eitherOr');
    assert.equal(solver.nextDeduction(only(data, 0), []).kind, 'none');
    const step = solver.nextDeduction(only(data, 0), [fact(data, 0, 'Ben', 2, 'Zug', false)]);
    assert.equal(step.kind, 'clue');
    assert.ok(hasFact(step, fact(data, 0, 'Ben', 1, 'Kino', true)));
  });

  test('8: number-difference clues do work in the walk', () => {
    const data = byKey('logical-08');
    const diffClues = new Set(data.rules.filter(r => r.type === 'differsBy').map(r => r.clue));
    assert.ok(diffClues.size >= 2);
    assert.ok(walk(data).steps.some(s => s.kind === 'clue' && diffClues.has(s.clue)));
  });

  test('9: a clue that says nothing at first decides later; clues are used again', () => {
    const data = byKey('logical-09');
    const apple = data.clues.findIndex(c => c.startsWith('Der Apfelkuchen'));
    assert.equal(solver.nextDeduction(only(data, apple), []).kind, 'none');
    const steps = walk(data).steps;
    assert.ok(steps.some(s => s.kind === 'clue' && s.clue === apple));
    const counts = new Map();
    for (const s of steps) if (s.kind === 'clue') counts.set(s.clue, (counts.get(s.clue) || 0) + 1);
    assert.ok([...counts.values()].some(c => c >= 2));
  });

  test('10: the assumption the lesson names is the one that fails', () => {
    const data = byKey('logical-10');
    assert.equal(data.attributes.length, 4);
    const step = walk(data).steps.find(s => s.kind === 'contradiction');
    assert.ok(hasFact(step, fact(data, 0, 'Dora', 1, 'Sprint', false)));
  });
});

describe('lessons', () => {
  const texts = (lesson) => [lesson.title, lesson.technique, ...lesson.intro, lesson.outro, lesson.tip,
    ...lesson.steps.map(s => s.text)].filter(Boolean);

  test('one lesson per puzzle, in order, texts in German and English', () => {
    assert.deepEqual(lessons.map(l => l.key), entries.map(e => e.key));
    for (const lesson of lessons) {
      for (const text of texts(lesson)) {
        assert.ok(typeof text.de === 'string' && text.de.trim(), lesson.key);
        assert.ok(typeof text.en === 'string' && text.en.trim(), lesson.key);
      }
    }
  });

  test('1-4 fully guided, 5-7 partly, 8-10 solved alone', () => {
    lessons.forEach((lesson, i) => {
      if (i < 4) assert.ok(lesson.steps.length >= 5 && lesson.steps.at(-1).highlight.check, lesson.key);
      else if (i < 7) assert.ok(lesson.steps.length >= 2 && !lesson.steps.some(s => s.highlight?.check), lesson.key);
      else assert.equal(lesson.steps.length, 0, lesson.key);
    });
  });

  test('highlights point at existing clues and grid cells', () => {
    for (const lesson of lessons) {
      const data = byKey(lesson.key);
      const geo = grid.gridGeometry(data.attributes.length, data.attributes[0].values.length);
      for (const step of lesson.steps) {
        const h = step.highlight || {};
        for (const clue of h.clues || []) assert.ok(clue >= 0 && clue < data.clues.length, lesson.key);
        for (const cell of h.cells || []) assert.ok(highlight.pairCell(geo, ...cell), `${lesson.key} ${cell}`);
        for (const [a, b] of h.blocks || []) assert.ok(highlight.pairBlock(geo, a, b), lesson.key);
        for (const [a, v] of h.values || []) assert.ok(a < data.attributes.length && v < geo.m, lesson.key);
      }
    }
  });

  // A player who marks each step's highlighted cells as the solution says
  // (with and without "rule out automatically") finishes every step.
  for (const autoCross of [true, false]) {
    test(`guided steps finish with the solution's marks (auto-cross ${autoCross ? 'on' : 'off'})`, () => {
      for (const lesson of lessons) {
        const data = byKey(lesson.key);
        const n = data.attributes.length;
        const m = data.attributes[0].values.length;
        const geo = grid.gridGeometry(n, m);
        let cells = grid.emptyGrid(geo);
        const state = () => highlight.tutorialState(geo, cells, grid.emptyInputs(geo), data.attributes);
        lesson.steps.forEach((step, i) => {
          if (!step.until || step.highlight?.check) return;
          for (const [a, va, b, vb] of step.highlight.cells || []) {
            const at = highlight.pairCell(geo, a, va, b, vb);
            const value = truth(data, a, va, b, vb) ? grid.YES : grid.NO;
            cells = grid.paintRect(cells, geo, at, at, value, autoCross);
          }
          if (!autoCross && !step.until(state())) {
            // Lesson 2 asks for the crosses of a yes by hand: the cells of
            // the step's value lines that the solution rules out.
            for (const [attr, v] of step.highlight.values || []) {
              for (let a = 0; a < n; a++) {
                for (let w = 0; w < m; w++) {
                  const at = a !== attr && highlight.pairCell(geo, attr, v, a, w);
                  if (at && !truth(data, attr, v, a, w)) cells = grid.paintRect(cells, geo, at, at, grid.NO, false);
                }
              }
            }
          }
          assert.equal(step.until(state()), true, `${lesson.key} step ${i + 1}`);
        });
      }
    });
  }
});
