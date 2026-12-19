// Every text in frontend/src/i18n/*.json must compile with vue-i18n's message
// compiler. A message that doesn't (a bare "@", "|" misuse, an unclosed
// "{") throws while the page renders: the forgot-password page lost its
// e-mail field to the placeholder "ihre@email.de" (an "@" starts a linked
// message; a literal one is written {'@'}).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { baseCompile } = require('@intlify/message-compiler');

const DIR = path.join(__dirname, '..', '..', 'frontend', 'src', 'i18n');
const LOCALES = ['de', 'en'];

function * messages (node, prefix = '') {
  for (const [key, value] of Object.entries(node)) {
    if (value && typeof value === 'object') yield * messages(value, `${prefix}${key}.`);
    else if (typeof value === 'string') yield [`${prefix}${key}`, value];
  }
}

function problemOf (text) {
  let problem = null;
  baseCompile(text, {
    onError: (error) => { problem = problem || error.message; },
    onWarn: () => {}
  });
  return problem;
}

for (const locale of LOCALES) {
  test(`${locale}.json: every message compiles`, () => {
    const table = require(path.join(DIR, `${locale}.json`));
    const broken = [];
    for (const [key, text] of messages(table)) {
      const problem = problemOf(text);
      if (problem) broken.push(`${key}: ${problem} in ${JSON.stringify(text)}`);
    }
    assert.deepEqual(broken, []);
  });
}

test('the compiler check finds a bare "@" (the forgot-password placeholder)', () => {
  assert.ok(problemOf('ihre@email.de'));
  assert.equal(problemOf("ihre{'@'}email.de"), null);
});

test('the e-mail placeholders show a real "@"', () => {
  for (const locale of LOCALES) {
    const { forgot } = require(path.join(DIR, `${locale}.json`));
    assert.match(forgot.placeholder, /\{'@'\}/, `${locale}: forgot.placeholder`);
  }
});
