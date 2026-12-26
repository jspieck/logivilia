// Blocklog (shared/puzzles/blocklog*.js): solver, generator, plugin, player
// help and the seed puzzles.

const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const puzzles = require('../puzzles');
const seed = require('../seed/blocklogs.json');

let plugin;
let solver;
let play;
before(async () => {
  await puzzles.ready;
  plugin = puzzles.getPlugin('blocklog');
  solver = await import('../../shared/puzzles/blocklogSolver.js');
  play = await import('../../shared/puzzles/blocklogPlay.js');
});

// 4x3: a 2x2 black square in the top left, the rest background.
const small = () => ({
  width: 4,
  height: 3,
  numColor: 1,
  colors: ['#000000', '#FFFFFF'],
  information: [
    [4, 0, 2, 0],
    [0, 0, 0, 0],
    [0, 4, 0, 0]
  ],
  solution: [
    [1, 1, 0, 0],
    [1, 1, 0, 0],
    [0, 0, 0, 0]
  ]
});

test('checkData wants the numbers to add up to the grid', () => {
  // 4 + 2 + 4 = 10 of 12 cells
  assert.match(plugin.checkData(small()), /add up/);
  assert.match(plugin.checkData({ ...small(), width: 0 }), /width/);
});

test('the solver tells unique from ambiguous', () => {
  // Two 2s on the diagonal of a 2x2 grid: both across or both down.
  const square = { width: 2, height: 2, numColor: 1, colors: ['#000000', '#FFFFFF'], information: [[2, 0], [0, 2]], solution: [[0, 0], [0, 0]] };
  assert.equal(solver.solveBlocklog(square).status, 'ambiguous');
  assert.equal(plugin.checkSolvable(square).code, 'PUZZLE_NOT_UNIQUE');

  // The generator's numbers for a picture: unique, and logic alone solves them.
  const data = small();
  const { information } = solver.generateBlocklog(data.solution, { seed: 3 });
  const unique = { ...data, information };
  assert.equal(plugin.checkData(unique), null);
  const solved = solver.solveBlocklog(unique);
  assert.equal(solved.status, 'unique');
  assert.equal(solved.logicalOnly, true);
  assert.equal(plugin.checkSolvable(unique), null);
});

test('numbers whose only layout paints another picture are invalid', () => {
  // The 2 must cover both cells, but the picture has only the left one black.
  const data = { width: 2, height: 1, numColor: 1, colors: ['#000000', '#FFFFFF'], information: [[2, 0]], solution: [[1, 0]] };
  assert.equal(plugin.checkSolvable(data).code, 'PUZZLE_INVALID');
  // Two 1s paint that picture fine.
  assert.equal(plugin.checkSolvable({ ...data, information: [[1, 1]], solution: [[1, 1]] }), null);
  // A 2 next to a 1 at the edge: only one way; squeezed in, none.
  assert.equal(solver.solveBlocklog({ width: 3, height: 1, information: [[2, 0, 1]] }).status, 'unique');
  assert.equal(solver.solveBlocklog({ width: 3, height: 1, information: [[0, 2, 1]] }).status, 'unique');
  assert.equal(solver.solveBlocklog({ width: 3, height: 1, information: [[1, 2, 0]] }).status, 'unique');
  assert.equal(solver.solveBlocklog({ width: 3, height: 1, information: [[2, 1, 0]] }).status, 'none');
});

test('the generator makes logic-solvable numbers for every seed nonogram picture', async () => {
  const nonograms = require('../seed/nonograms.json').slice(0, 60);
  for (const p of nonograms) {
    const solution = p.solution.slice(0, p.height).map(row => row.slice(0, p.width).map(Number));
    const { information } = solver.generateBlocklog(solution, { seed: 11 });
    const result = solver.solveBlocklog({ width: p.width, height: p.height, information });
    assert.equal(result.logicalOnly, true, p.name);
    const colours = information.map((row, y) => row.map((n, x) => (n ? solution[y][x] : 0)));
    const painted = solver.paintLayout(p.width, p.height, result.clues, result.layouts[0], colours);
    assert.deepEqual(painted, solution, p.name);
  }
});

test('players see numbers and their colours, never the solution', () => {
  const data = seed[0];
  const clues = plugin.computeClues(data);
  assert.equal(clues.solution, undefined);
  data.information.forEach((row, y) => row.forEach((n, x) => {
    assert.equal(clues.informationColors[y][x], n ? data.solution[y][x] : 0);
  }));
  assert.equal(plugin.validate(data, data.solution), true);
  const wrong = data.solution.map(row => [...row]);
  wrong[0][0] = wrong[0][0] ? 0 : 1;
  assert.equal(plugin.validate(data, wrong), false);
  assert.equal(plugin.validate(data, [[1]]), false);
});

