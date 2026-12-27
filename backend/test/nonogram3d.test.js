// 3D nonograms (shared/puzzles/nonogram3d*.js): clues, solver, plugin, player
// help, board geometry, the drafts in seed/nonogram3dDrafts.json and the
// migration that adds them.

process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { sequelize, Puzzle, User } = require('../models');
const { resetDatabase } = require('../migrator');
const puzzles = require('../puzzles');
const drafts = require('../seed/nonogram3dDrafts.json');
const migration = require('../migrations/20261227-03-nonogram3d-drafts');

const qi = sequelize.getQueryInterface();
let plugin, solver, play, view, model;

before(async () => {
  await puzzles.ready;
  plugin = puzzles.getPlugin('nonogram3d');
  solver = await import('../../shared/puzzles/nonogram3dSolver.js');
  play = await import('../../shared/puzzles/nonogram3dPlay.js');
  view = await import('../../shared/puzzles/nonogram3dView.js');
  model = await import('../../shared/puzzles/nonogram3d.js');
  await resetDatabase();
});
after(() => sequelize.close());

// 3x2x2: the front layer is a U (two posts on a bar), the back layer empty.
const small = () => ({
  width: 3, height: 2, depth: 2, numColor: 1, colors: ['#ff0000', '#ffffff'],
  solution: [[[1, 0, 1], [1, 1, 1]], [[0, 0, 0], [0, 0, 0]]]
});

test('clues count cubes and groups per line; hidden ones are null', () => {
  assert.deepEqual(solver.clueOf([true, false, true, true, false, true]), [4, 3]);
  assert.deepEqual(solver.clueOf([1, 0, 1, 0, 1, 0, 1].map(Boolean)), [4, 3]);
  assert.deepEqual(solver.clueOf([false, false]), [0, 0]);
  const shown = { x: [[1, 0], [1, 1]], y: [[1, 1, 1], [1, 1, 1]], z: [[1, 1, 1], [1, 1, 1]] };
  const view = plugin.computeClues({ ...small(), shown });
  assert.deepEqual(view.clues.x, [[[2, 2], null], [[0, 0], [0, 0]]]);
  assert.deepEqual(view.clues.y[0], [[2, 1], [1, 1], [2, 1]]);
  assert.deepEqual(view.clues.z[0], [[1, 1], [0, 0], [1, 1]]);
});

test('players get no solution, only clues and a colour for every cube', () => {
  const view = plugin.computeClues(small());
  assert.equal('solution' in view, false);
  assert.equal('shown' in view, false);
  assert.equal(view.paint.length, 12);
  assert.ok(view.paint.every(v => v === 1));
});

test('line logic: overlap, groups and contradictions', () => {
  const cells = [0, 1, 2, 3, 4];
  assert.deepEqual(solver.deduceLine([0, 0, 0, 0, 0], cells, [3, 1]), { fill: [2], empty: [] });
  assert.deepEqual(solver.deduceLine([0, 0, 0, 0, 0], cells, [3, 3]), { fill: [0, 2, 4], empty: [1, 3] });
  assert.deepEqual(solver.deduceLine([1, 0, 0, 0, 0], cells, [2, 1]), { fill: [1], empty: [2, 3, 4] });
  assert.equal(solver.deduceLine([1, 0, 0, 0, 1], cells, [2, 1]), null);
});

// Line logic must agree with trying out every box, for all 2x2x2 models.
test('the solver finds what brute force finds', () => {
  const size = { width: 2, height: 2, depth: 2 };
  const boxOf = bits => [0, 1].map(z => [0, 1].map(y => [0, 1].map(x => bits >> (z * 4 + y * 2 + x) & 1)));
  const keys = Array.from({ length: 256 }, (_, bits) => JSON.stringify(model.cluesFor({ ...size, solution: boxOf(bits) })));
  for (let bits = 0; bits < 256; bits++) {
    const same = keys.filter(k => k === keys[bits]).length;
    const result = solver.solveNonogram3d({ ...size, clues: JSON.parse(keys[bits]) });
    assert.equal(result.status, same === 1 ? 'unique' : 'ambiguous', `box ${bits}`);
    if (same === 1) assert.deepEqual(result.solutions[0], boxOf(bits).flat(2));
  }
});

test('bad data and ambiguous puzzles are refused', () => {
  assert.equal(plugin.checkData(small()), null);
  assert.equal(plugin.checkSolvable(small()), null);
  assert.match(plugin.checkData({ ...small(), depth: 11 }), /depth/);
  assert.match(plugin.checkData({ ...small(), depth: 1 }), /depth/);
  assert.match(plugin.checkData({ ...small(), solution: [[[1]]] }), /solution/);
  assert.match(plugin.checkData({ ...small(), solution: small().solution.map(l => l.map(r => r.map(() => 0))) }), /at least one/);
  assert.match(plugin.checkData({ ...small(), shown: { x: [] } }), /shown/);
  const none = { x: [[0, 0], [0, 0]], y: [[0, 0, 0], [0, 0, 0]], z: [[0, 0, 0], [0, 0, 0]] };
  assert.equal(plugin.checkSolvable({ ...small(), shown: none }).code, 'PUZZLE_NOT_UNIQUE');
});

