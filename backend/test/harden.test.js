// "Eindeutig machen" and "Schwerer machen" (shared/puzzles/harden.js).
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { importShared } = require('./helpers/frontend');

let h, nonogram, linelog, blocklog;
before(async () => {
  h = await importShared('puzzles/harden.js');
  nonogram = await importShared('puzzles/nonogramEditor.js');
  linelog = await importShared('puzzles/linelogEditor.js');
  blocklog = await importShared('puzzles/blocklogEditor.js');
});

const rows = text => text.trim().split('\n').map(line => [...line.trim()].map(c => Number(c === '.' ? 0 : c)));
// A small house: unique as it is.
const HOUSE = () => rows(`
  ....11....
  ...1111...
  ..111111..
  .11111111.
  1111111111
  .11111111.
  .1122.211.
  .1122.211.
  .11..1111.
  .11..1111.
`);

test('an ambiguous nonogram becomes unique with few changes', () => {
  const grid = rows(`
    1...
    .1..
    ..1.
    1111
  `);
  assert.equal(nonogram.analyze(grid).status, 'ambiguous');
  const made = h.makeUnique(grid);
  assert.equal(nonogram.analyze(made.grid).status, 'unique');
  assert.ok(made.changed > 0 && made.changed <= 8);
  assert.equal(h.changedCells(made.grid, grid), made.changed);
});

test('a unique nonogram and empty tiles stay as they are', () => {
  assert.equal(h.makeUnique(HOUSE()).changed, 0);
  const half = HOUSE().map((row, y) => (y < 5 ? row : row.map(() => 0)));
  assert.deepEqual(h.makeUnique(half, { tiles: { width: 5, height: 5 } }).grid.slice(5), half.slice(5));
});

test('in a mosaic every tile becomes unique, with its own background', () => {
  const size = { width: 4, height: 4 };
  const grid = rows(`
    1.1.2121
    .1.11212
    1.1.2121
    11111111
  `);
  const backgrounds = [0, 1];
  const made = h.makeUnique(grid, { tiles: size, backgrounds });
  assert.equal(nonogram.analyzeTiles(made.grid, size, { backgrounds }).status, 'unique');
});

test('a harder nonogram is unique, scores more and stays within the limit', () => {
  const grid = HOUSE();
  const steps = [];
  const made = h.hardenNonogram(grid, { share: 10, maxMillis: 2500, onStep: step => steps.push(step) });
  const result = nonogram.analyze(made.grid);
  assert.equal(result.status, 'unique');
  assert.equal(result.score, made.score);
  assert.notEqual(result.technique, 'search');
  assert.ok(made.score > made.before, `${made.before} -> ${made.score}`);
  assert.ok(made.changed > 0 && made.changed <= 10);
  assert.deepEqual(steps.at(-1).grid, made.grid);
  assert.equal(steps.at(-1).before, made.before);
  assert.deepEqual(grid, HOUSE(), 'the original stays');
});

test('an ambiguous nonogram is not hardened', () => {
  assert.equal(h.hardenNonogram(rows('1.\n.1'), { maxMillis: 200 }), null);
});

test('harder numbers for a linelog keep the picture and one solution', () => {
  const picture = HOUSE();
  const { paths } = linelog.generate(picture, [], { maxNumber: 3 });
  const made = h.hardenLinelog(picture, paths, { maxMillis: 2500 });
  const result = linelog.analyze(picture, made.paths);
  assert.equal(result.status, 'unique');
  assert.equal(result.score, made.score);
  assert.ok(made.score > made.before);
});

test('harder numbers for a blocklog keep the picture; none beat the best ones', () => {
  const picture = HOUSE();
  const { information } = blocklog.generateNumbers(picture, { maxArea: 30 });
  const made = h.hardenBlocklog(picture, information, { maxMillis: 1500 });
  assert.ok(made.score > made.before);
  assert.ok(blocklog.numbersFit(picture, made.numbers.information));
  assert.equal(h.hardenBlocklog(picture, information, { maxMillis: 0 }).numbers, null);
});
