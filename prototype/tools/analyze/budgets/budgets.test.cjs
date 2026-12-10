#!/usr/bin/env node
/*
 * Proves the budget rules of the Angular CLI: size units (1 kb = 1000 bytes), percent of a
 * baseline, minimum and maximum limits, and the status of each budget type.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const { sizeBytes, limitsOf } = require('./budget-limits.cjs');
const { checkBudgets } = require('./budget-check.cjs');

test('sizes: b, kb, mb, gb, no unit, decimals and spaces; a wrong text is NaN', () => {
  assert.strictEqual(sizeBytes('500'), 500);
  assert.strictEqual(sizeBytes('250kb'), 250000);
  assert.strictEqual(sizeBytes('1.5 MB'), 1500000);
  assert.strictEqual(sizeBytes('2gb'), 2e9);
  assert.strictEqual(sizeBytes('12b'), 12);
  assert.ok(Number.isNaN(sizeBytes('ten kb')));
});

test('a percent is a part of the baseline; a baseline moves the maximum up and the minimum down', () => {
  assert.strictEqual(sizeBytes('10%', '200kb', 1), 220000);
  assert.strictEqual(sizeBytes('10%', '200kb', -1), 180000);
  assert.strictEqual(sizeBytes('5kb', '100kb', -1), 95000);
  assert.strictEqual(sizeBytes('10%'), 0, 'a percent with no baseline');
});

test('warning and error give a minimum and a maximum', () => {
  assert.deepStrictEqual(limitsOf({ type: 'bundle', baseline: '100kb', warning: '10%' }).map((limit) => [limit.side, limit.bytes]), [['min', 90000], ['max', 110000]]);
  assert.deepStrictEqual(limitsOf({ maximumWarning: '1kb', maximumError: '2kb' }).map((limit) => limit.severity), ['warning', 'error']);
});

const FACTS = {
  files: [
    { file: 'main-A.js', name: 'main', type: 'script', isInitial: true, raw: 1500 },
    { file: 'styles-B.css', name: 'styles', type: 'style', isInitial: true, raw: 100 },
    { file: 'chunk-C.js', name: 'page', type: 'script', isInitial: false, raw: 3000 },
  ],
  componentStyles: [{ file: 'app-D.css', raw: 120 }, { file: 'page-E.css', raw: 900 }],
};

test('each budget type is measured as the Angular CLI does, with the worst status', () => {
  const results = checkBudgets([
    { type: 'initial', maximumWarning: '1kb', maximumError: '2kb' },
    { type: 'allScript', maximumError: '4kb' },
    { type: 'all', maximumWarning: '10kb' },
    { type: 'anyScript', maximumWarning: '2kb', maximumError: '2.5kb' },
    { type: 'any', minimumWarning: '200b' },
    { type: 'anyComponentStyle', maximumWarning: '500b', maximumError: '1kb' },
    { type: 'bundle', name: 'main', maximumError: '1kb' },
    { type: 'bundle', name: 'none', minimumError: '1b' },
    { type: 'lazy', maximumError: '1kb' },
    { type: 'initial', maximumError: 'big' },
  ], FACTS);
  const summary = results.map((result) => [result.type, result.label, result.size, result.status]);
  assert.deepStrictEqual(summary, [
    ['initial', 'initial', 1600, 'warning'],
    ['allScript', 'all scripts', 4500, 'error'],
    ['all', 'all files', 4600, 'ok'],
    ['anyScript', 'chunk-C.js', 3000, 'error'],
    ['any', 'styles-B.css', 100, 'warning'],
    ['anyComponentStyle', 'page-E.css', 900, 'warning'],
    ['bundle', 'main', 1500, 'error'],
    ['bundle', 'none', 0, 'error'],
    ['lazy', 'lazy', 0, 'skipped'],
    ['initial', 'initial', 0, 'skipped'],
  ]);
  assert.strictEqual(results[3].count, 2);
  assert.strictEqual(results[3].over, 1);
});