test('"Prüfen" and "Tipp" work from the player\'s rectangles', () => {
  const data = seed[1];
  const { layouts, clues } = solver.solveBlocklog(data);
  const layout = layouts[0];
  const big = layout.findIndex(r => r.w * r.h > 1);

  // Nothing drawn: the hint is a rectangle of the solution, not a 1.
  const first = plugin.assist(data, 'hint', { rects: [] });
  assert.equal(first.kind, 'rect');
  assert.ok(first.rect.w * first.rect.h > 1);
  assert.ok(layout.some(r => r.x === first.rect.x && r.y === first.rect.y && r.w === first.rect.w && r.h === first.rect.h));
  const clue = clues[layout.findIndex(r => r.x === first.rect.x && r.y === first.rect.y && r.w === first.rect.w && r.h === first.rect.h)];
  assert.equal(first.color, data.solution[clue.y][clue.x]);

  // A wrong rectangle is reported by both.
  const right = layout[big];
  const wrong = { x: 0, y: 0, w: 1, h: 1 };
  const isRight = layout.some(r => r.x === 0 && r.y === 0 && r.w === 1 && r.h === 1);
  const rects = isRight ? [right] : [right, wrong];
  assert.deepEqual(plugin.assist(data, 'check', { rects }).wrong, isRight ? [] : [1]);
  if (!isRight) assert.deepEqual(plugin.assist(data, 'hint', { rects }), { kind: 'error', rects: [1] });

  // Everything drawn: solved.
  assert.deepEqual(plugin.assist(data, 'hint', { rects: layout }), { kind: 'solved' });

  // States that do not fit the board are refused.
  assert.equal(plugin.assist(data, 'check', { rects: [{ x: -1, y: 0, w: 1, h: 1 }] }), null);
  assert.equal(plugin.assist(data, 'check', {}), null);
  assert.equal(play.readRects({ rects: [{ x: 0, y: 0, w: 99, h: 1 }] }, data.width, data.height), null);
});

test('progress counts covered cells', () => {
  assert.equal(plugin.progressPercent({ w: 4, h: 2, rects: [{ x: 0, y: 0, w: 2, h: 2 }] }), 50);
  assert.equal(plugin.progressPercent(null), 0);
  assert.equal(plugin.progressPercent({ w: 4, h: 2, rects: 'x' }), 0);
});

test('every seed blocklog is valid, unique and solvable without guessing', () => {
  const names = new Set();
  for (const data of seed) {
    assert.ok(!names.has(data.name), `duplicate name ${data.name}`);
    names.add(data.name);
    assert.equal(plugin.checkData(data), null, data.name);
    assert.equal(plugin.checkSolvable(data), null, data.name);
    assert.equal(solver.solveBlocklog(data).logicalOnly, true, data.name);
  }
});

test('resizing a rectangle: edges follow the pointer, the inside only grows', () => {
  const at = (x, y) => ({ x, y });
  const r = { x: 2, y: 2, w: 3, h: 3 };
  // Outwards on every side.
  assert.deepEqual(play.resizeRect(r, at(4, 3), at(6, 3)), { x: 2, y: 2, w: 5, h: 3 });
  assert.deepEqual(play.resizeRect(r, at(2, 3), at(0, 3)), { x: 0, y: 2, w: 5, h: 3 });
  assert.deepEqual(play.resizeRect(r, at(3, 2), at(3, 0)), { x: 2, y: 0, w: 3, h: 5 });
  assert.deepEqual(play.resizeRect(r, at(3, 4), at(3, 5)), { x: 2, y: 2, w: 3, h: 4 });
  // A corner moves both ways, inwards too, but never past the other side.
  assert.deepEqual(play.resizeRect(r, at(4, 4), at(3, 5)), { x: 2, y: 2, w: 2, h: 4 });
  assert.deepEqual(play.resizeRect(r, at(4, 3), at(0, 3)), { x: 2, y: 2, w: 1, h: 3 });
  // From the middle: grows towards the pointer, never shrinks.
  assert.deepEqual(play.resizeRect(r, at(3, 3), at(4, 4)), r);
  assert.deepEqual(play.resizeRect(r, at(3, 3), at(3, 6)), { x: 2, y: 2, w: 3, h: 5 });
  // A row one cell high grows up or down from anywhere.
  const row = { x: 1, y: 3, w: 3, h: 1 };
  assert.deepEqual(play.resizeRect(row, at(2, 3), at(2, 1)), { x: 1, y: 1, w: 3, h: 3 });
  assert.deepEqual(play.resizeRect(row, at(2, 3), at(2, 4)), { x: 1, y: 3, w: 3, h: 2 });
  assert.deepEqual(play.grabbedEdges(row, at(1, 3)), { left: true, right: false, top: false, bottom: false });
});
