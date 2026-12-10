#!/usr/bin/env node
/*
 * Proves the coverage counts (istanbul rules) and the merge of a run into the saved total.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const { mergeCoverage } = require('./coverage-merge.cjs');
const { countFileCoverage, countCoverageReport, addCounts, percentages } = require('./coverage-summary.cjs');

const at = (line) => ({ start: { line, column: 0 }, end: { line, column: 9 } });
/** Two statements on line 1 (one hit), one on line 2 (not hit), one function, one if with two branches. */
const FILE = {
  path: '/lib/src/a.ts',
  statementMap: { 0: at(1), 1: at(1), 2: at(2) },
  s: { 0: 0, 1: 3, 2: 0 },
  fnMap: { 0: {} }, f: { 0: 1 },
  branchMap: { 0: {} }, b: { 0: [2, 0] },
};
const counts = (lines, branches, functions) => ({ lines, branches, functions });

test('a line is covered when one statement on it ran (istanbul)', () => {
  assert.deepStrictEqual(countFileCoverage(FILE), counts([1, 2], [1, 2], [1, 1]));
});

test('both report shapes give the same counts; the summary total is skipped', () => {
  const summary = { total: {}, '/lib/src/a.ts': { lines: { covered: 1, total: 2 }, branches: { covered: 1, total: 2 }, functions: { covered: 1, total: 1 } } };
  assert.deepStrictEqual(countCoverageReport(summary), countCoverageReport({ '/lib/src/a.ts': FILE }));
});

test('percentages: one decimal, null with nothing to cover', () => {
  const sum = addCounts([counts([2, 3], [0, 0], [1, 1]), counts([1, 3], [0, 0], [0, 1])]);
  assert.deepStrictEqual(percentages(sum), { lines: 50, branches: null, functions: 50 });
  assert.strictEqual(percentages(counts([1, 3], [0, 0], [0, 0])).lines, 33.3);
});

const SAVED = { 'a/a.ts': counts([9, 10], [1, 1], [1, 1]), 'shared/util.ts': counts([10, 10], [2, 2], [3, 3]), 'b/b.ts': counts([5, 10], [0, 2], [1, 2]) };

test('a full run replaces the total', () => {
  const delta = { 'a/a.ts': counts([1, 10], [0, 1], [0, 1]) };
  assert.deepStrictEqual(mergeCoverage(SAVED, delta, { isFull: true }), delta);
});

test('a delta run replaces only the own files of the specs that ran', () => {
  const delta = { 'b/b.ts': counts([8, 10], [2, 2], [2, 2]), 'shared/util.ts': counts([2, 10], [0, 2], [1, 3]) };
  const merged = mergeCoverage(SAVED, delta, { isFull: false, ownFiles: new Set(['b/b.ts']) });
  assert.deepStrictEqual(merged['b/b.ts'], counts([8, 10], [2, 2], [2, 2]));
  assert.deepStrictEqual(merged['shared/util.ts'], SAVED['shared/util.ts'], 'a shared file keeps the counts of all specs');
  assert.deepStrictEqual(merged['a/a.ts'], SAVED['a/a.ts'], 'a file that did not run stays');
});

test('a delta adds a file that the total does not have, and sorts the keys', () => {
  const merged = mergeCoverage(SAVED, { 'c/c.ts': counts([1, 1], [0, 0], [1, 1]) }, { isFull: false, ownFiles: new Set() });
  assert.deepStrictEqual(Object.keys(merged), ['a/a.ts', 'b/b.ts', 'c/c.ts', 'shared/util.ts']);
});