test('answers: the cubes left standing must be the model', () => {
  const right = [1, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0];
  assert.equal(plugin.validate(small(), right), true);
  assert.equal(plugin.validate(small(), right.map(() => 1)), false);
  assert.equal(plugin.validate(small(), null), false);
  assert.equal(plugin.validate(small(), right.slice(1)), false);
  assert.equal(plugin.progressPercent({ w: 3, h: 2, d: 2, cells: [2, 2, 2, 1, 1, 1, 0, 0, 0, 0, 0, 0] }), 50);
  assert.equal(plugin.progressPercent({ w: 3, h: 2, d: 2, cells: 'x' }), 0);
  assert.equal(plugin.progressPercent(null), 0);
});

test('"Prüfen" lists mistakes of both kinds; bad states are refused', () => {
  const cells = Array(12).fill(0);
  cells[0] = 2; // belongs to the model
  cells[1] = 1; // does not
  assert.deepEqual(plugin.assist(small(), 'check', { cells }), { kind: 'check', wrong: [0, 1] });
  assert.equal(plugin.assist(small(), 'hint', { cells }).kind, 'error');
  assert.equal(plugin.assist(small(), 'hint', { cells: [0] }), null);
  assert.equal(plugin.assist(small(), 'hint', {}), null);
});

test('following "Tipp" alone solves every draft', () => {
  for (const data of drafts) {
    const solution = model.flatSolution(data.solution);
    const cells = solution.map(() => 0);
    let hint;
    for (let n = 0; n < 2000; n++) {
      hint = plugin.assist(data, 'hint', { cells });
      if (hint.kind === 'solved') break;
      assert.equal(hint.kind, 'line', data.name);
      for (const i of hint.fill) cells[i] = 1;
      for (const i of hint.empty) cells[i] = 2;
    }
    assert.equal(hint.kind, 'solved', data.name);
    assert.ok(plugin.validate(data, cells.map(v => (v === 2 ? 0 : 1))), data.name);
  }
});

test('a line is done when it fits its clue and short when cubes are missing', () => {
  const line = [0, 1, 2];
  assert.equal(play.lineStatus([0, 0, 0], line, [2, 2]), 'open');
  assert.equal(play.lineStatus([0, 2, 1], line, [2, 2]), 'done');
  assert.equal(play.lineStatus([0, 0, 2], line, [2, 2]), 'open');
  assert.equal(play.lineStatus([2, 2, 0], line, [2, 2]), 'short');
});

test('the pointer hits the face that is drawn on top, from every side', () => {
  const size = { width: 3, height: 4, depth: 5 };
  for (const [yaw, pitch] of [[0.6, 0.4], [-0.6, 0.4], [2.5, -0.5], [4, 0.9], [0, 0], [1, 1.5]]) {
    const axes = view.axesFor(yaw, pitch);
    const faces = view.visibleFaces(size, axes, i => i % 7 !== 0);
    assert.ok(faces.length > 0);
    // Nearness of a face's centre, worked out without the drawing order.
    const depthOf = f => ['x', 'y', 'z'].reduce((sum, k, i) =>
      sum + (f[k] + 0.5 - Object.values(size)[i] / 2 + (f.axis === i ? f.side / 2 : 0)) * axes[i].depth, 0);
    for (const face of faces) {
      const hit = view.faceAt(faces, face.cx, face.cy);
      assert.ok(hit === face || depthOf(hit) < depthOf(face) + 1e-9);
      assert.ok(face.right.x * face.down.y - face.right.y * face.down.x > 0, 'numbers are never mirrored');
    }
  }
  // Straight from the front: x and y as in the data, front layer hit first.
  const faces = view.visibleFaces(size, view.axesFor(0, 0), () => true);
  const corner = view.faceAt(faces, -1, -1.5);
  assert.deepEqual([corner.x, corner.y, corner.z], [0, 0, 0]);
  assert.equal(view.faceAt(faces, 5, 5), null);
});

test('every draft is valid, unique and solvable without guessing', () => {
  assert.equal(new Set(drafts.map(row => row.name)).size, drafts.length);
  for (const data of drafts) {
    assert.equal(plugin.checkData(data), null, data.name);
    assert.equal(plugin.checkSolvable(data), null, data.name);
    const { width, height, depth } = data;
    const result = solver.solveNonogram3d({ width, height, depth, clues: model.cluesFor(data) });
    assert.equal(result.logicalOnly, true, data.name);
    assert.equal(data.colors.length, data.numColor + 1, data.name);
  }
});

