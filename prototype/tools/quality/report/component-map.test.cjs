#!/usr/bin/env node
/*
 * Proves the file -> component mapping and the per-entry summary.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const { mapComponents, entriesOfFile } = require('./component-map.cjs');
const { summarizeEntry } = require('./quality-summary.cjs');

const FOLDERS = {
  '/lib/src/lib/buttons/button': ['button.component.ts', 'button.component.html', 'button.component.scss', 'button.component.spec.ts', 'button.stories.ts', 'button.md', 'button.docs.ts'],
  '/lib/src/lib/tooltip': ['tooltip.directive.ts', 'tooltip.component.ts', 'tooltip.directive.spec.ts'],
};
const ENTRIES = [
  { id: 'acme-button', path: 'buttons/button/button.component.ts' },
  { id: 'acme-tooltip', path: 'tooltip/tooltip.component.ts' },
  { id: 'acmeTooltip', path: 'tooltip/tooltip.directive.ts' },
];
const MAP = mapComponents(ENTRIES, { libraryRoot: '/lib', sourceDir: '/lib/src/lib', list: (folder) => FOLDERS[folder] || [] });

test('own files are the .ts, .html and .scss next to the entry; specs apart; no stories or docs', () => {
  assert.deepStrictEqual(MAP.get('acme-button'), {
    folder: 'src/lib/buttons/button',
    ownFiles: ['src/lib/buttons/button/button.component.html', 'src/lib/buttons/button/button.component.scss', 'src/lib/buttons/button/button.component.ts'],
    specFiles: ['src/lib/buttons/button/button.component.spec.ts'],
  });
});

test('a folder of many entries gives each entry only its own base name', () => {
  const files = { 'src/lib/directives': ['error.directive.ts', 'error.directive.spec.ts', 'hint.directive.ts', 'index.ts'] };
  const map = mapComponents(
    [{ id: 'acme-error', path: 'directives/error.directive.ts' }, { id: 'acme-hint', path: 'directives/hint.directive.ts' }],
    { libraryRoot: '/repo', sourceDir: '/repo/src/lib', list: (folder) => files[folder.replace('/repo/', '')] || [] },
  );
  assert.deepStrictEqual(map.get('acme-error').ownFiles, ['src/lib/directives/error.directive.ts']);
  assert.deepStrictEqual(map.get('acme-error').specFiles, ['src/lib/directives/error.directive.spec.ts']);
  assert.deepStrictEqual(map.get('acme-hint'), { folder: 'src/lib/directives', ownFiles: ['src/lib/directives/hint.directive.ts'], specFiles: [] });
});

test('two entries in one folder share the files', () => {
  assert.deepStrictEqual(entriesOfFile('src/lib/tooltip/tooltip.directive.spec.ts', MAP), ['acme-tooltip', 'acmeTooltip']);
  assert.deepStrictEqual(entriesOfFile('src/lib/buttons/button/button.md', MAP), []);
});

const RESULTS = {
  lint: {
    'src/lib/buttons/button/button.component.ts': { errors: 1, warnings: 1, problems: [
      { line: 9, column: 1, rule: 'b-rule', severity: 'warning', message: 'second' },
      { line: 3, column: 5, rule: 'a-rule', severity: 'error', message: 'first' },
    ] },
    'src/lib/other/other.ts': { errors: 4, warnings: 0, problems: [] },
  },
  tests: { 'src/lib/buttons/button/button.component.spec.ts': { tests: [
    { name: 'renders', status: 'passed', durationMs: 3 },
    { name: 'clicks', status: 'failed', durationMs: 4, failure: { message: 'expected 1 to be 2', file: 'src/lib/buttons/button/button.component.spec.ts', line: 12 } },
    { name: 'later', status: 'skipped', durationMs: 0 },
  ] } },
  coverage: {
    'src/lib/buttons/button/button.component.ts': { lines: [8, 10], branches: [1, 2], functions: [2, 2] },
    'src/lib/buttons/button/button.component.html': { lines: [2, 2], branches: [0, 0], functions: [0, 0] },
  },
};

test('the summary counts only the files of the entry', () => {
  const quality = summarizeEntry(MAP.get('acme-button'), RESULTS);
  assert.deepStrictEqual(quality.summary, {
    lint: { errors: 1, warnings: 1 },
    tests: { passed: 1, failed: 1, skipped: 1 },
    coverage: { lines: 83.3, branches: 50, functions: 100 },
  });
  assert.deepStrictEqual(quality.details.lint.map((problem) => problem.line), [3, 9], 'problems sorted by place');
  assert.strictEqual(quality.details.coverage.length, 2);
});

test('an entry with no spec says "no tests"; no results at all gives no quality; a missing part is left out', () => {
  assert.deepStrictEqual(summarizeEntry(MAP.get('acme-tooltip'), RESULTS).summary, { tests: { passed: 0, failed: 0, skipped: 0 } });
  assert.strictEqual(summarizeEntry(MAP.get('acme-tooltip'), { lint: RESULTS.lint, tests: null, coverage: RESULTS.coverage }), null);
  const lintOnly = summarizeEntry(MAP.get('acme-button'), { lint: RESULTS.lint, tests: null, coverage: null });
  assert.deepStrictEqual(Object.keys(lintOnly.summary), ['lint']);
});
