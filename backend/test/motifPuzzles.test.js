// The motif puzzles (seed/motifs/, made by scripts/imageToPuzzle.mjs) must
// pass the same check a save does: valid data and exactly one solution.

const { test, before } = require('node:test');
const assert = require('node:assert/strict');

const puzzles = require('../puzzles');
const motifPuzzles = require('../seed/motifPuzzles.json');
const seedNonograms = require('../seed/nonograms.json');
const seedLinelogs = require('../seed/linelogs.json');

before(() => puzzles.ready);

for (const type of ['nonogram', 'linelog']) {
  test(`every motif ${type} is valid and unique`, () => {
    const plugin = puzzles.getPlugin(type);
    assert.ok(motifPuzzles[type].length > 0);
    for (const row of motifPuzzles[type]) {
      assert.equal(plugin.checkData(row), null, `${row.name}: checkData`);
      assert.equal(plugin.checkSolvable(row), null, `${row.name}: checkSolvable`);
      assert.ok(row.difficulty >= 1 && row.difficulty <= 5, `${row.name}: difficulty`);
    }
  });
}

test('motif names are unique and do not repeat seed names', () => {
  const taken = new Set([...seedNonograms, ...seedLinelogs].map(p => p.name.toLowerCase()));
  const names = [...motifPuzzles.nonogram, ...motifPuzzles.linelog].map(p => p.name.toLowerCase());
  assert.deepEqual(names.filter(n => taken.has(n)), []);
  assert.equal(new Set(names).size, names.length);
  const ids = motifPuzzles.linelog.map(l => l.id);
  assert.equal(new Set(ids).size, ids.length);
});
