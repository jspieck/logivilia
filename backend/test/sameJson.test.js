// sameJson ignores key order: MySQL's JSON column hands objects back with
// their keys re-sorted, which made every stored puzzle look "changed".

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sameJson } = require('../utils/sameJson');

test('same JSON in another key order is the same', () => {
  const written = { clue: 0, type: 'differsBy', a: { attr: 0, value: 'X' }, by: 2, offset: 15 };
  const readBack = { a: { value: 'X', attr: 0 }, by: 2, clue: 0, type: 'differsBy', offset: 15 };
  assert.equal(sameJson(written, readBack), true);
  assert.equal(sameJson([written], [readBack]), true);
});

test('real differences still count', () => {
  assert.equal(sameJson({ a: 1 }, { a: 2 }), false);
  assert.equal(sameJson([1, 2], [2, 1]), false);
  assert.equal(sameJson({ a: 1 }, { a: 1, b: 2 }), false);
  assert.equal(sameJson(undefined, null), false);
  assert.equal(sameJson(undefined, undefined), true);
  // Like JSON.stringify: undefined members do not exist.
  assert.equal(sameJson({ a: 1, b: undefined }, { a: 1 }), true);
});
