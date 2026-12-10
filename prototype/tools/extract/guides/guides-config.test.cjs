#!/usr/bin/env node
/*
 * Proves the `guides` config block: defaults, one-sentence errors, path rules, exclude merging.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const { readGuidesConfig, DEFAULT_INCLUDE, DEFAULT_EXCLUDE } = require('./guides-config.cjs');

const message = (raw) => {
  try { readGuidesConfig(raw); } catch (error) { return error.message; }
  return null;
};

test('no block gives the defaults', () => {
  const config = readGuidesConfig(undefined);
  assert.strictEqual(config.enabled, true);
  assert.deepStrictEqual(config.include, DEFAULT_INCLUDE);
  assert.deepStrictEqual(config.exclude, DEFAULT_EXCLUDE);
  assert.deepStrictEqual(config.order, []);
  assert.deepStrictEqual(config.userExclude, []);
});

test('include replaces the default list, enabled false is kept', () => {
  const config = readGuidesConfig({ include: ['*.md'], enabled: false });
  assert.deepStrictEqual(config.include, ['*.md']);
  assert.strictEqual(config.enabled, false);
});

test('exclude is added to the default excludes and kept as userExclude', () => {
  const config = readGuidesConfig({ exclude: ['**/CLAUDE.md'] });
  assert.deepStrictEqual(config.exclude, [...DEFAULT_EXCLUDE, '**/CLAUDE.md']);
  assert.deepStrictEqual(config.userExclude, ['**/CLAUDE.md']);
});

test('an exclude that is already a default is not repeated', () => {
  const config = readGuidesConfig({ exclude: ['dist/**'] });
  assert.deepStrictEqual(config.exclude, DEFAULT_EXCLUDE);
  assert.deepStrictEqual(config.userExclude, ['dist/**']);
});

test('order drops a trailing slash, paths drop a leading ./', () => {
  const config = readGuidesConfig({ order: ['README.md', './docs/migrations/'] });
  assert.deepStrictEqual(config.order, ['README.md', 'docs/migrations']);
});

test('the {config}/ prefix is allowed', () => {
  const config = readGuidesConfig({ include: ['{config}/architecture/*.md'] });
  assert.deepStrictEqual(config.include, ['{config}/architecture/*.md']);
});

test('keys that start with $ are ignored', () => {
  assert.strictEqual(message({ $comment: 'x' }), null);
});

test('wrong types give one sentence that names the option', () => {
  assert.match(message([]), /^Config error: guides must be an object/);
  assert.match(message(null), /^Config error: guides must be an object/);
  assert.match(message({ include: 'docs' }), /^Config error: guides\.include must be a list of paths/);
  assert.match(message({ exclude: [1] }), /^Config error: guides\.exclude must be a list of paths/);
  assert.match(message({ order: [' '] }), /^Config error: guides\.order must be a list of paths/);
  assert.match(message({ enabled: 'yes' }), /^Config error: guides\.enabled must be true or false\.$/);
});

test('an unknown key names the known options', () => {
  const text = message({ includes: [] });
  assert.match(text, /guides\.includes is not a known option/);
  assert.match(text, /include, exclude, order, enabled/);
});

test('a path with .., an absolute path or a backslash is refused', () => {
  assert.match(message({ include: ['../x.md'] }), /guides\.include: "\.\.\/x\.md" must be a path inside library\.root/);
  assert.match(message({ include: ['docs/../../x.md'] }), /must be a path inside/);
  assert.match(message({ exclude: ['/etc/x.md'] }), /guides\.exclude: "\/etc\/x\.md" must be a path inside/);
  assert.match(message({ order: ['docs\\a'] }), /must be a path inside/);
  assert.match(message({ include: ['{config}/../x.md'] }), /must be a path inside/);
});

test('the same path twice is refused', () => {
  assert.match(message({ include: ['a.md', 'a.md'] }), /^Config error: guides\.include names the same path twice\.$/);
});
