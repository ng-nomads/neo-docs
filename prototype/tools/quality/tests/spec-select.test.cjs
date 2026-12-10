#!/usr/bin/env node
/*
 * Proves the delta selection: which specs a saved file runs, the full-run files, removed specs,
 * and the stale specs after a restart. Also the Vitest JSON and JUnit readers.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const { selectSpecs, selectStaleSpecs } = require('./spec-select.cjs');
const { readVitestReport } = require('./vitest-results.cjs');
const { readJunitReport } = require('./junit-results.cjs');

const ROOT = '/lib';
const FOLDERS = {
  '/lib/src/button': ['button.component.ts', 'button.component.html', 'button.component.spec.ts', 'button.model.spec.ts'],
  '/lib/src/card': ['card.component.ts', 'card.component.spec.ts'],
  '/lib/src/shared': ['format.ts'],
};
const EXISTING = new Set(Object.entries(FOLDERS).flatMap(([folder, names]) => names.map((name) => `${folder}/${name}`)));
const options = { libraryRoot: ROOT, fullRunFiles: ['/lib/src/test-setup.ts'], list: (folder) => FOLDERS[folder] || [], exists: (file) => EXISTING.has(file) };

test('a component file runs the specs of its folder only', () => {
  assert.deepStrictEqual(selectSpecs(['/lib/src/button/button.component.html'], options), {
    isFull: false, specs: ['src/button/button.component.spec.ts', 'src/button/button.model.spec.ts'], removedSpecs: [],
  });
});

test('a spec file runs itself; a removed spec drops its results', () => {
  assert.deepStrictEqual(selectSpecs(['/lib/src/card/card.component.spec.ts', '/lib/src/card/gone.spec.ts'], options), {
    isFull: false, specs: ['src/card/card.component.spec.ts'], removedSpecs: ['src/card/gone.spec.ts'],
  });
});

test('a file with no spec next to it, or not a source file, runs nothing', () => {
  assert.deepStrictEqual(selectSpecs(['/lib/src/shared/format.ts', '/lib/src/card/README.md'], options).specs, []);
});

test('a shared test file needs a full run', () => {
  assert.strictEqual(selectSpecs(['/lib/src/card/card.component.ts', '/lib/src/test-setup.ts'], options).isFull, true);
});

test('after a restart: new and changed specs run, gone specs are removed', () => {
  const saved = { 'src/button/button.component.spec.ts': { inputHash: 'same' }, 'src/card/card.component.spec.ts': { inputHash: 'old' }, 'src/old/old.spec.ts': { inputHash: 'x' } };
  const specFiles = ['/lib/src/button/button.component.spec.ts', '/lib/src/card/card.component.spec.ts', '/lib/src/new/new.spec.ts'];
  const hashOf = (file) => (file.includes('button') ? 'same' : 'new');
  assert.deepStrictEqual(selectStaleSpecs(specFiles, saved, { libraryRoot: ROOT, hashOf }), {
    specs: ['src/card/card.component.spec.ts', 'src/new/new.spec.ts'], removedSpecs: ['src/old/old.spec.ts'],
  });
});

const PATHS = { libraryRoot: '/work/lib', anchor: 'projects/lib/' };

test('Vitest JSON: status, duration, failure with file:line from the stack, CI paths cut at the anchor', () => {
  const report = { testResults: [{ name: '/ci/build/projects/lib/src/a.spec.ts', status: 'failed', assertionResults: [
    { fullName: 'a works', status: 'passed', duration: 2.6, failureMessages: [] },
    { fullName: 'a fails', status: 'failed', duration: 1, failureMessages: ['AssertionError: expected 2 to be 3\n    at /ci/build/projects/lib/src/a.spec.ts:12:7\n    at /ci/build/node_modules/x.js:1:1'] },
    { fullName: 'a later', status: 'pending', duration: 0 },
  ] }] };
  const { specs } = readVitestReport(report, PATHS);
  assert.deepStrictEqual(specs['projects/lib/src/a.spec.ts'].tests, [
    { name: 'a works', status: 'passed', durationMs: 3 },
    { name: 'a fails', status: 'failed', durationMs: 1, failure: { message: 'AssertionError: expected 2 to be 3', file: 'projects/lib/src/a.spec.ts', line: 12 } },
    { name: 'a later', status: 'skipped', durationMs: 0 },
  ]);
});

test('JUnit XML gives the same shape', () => {
  const xml = `<testsuites><testsuite name="projects/lib/src/a.spec.ts" tests="2">
    <testcase classname="projects/lib/src/a.spec.ts" name="a &gt; works" time="0.004"/>
    <testcase name="a &gt; fails" time="0.001"><failure message="expected 2 to be 3" type="AssertionError">AssertionError: expected 2 to be 3
 ❯ projects/lib/src/a.spec.ts:12:7</failure></testcase>
    <testcase name="a &gt; later" time="0"><skipped/></testcase></testsuite></testsuites>`;
  const tests = readJunitReport(xml, PATHS).specs['projects/lib/src/a.spec.ts'].tests;
  assert.deepStrictEqual(tests.map((one) => one.status), ['passed', 'failed', 'skipped']);
  assert.deepStrictEqual(tests[1].failure, { message: 'expected 2 to be 3\nAssertionError: expected 2 to be 3', file: 'projects/lib/src/a.spec.ts', line: 12 });
  assert.strictEqual(tests[0].name, 'a > works');
});
