const test = require('node:test');
const assert = require('node:assert/strict');
const { readLlmsOption } = require('./llms-option.cjs');

test('no value turns the files for AI tools on; a boolean is kept', () => {
  assert.equal(readLlmsOption(undefined), true);
  assert.equal(readLlmsOption(true), true);
  assert.equal(readLlmsOption(false), false);
});

test('a value that is not a boolean stops with one sentence that names the key', () => {
  for (const value of ['false', 0, null, {}, []]) {
    assert.throws(() => readLlmsOption(value), { message: 'site.llms must be true or false.' });
  }
});
