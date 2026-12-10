// Proves the size texts (1 kB = 1000 bytes), the table sort and the treemap levels of the Bundle page.
// Run: npm test (node --test).
import { test } from 'node:test';
import assert from 'node:assert';
import { formatBytes, formatPercent } from './size-format.js';
import { sortRows, toggleSort, sortOf } from './table-sort.js';
import { treemapLevel } from './treemap-model.js';

test('byte texts: B, kB with one decimal, MB with two', () => {
  assert.deepStrictEqual([0, 999, 1000, 70849, 260428, 1250000, -5, undefined].map(formatBytes),
    ['0 B', '999 B', '1.0 kB', '70.8 kB', '260.4 kB', '1.25 MB', '0 B', '0 B']);
});

test('percent texts: one decimal, a very small part, no total', () => {
  assert.strictEqual(formatPercent(1, 8), '12.5 %');
  assert.strictEqual(formatPercent(1, 10000), '< 0.1 %');
  assert.strictEqual(formatPercent(5, 0), '0 %');
});

test('sorting: numbers biggest first, text A to Z, a second click turns it, equal values keep order', () => {
  const rows = [{ name: 'b', raw: 2 }, { name: 'a', raw: 9 }, { name: 'c', raw: 2 }];
  assert.deepStrictEqual(sortRows(rows, sortOf('chunks')).map((row) => row.name), ['a', 'b', 'c']);
  assert.deepStrictEqual(sortRows(rows, toggleSort('chunks', 'name', false)).map((row) => row.name), ['a', 'b', 'c']);
  assert.deepStrictEqual(sortRows(rows, toggleSort('chunks', 'name', false)).map((row) => row.name), ['c', 'b', 'a']);
  assert.deepStrictEqual(sortRows(rows, toggleSort('chunks', 'raw', true)).map((row) => row.name), ['a', 'b', 'c']);
  assert.deepStrictEqual(sortRows(rows, toggleSort('chunks', 'raw', true)).map((row) => row.name), ['b', 'c', 'a']);
});

const REPORT = {
  totals: { all: { raw: 130 } },
  chunks: [
    { file: 'main.js', isInitial: true, routes: [], raw: 100, packages: [{ name: '@angular/core', kind: 'package', raw: 70, files: Array.from({ length: 70 }, (_, index) => ({ path: `f${index}.mjs`, raw: 1 })) }, { name: 'your code', kind: 'own', raw: 30, files: [{ path: 'src/main.ts', raw: 30 }] }] },
    { file: 'chunk.js', isInitial: false, routes: ['/a'], raw: 30, packages: [] },
  ],
};

test('treemap levels: all files, a chunk, a package (at most 60 tiles); an unknown path gives the top', () => {
  const top = treemapLevel(REPORT, []);
  assert.deepStrictEqual(top.tiles.map((tile) => [tile.label, tile.detail, tile.kind, tile.canOpen]), [['main.js', 'initial', 'initial', true], ['chunk.js', 'lazy · /a', 'lazy', false]]);
  const chunk = treemapLevel(REPORT, ['main.js']);
  assert.deepStrictEqual(chunk.crumbs.map((crumb) => crumb.label), ['All files', 'main.js']);
  assert.strictEqual(chunk.total, 100);
  const files = treemapLevel(REPORT, ['main.js', '@angular/core']);
  assert.strictEqual(files.tiles.length, 60);
  assert.deepStrictEqual(files.tiles[59], { key: '', label: '11 smaller items', detail: '', value: 11, kind: 'rest', canOpen: false });
  assert.strictEqual(files.tiles.reduce((sum, tile) => sum + tile.value, 0), 70);
  assert.strictEqual(treemapLevel(REPORT, ['gone.js']).crumbs.length, 1);
});
