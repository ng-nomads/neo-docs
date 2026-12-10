#!/usr/bin/env node
/*
 * Proves the analysis of the fixture build: totals, initial and lazy files, routes (also of a
 * shared lazy chunk), parts that add up to each chunk, packages, the biggest inputs, budgets, the
 * same bytes on a second run, no absolute path, and `neo-docs analyze` with a stats file.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { buildReport } = require('./build-report.cjs');
const { runAnalysis } = require('./run-analysis.cjs');

const FIXTURE = path.join(__dirname, '../fixtures');
const METAFILE = JSON.parse(fs.readFileSync(path.join(FIXTURE, 'browser-stats.json'), 'utf8'));
const report = () => buildReport({ metafile: METAFILE, outputFolder: path.join(FIXTURE, 'browser'), root: FIXTURE, about: { project: 'nn-shop' } });

test('initial and lazy totals are the sums of their measured files', () => {
  const { report: result } = report();
  const initial = result.chunks.filter((chunk) => chunk.isInitial);
  assert.deepStrictEqual(initial.map((chunk) => chunk.file), ['main-AAAAAAAA.js', 'styles-STYLESAA.css', 'chunk-SHAREDAA.js']);
  assert.strictEqual(result.totals.initial.raw, 1200 + 80 + 64);
  assert.strictEqual(result.totals.initial.raw, initial.reduce((sum, chunk) => sum + chunk.raw, 0));
  assert.strictEqual(result.totals.lazy.files, 5);
  assert.strictEqual(result.totals.all.raw, result.totals.initial.raw + result.totals.lazy.raw);
  result.chunks.forEach((chunk) => assert.ok(chunk.gzip > 0 && chunk.brotli > 0, chunk.file));
  assert.ok(!result.chunks.some((chunk) => chunk.file === 'app-COMPSTYL.css'), 'a component stylesheet is not a file on disk');
});

test('each lazy chunk has its route; a shared lazy chunk has the routes of its users', () => {
  const routes = Object.fromEntries(report().report.chunks.map((chunk) => [chunk.file, chunk.routes]));
  assert.deepStrictEqual(routes['chunk-REPORTSA.js'], ['/reports']);
  assert.deepStrictEqual(routes['chunk-ADMINAAA.js'], ['/admin']);
  assert.deepStrictEqual(routes['chunk-USERSAAA.js'], ['/admin/users']);
  assert.deepStrictEqual(routes['chunk-UTILAAAA.js'], ['/admin', '/reports']);
  assert.deepStrictEqual(routes['chunk-HOMEAAAA.js'], ['/']);
  assert.deepStrictEqual(routes['main-AAAAAAAA.js'], []);
});

test('the parts of each chunk add up to its raw size; packages and inputs over all chunks', () => {
  const { report: result, facts } = report();
  result.chunks.forEach((chunk) => assert.strictEqual(chunk.packages.reduce((sum, part) => sum + part.raw, 0), chunk.raw, chunk.file));
  const names = result.packages.map((item) => item.name);
  assert.deepStrictEqual(names.slice(0, 2), ['your code', '@angular/core']);
  ['chart-lite', 'rxjs', '@scope/inner', 'angular (generated)'].forEach((name) => assert.ok(names.includes(name), name));
  assert.strictEqual(result.packages.reduce((sum, item) => sum + item.raw, 0), result.totals.all.raw);
  assert.strictEqual(result.inputs.length, 13);
  assert.deepStrictEqual(result.inputs[0], { path: 'fesm2022/core.mjs', package: '@angular/core', kind: 'package', raw: 720, chunks: ['main-AAAAAAAA.js'] });
  assert.deepStrictEqual(facts.componentStyles, [{ file: 'app-COMPSTYL.css', raw: 300 }]);
});

test('the same input gives the same bytes, and the analysis names no absolute path', () => {
  const first = JSON.stringify(report().report);
  assert.strictEqual(JSON.stringify(report().report), first);
  assert.ok(!first.includes(FIXTURE), 'no path of the machine');
});

test('neo-docs analyze with a stats file: analyze.json with the budgets of angular.json', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-analyze-'));
  try {
    const configFile = path.join(folder, 'neo-docs.config.json');
    fs.writeFileSync(configFile, JSON.stringify({ workspace: { root: FIXTURE }, analyze: { statsFile: path.join(FIXTURE, 'browser-stats.json') } }));
    const result = runAnalysis({ configFile, outFolder: path.join(folder, 'out') });
    assert.strictEqual(result.file, path.join(folder, 'out/analyze.json'));
    assert.strictEqual(result.settings.isEnabled, false);
    const written = JSON.parse(fs.readFileSync(result.file, 'utf8'));
    assert.strictEqual(written.project, 'nn-shop');
    assert.strictEqual(written.configuration, 'production');
    assert.deepStrictEqual(written.budgets.map((budget) => [budget.type, budget.status]), [
      ['initial', 'warning'], ['anyComponentStyle', 'error'], ['bundle', 'warning'], ['allScript', 'ok'], ['anyScript', 'warning'], ['unknownType', 'skipped'],
    ]);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
