#!/usr/bin/env node
/*
 * Proves the metafile readers: who owns an input (scoped, nested and pnpm packages, your code,
 * component styles, generated inputs, no absolute path), the scaled parts of a chunk, the initial
 * files from index.html and the static imports, the chunk names and the routes of lazy chunks.
 * Fixture: ../fixtures (a small metafile, index.html, output files and two routes files).
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { ownerOf } = require('./input-owner.cjs');
const { chunkParts, shareOut } = require('./chunk-parts.cjs');
const { indexReferences, initialOutputs, chunkName } = require('./chunk-graph.cjs');
const { routesOfInputs, joinRoute } = require('./route-names.cjs');

const FIXTURE = path.join(__dirname, '../fixtures');
const ROOT = path.join(path.sep, 'work', 'shop');
const META = JSON.parse(fs.readFileSync(path.join(FIXTURE, 'browser-stats.json'), 'utf8'));
const HTML = fs.readFileSync(path.join(FIXTURE, 'browser/index.html'), 'utf8');

test('a package input: scoped, plain, nested node_modules and pnpm paths', () => {
  assert.deepStrictEqual(ownerOf('node_modules/@angular/core/fesm2022/core.mjs', ROOT), { kind: 'package', name: '@angular/core', file: 'fesm2022/core.mjs' });
  assert.deepStrictEqual(ownerOf('node_modules/rxjs/dist/esm/index.js', ROOT), { kind: 'package', name: 'rxjs', file: 'dist/esm/index.js' });
  assert.strictEqual(ownerOf('node_modules/a-lib/node_modules/@scope/inner/index.js', ROOT).name, '@scope/inner');
  assert.strictEqual(ownerOf('node_modules/.pnpm/@angular+core@22.3.3_rxjs@7.8.2/node_modules/@angular/core/fesm2022/core.mjs', ROOT).name, '@angular/core');
  assert.strictEqual(ownerOf('../../node_modules/.pnpm/rxjs@7.8.2/node_modules/rxjs/dist/esm/index.js', ROOT).name, 'rxjs');
  assert.strictEqual(ownerOf('node_modules\\@scope\\pkg\\index.js', ROOT).name, '@scope/pkg');
});

test('your code, component styles and generated inputs; no absolute path stays', () => {
  assert.deepStrictEqual(ownerOf('src/app/app.ts', ROOT), { kind: 'own', name: 'your code', file: 'src/app/app.ts' });
  assert.deepStrictEqual(ownerOf(`angular:styles/component:css;3b3a;${path.join(ROOT, 'src/app/app.ts')}`, ROOT), { kind: 'own', name: 'your code', file: 'src/app/app.ts (styles)' });
  assert.deepStrictEqual(ownerOf('angular:styles/global:styles', ROOT), { kind: 'generated', name: 'angular (generated)', file: 'angular:styles/global:styles' });
  assert.strictEqual(ownerOf('<runtime>', ROOT).kind, 'generated');
  assert.strictEqual(ownerOf(path.join(ROOT, 'src/main.ts'), ROOT).file, 'src/main.ts');
  const outside = ownerOf(path.join(path.sep, 'home', 'someone', 'shared', 'lib', 'util.ts'), ROOT);
  assert.deepStrictEqual(outside, { kind: 'own', name: 'your code', file: '(outside)/lib/util.ts' });
  const virtual = ownerOf(`angular:jit;${path.join(path.sep, 'home', 'someone', 'x', 'y.ts')}`, ROOT);
  assert.ok(!virtual.file.includes('someone'), virtual.file);
});

test('shareOut gives whole bytes in proportion that add up to the total', () => {
  assert.deepStrictEqual(shareOut([1, 1, 1], 10), [4, 3, 3]);
  assert.deepStrictEqual(shareOut([0, 0], 5), [0, 0]);
  const parts = shareOut([328, 17, 5, 1], 260);
  assert.strictEqual(parts.reduce((a, b) => a + b, 0), 260);
});

test('the parts of a chunk are scaled to its raw size, per package and file, biggest first', () => {
  const parts = chunkParts(META.outputs['main-AAAAAAAA.js'], 1200, ROOT);
  assert.strictEqual(parts.metafileBytes, 1500);
  assert.deepStrictEqual(parts.packages.map((item) => [item.name, item.raw]), [['@angular/core', 720], ['rxjs', 240], ['your code', 240]]);
  assert.strictEqual(parts.packages.reduce((sum, item) => sum + item.raw, 0), 1200);
  assert.deepStrictEqual(parts.packages[2].files.map((file) => file.path), ['src/app/app.routes.ts', 'src/main.ts']);
  const styles = chunkParts(META.outputs['styles-STYLESAA.css'], 80, ROOT);
  assert.deepStrictEqual(styles.packages.map((item) => item.name), ['your code'], 'a part with 0 bytes is left out');
});

test('initial files: index.html scripts, styles and preloads, and their static imports', () => {
  assert.deepStrictEqual(indexReferences(HTML), ['styles-STYLESAA.css', 'chunk-SHAREDAA.js', 'main-AAAAAAAA.js']);
  assert.deepStrictEqual([...initialOutputs(META, HTML)].sort(), ['chunk-SHAREDAA.js', 'main-AAAAAAAA.js', 'styles-STYLESAA.css']);
});

test('chunk names follow the Angular CLI table', () => {
  assert.strictEqual(chunkName('main-AAAAAAAA.js', META.outputs['main-AAAAAAAA.js']), 'main');
  assert.strictEqual(chunkName('chunk-ADMINAAA.js', META.outputs['chunk-ADMINAAA.js']), 'admin-routes');
  assert.strictEqual(chunkName('chunk-UTILAAAA.js', META.outputs['chunk-UTILAAAA.js']), '');
});

test('the route of each lazy entry file, with the parent routes and a lazy routes file in front', () => {
  const routes = routesOfInputs(META, (input) => { const file = path.join(FIXTURE, input); return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null; });
  assert.deepStrictEqual(Object.fromEntries(routes), {
    'src/app/home.ts': '/', 'src/app/reports/reports.ts': '/reports', 'src/app/admin/admin.routes.ts': '/admin', 'src/app/admin/users.ts': '/admin/users',
  });
  assert.strictEqual(joinRoute(['', 'a/', '', 'b']), '/a/b');
});
