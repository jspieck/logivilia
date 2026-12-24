// Selections in the editors (shared/puzzles/gridSelection.js).
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { importShared } = require('./helpers/frontend');

let s;
before(async () => { s = await importShared('puzzles/gridSelection.js'); });

const GRID = [
  [1, 1, 0, 2],
  [1, 0, 0, 2],
  [0, 0, 1, 0]
];

test('magic wand: the connected area only; same colour: everywhere', () => {
  const area = s.connectedCells(GRID, 0, 0);
  assert.deepEqual([...area].sort((a, b) => a - b), [0, 1, 4]);
  assert.deepEqual([...s.sameColourCells(GRID, area)], [0, 1, 4, 10]);
  assert.equal(s.connectedCells(GRID, 9, 9).size, 0);
  assert.equal(s.invertCells(GRID, area).size, 9);
});

test('the wand does not wrap around the edge of a row', () => {
  assert.deepEqual([...s.connectedCells([[0, 0, 1], [1, 0, 0]], 2, 0)], [2]);
});

test('moving leaves background behind, copying does not, and cells over the edge are gone', () => {
  const area = s.connectedCells(GRID, 0, 0);
  const moved = s.transformCells(GRID, area, s.cellMaps.shift(1, 1));
  assert.deepEqual(moved.grid, [[0, 0, 0, 2], [0, 1, 1, 2], [0, 1, 1, 0]]);
  assert.deepEqual([...moved.selected].sort((a, b) => a - b), [5, 6, 9]);
  assert.equal(s.transformCells(GRID, area, s.cellMaps.shift(1, 1), { copy: true }).grid[0][0], 1);
  assert.equal(s.transformCells(GRID, area, s.cellMaps.shift(-1, 0)).selected.size, 1);
  assert.equal(GRID[0][0], 1, 'the original stays');
});

test('flipping twice and turning four times give the picture back', () => {
  const area = s.connectedCells(GRID, 0, 0);
  for (const [name, times] of [['flip', 2], ['rotate', 4]]) {
    let state = { grid: GRID, selected: area };
    for (let i = 0; i < times; i++) state = s.transformCells(state.grid, state.selected, s.cellMaps[name](state.grid, state.selected));
    assert.deepEqual(state.grid, GRID, name);
  }
});

test('linelog paths inside the selection move along; paths under it go', () => {
  const picture = [[1, 1, 0, 0], [0, 0, 1, 1], [1, 1, 0, 0]];
  const paths = [[[0, 0], [1, 0]], [[2, 1], [3, 1]], [[0, 2], [1, 2]]];
  const selected = new Set([0, 1]);
  const map = s.cellMaps.shift(2, 1);
  const moved = s.transformCells(picture, selected, map);
  assert.deepEqual(s.transformPaths(paths, 4, selected, moved.selected, map), [[[2, 1], [3, 1]], [[0, 2], [1, 2]]]);
  assert.equal(s.transformPaths(paths, 4, selected, moved.selected, map, { copy: true }).length, 3);
});

test('mirrored drawing', () => {
  const cell = [{ x: 0, y: 1 }];
  assert.equal(s.mirrorCells(cell, 5, 5, '').length, 1);
  assert.deepEqual(s.mirrorCells(cell, 5, 5, 'v')[1], { x: 4, y: 1 });
  assert.deepEqual(s.mirrorCells(cell, 5, 5, 'h')[1], { x: 0, y: 3 });
  assert.equal(s.mirrorCells(cell, 5, 5, 'vh').length, 4);
});

test('the outline has one edge per open side', () => {
  assert.equal(s.outlineOf(new Set([0, 1]), 4, 10).match(/M/g).length, 6);
  // Cells 3 and 4 follow each other in the index but lie in different rows.
  assert.equal(s.outlineOf(new Set([3, 4]), 4, 10).match(/M/g).length, 8);
});
