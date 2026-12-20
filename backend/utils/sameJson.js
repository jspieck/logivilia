// Compares two values as JSON, ignoring the order of object keys.
//
// MySQL's JSON column stores object keys in its own order (sorted by length,
// then alphabetically), so data read back from the database no longer
// stringifies like the object that was written. JSON.stringify(a) ===
// JSON.stringify(b) then says "changed" for every stored object on MySQL,
// while SQLite (text column) keeps the order.

function sortKeys (value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, sortKeys(value[key])]));
  }
  return value;
}

/** JSON text with object keys sorted; undefined for undefined (like JSON.stringify). */
function canonicalJson (value) {
  const json = JSON.stringify(value);
  return json === undefined ? undefined : JSON.stringify(sortKeys(JSON.parse(json)));
}

/** True if a and b are the same JSON, whatever their key order. */
function sameJson (a, b) {
  return canonicalJson(a) === canonicalJson(b);
}

module.exports = { sameJson, canonicalJson };
