// No picture may appear twice among the seed nonograms and linelogs, not
// even flipped, recoloured, slightly edited or rescaled
// (scripts/puzzleCatalog.mjs; it also lists name clashes as warnings).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

test('no seed picture is duplicated', () => {
  const result = spawnSync(process.execPath, ['scripts/puzzleCatalog.mjs', '--no-write'], {
    cwd: path.join(__dirname, '..'),
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
});