test('the migration adds the drafts to an existing database once', async () => {
  const count = () => Puzzle.count({ where: { type: 'nonogram3d', name: migration.NAMES } });

  // Fresh database: the seed adds them itself.
  await migration.up(qi);
  assert.equal(await count(), 0);

  await Puzzle.create({ type: 'nonogram', name: 'old-one', difficulty: 1, data: { width: 1, height: 1, numColor: 1, colors: ['#000000', '#ffffff'], solution: [[1]] } });
  const admin = await User.create({ username: 'boss', email: 'b@example.test', password: 'secret123A', role: 'Admin', emailVerified: true });

  await migration.up(qi);
  await migration.up(qi); // idempotent
  assert.equal(await count(), drafts.length);
  for (const row of await Puzzle.findAll({ where: { type: 'nonogram3d' } })) {
    assert.equal(row.UserId, admin.id, row.name);
    assert.equal(row.status, 'pending', row.name);
    assert.equal(row.publishedAt, null, row.name);
    assert.equal(Boolean(row.aiGenerated), true, row.name);
    assert.ok(Number(row.score) > 0, row.name);
    assert.equal(row.difficulty, drafts.find(d => d.name === row.name).difficulty, row.name);
  }

  await migration.down(qi);
  assert.equal(await count(), 0);
});

// ---------------------------------------------------------------------------
// Editor (shared/puzzles/nonogram3dEditor.js)
// ---------------------------------------------------------------------------

const editorModule = () => import('../../shared/puzzles/nonogram3dEditor.js');

test('chosen clues keep the puzzle solvable by logic, and pass the save check', async () => {
  const e = await editorModule();
  const { solution, ...rest } = drafts[0];
  const all = e.chooseClues(solution, { keep: 1 });
  const few = e.chooseClues(solution, { keep: 0.3 });
  assert.equal(few.status, 'ready');
  assert.equal(e.countShown(all.shown).clues, e.countShown(all.shown).lines);
  assert.ok(e.countShown(few.shown).clues < e.countShown(all.shown).clues);
  assert.equal(plugin.checkData({ ...rest, solution, shown: few.shown }), null);
  assert.equal(plugin.checkSolvable({ ...rest, solution, shown: few.shown }), null);
  assert.deepEqual(e.chooseClues(solution, { keep: 0.3 }), few, 'same seed, same clues');
  assert.deepEqual(e.rateClues(solution, few.shown), few);
});

test('a model logic cannot settle is reported, and a suggested cube settles it', async () => {
  const e = await editorModule();
  // A checkerboard: its opposite has the same clues, one cube on every line.
  const model = [[[1, 0], [0, 1]], [[0, 1], [1, 0]]];
  const result = e.chooseClues(model);
  assert.equal(result.status, 'stuck');
  assert.deepEqual(result.cells, [0, 1, 2, 3, 4, 5, 6, 7]);
  const fixes = e.suggestFixes(model, result.cells);
  assert.ok(fixes.length > 0);
  for (const fix of fixes) assert.equal(e.chooseClues(e.setCubes(model, [fix], fix.value)).status, 'ready');
});

test('layers: reading and writing one gives back the same model, seen from every side', async () => {
  const e = await editorModule();
  const model = drafts.find(d => d.name === 'Giraffe').solution;
  const { width, height, depth } = e.sizeOfModel(model);
  [width, height, depth].forEach((count, axis) => {
    for (let i = 0; i < count; i++) assert.deepEqual(e.withLayer(model, axis, i, e.layerOf(model, axis, i)), model);
  });
  // Seen from above, the front (z = 0) is the bottom row.
  assert.deepEqual(e.layerOf(model, 1, 1).at(-1), model[0][1]);
});

test('turning, flipping, resizing and trimming', async () => {
  const e = await editorModule();
  const model = drafts.find(d => d.name === 'Giraffe').solution;
  const turned = e.turnModel(model);
  assert.deepEqual(e.sizeOfModel(turned), { width: 9, height: 10, depth: 4 });
  assert.deepEqual([1, 2, 3].reduce(m => e.turnModel(m), turned), model, 'four quarter turns');
  assert.deepEqual(e.flipModel(e.flipModel(model)), model);
  const big = e.resizeModel(model, { width: 8, height: 10, depth: 10 });
  assert.equal(big.flat(2).filter(Boolean).length, model.flat(2).filter(Boolean).length);
  assert.deepEqual(e.trimModel(big), model);
  // Drawn in the front layer: making the box shallower keeps it.
  const front = e.setCubes(e.blankModel(4, 4, 6), [{ x: 1, y: 1, z: 0 }], 1);
  assert.equal(e.resizeModel(front, { width: 4, height: 4, depth: 3 }).flat(2).filter(Boolean).length, 1);
  // Room beyond the front: the model moves back; once full, the box grows.
  const room = e.makeRoom(front, 2, -1);
  assert.equal(room.moved, 1);
  assert.equal(room.model[1][1][1], 1);
  assert.equal(e.sizeOfModel(room.model).depth, 6);
  assert.equal(e.sizeOfModel(e.makeRoom(model, 1, -1)?.model || model).height, 10, 'never above 10');
  assert.deepEqual(e.sizeOfModel(e.makeRoom(model, 0, 1).model), { width: 5, height: 10, depth: 9 });
  const one = e.setCubes(e.blankModel(5, 5, 5), [{ x: 4, y: 4, z: 4 }], 1);
  assert.deepEqual(e.trimModel(one), [[[0, 0], [0, 0]], [[0, 0], [0, 1]]]);
  assert.deepEqual(e.removeModelColour([[[1, 2, 3]]], 2), [[[1, 0, 2]]]);
});
