// A Logikrätsel shown in English keeps the English values in the helper grid
// when the German ones are clock times: "14 Uhr" may be shown as "2 pm"
// (shared/puzzles/logicalTranslation.js). Before, the numbers 14 and 2
// differed, the English values were dropped, and the grid said "14 Uhr"
// while the clues said "2 pm" (tutorial puzzle "Der Kuchenbasar").

const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { importShared } = require('./helpers/frontend');
const tutorials = require('../tutorials/logical.json');

let tr;
let solver;
before(async () => {
  tr = await importShared('puzzles/logicalTranslation.js');
  solver = await importShared('puzzles/logicalSolver.js');
});

test('clockMinutes reads 24-hour and 12-hour times', () => {
  const cases = {
    '14 Uhr': 840, '14:30': 870, '9.05 Uhr': 545, '8:05 Uhr': 485,
    '2 pm': 840, '2:30 p.m.': 870, '8:05 am': 485, '12 am': 0, '12 pm': 720, '12:30 PM': 750
  };
  for (const [text, minutes] of Object.entries(cases)) assert.equal(tr.clockMinutes(text), minutes, text);
  for (const text of ['5', '120 Seiten', '13 pm', '9:75', 'Gleis 2', '']) assert.equal(tr.clockMinutes(text), null, text);
});

const kuchenbasar = () => {
  const entry = tutorials.find(e => e.name === 'Der Kuchenbasar');
  assert.ok(entry, 'tutorial puzzle "Der Kuchenbasar"');
  return entry.data;
};

test('"Der Kuchenbasar" shows its English times in the grid', () => {
  const data = kuchenbasar();
  const time = data.attributes.findIndex(a => a.values.includes('14 Uhr'));
  assert.ok(time > 0);
  const { puzzle, toCanonical, fromCanonical } = tr.localizeLogical(data, 'en');
  assert.deepEqual(puzzle.attributes[time].values, ['2 pm', '3 pm', '4 pm', '5 pm']);
  // Answers still go to the server in German, and back.
  assert.equal(toCanonical(time, '4 pm'), '16 Uhr');
  assert.equal(fromCanonical(time, '16 Uhr'), '4 pm');
});

test('a translated numeric category keeps the order of its German numbers', () => {
  const attribute = { name: 'Time', ordered: 'numeric', values: ['11 Uhr', '12 Uhr', '13 Uhr', '14 Uhr'] };
  const data = {
    clues: [],
    attributes: [{ name: 'Name', values: ['A', 'B', 'C', 'D'] }, attribute],
    translations: { en: { attributes: [{}, { values: ['11 am', '12 pm', '1 pm', '2 pm'] }] } }
  };
  const shown = tr.localizeLogical(data, 'en').puzzle.attributes[1];
  assert.deepEqual(shown.values, ['11 am', '12 pm', '1 pm', '2 pm']);
  // "1 pm" counts as 13, not 1: the shown order and differences match the German.
  assert.deepEqual(solver.orderKeys(shown), solver.orderKeys(attribute));
});

test('a translation with different numbers is still ignored', () => {
  const data = {
    clues: [],
    attributes: [{ name: 'Name', values: ['A', 'B'] }, { name: 'Time', ordered: 'numeric', values: ['14 Uhr', '15 Uhr'] }],
    translations: { en: { attributes: [{}, { values: ['3 pm', '4 pm'] }] } }
  };
  assert.deepEqual(tr.localizeLogical(data, 'en').puzzle.attributes[1].values, ['14 Uhr', '15 Uhr']);
});
