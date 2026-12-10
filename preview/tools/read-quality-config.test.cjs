#!/usr/bin/env node
/*
 * Proves the `quality` config rules (preview/tools/read-quality-config.cjs): off by default,
 * clear errors for unknown keys and wrong types, placeholders in commands, report paths.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const { readQualityConfig } = require('./read-quality-config.cjs');

const resolve = (value) => `/config/${value}`;
const read = (raw) => readQualityConfig(raw, resolve);

test('no quality block: everything is off', () => {
  const quality = read(undefined);
  assert.strictEqual(quality.isOn, false);
  assert.strictEqual(quality.lint.isEnabled, false);
  assert.strictEqual(quality.tests.isEnabled, false);
  assert.strictEqual(quality.format.isOnSave, false);
  assert.deepStrictEqual(quality.reports, { lint: null, tests: null, coverage: null });
});

test('lint and tests on, report paths resolved', () => {
  const quality = read({ lint: { enabled: true }, tests: { enabled: true, coverage: true }, reports: { lint: 'eslint.json' } });
  assert.strictEqual(quality.isOn, true);
  assert.strictEqual(quality.tests.hasCoverage, true);
  assert.strictEqual(quality.reports.lint, '/config/eslint.json');
});

test('reports alone turn quality on (a CI-only set-up)', () => {
  assert.strictEqual(read({ reports: { tests: 'vitest.json' } }).isOn, true);
});

test('format on save alone does not show quality', () => {
  const quality = read({ format: { onSave: true } });
  assert.strictEqual(quality.format.isOnSave, true);
  assert.strictEqual(quality.isOn, false);
});

test('an unknown key names the option and the known ones', () => {
  assert.throws(() => read({ lint: { enabeld: true } }), /quality\.lint\.enabeld is not a known option\. Known options: enabled, command/);
  assert.throws(() => read({ coverage: true }), /quality\.coverage is not a known option/);
});

test('keys that start with $ are comments', () => {
  assert.doesNotThrow(() => read({ $comment: 'off for now', lint: { $comment: 'x', enabled: false } }));
});

test('wrong types', () => {
  assert.throws(() => read({ lint: { enabled: 'yes' } }), /quality\.lint\.enabled must be true or false/);
  assert.throws(() => read([]), /quality must be an object/);
  assert.throws(() => read({ reports: { lint: 3 } }), /quality\.reports\.lint must be a file path/);
});

test('coverage needs tests', () => {
  assert.throws(() => read({ tests: { coverage: true } }), /quality\.tests\.coverage needs quality\.tests\.enabled: true/);
});

test('commands need their placeholders', () => {
  assert.throws(() => read({ lint: { enabled: true, command: ['npx', 'eslint', '{files}'] } }), /quality\.lint\.command must contain \{output\}/);
  assert.throws(() => read({ tests: { enabled: true, command: 'npx vitest' } }), /must be a list of strings/);
  const quality = read({ tests: { enabled: true, command: ['npx', 'vitest', 'run', '--outputFile={output}'] } });
  assert.deepStrictEqual(quality.tests.command, ['npx', 'vitest', 'run', '--outputFile={output}']);
});
