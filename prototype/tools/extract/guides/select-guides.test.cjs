#!/usr/bin/env node
/*
 * Proves which markdown files are guides: include, exclude, component docs, {config}/ files,
 * warnings, and the folders that the walk enters.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test, before, after } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { selectGuides, guideWatchFolders, reachOf, componentDocFiles } = require('./select-guides.cjs');
const { readGuidesConfig } = require('./guides-config.cjs');

const FILES = [
  'README.md', 'CONTRIBUTING.md', 'CLAUDE.md', 'docs/a.md', 'docs/ADR/My Topic/ADR.md', 'docs/node_modules/x.md',
  'node_modules/pkg/README.md', 'dist/README.md', 'src/lib/button/README.md', 'config/architecture/x.md',
];
let scratchFolder;
let roots;

before(() => {
  scratchFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-guides-'));
  FILES.forEach((file) => {
    fs.mkdirSync(path.dirname(path.join(scratchFolder, file)), { recursive: true });
    fs.writeFileSync(path.join(scratchFolder, file), `# ${file}\n`);
  });
  roots = { libraryRoot: scratchFolder, configDir: path.join(scratchFolder, 'config') };
});
after(() => fs.rmSync(scratchFolder, { recursive: true, force: true }));

const run = (guides, componentDocs) => selectGuides({ roots, rules: readGuidesConfig(guides), componentDocs });

test('the default include picks the root files and docs, never node_modules or dist; a missing default is not a warning', () => {
  const { files, problems } = run({});
  assert.deepStrictEqual([...files].sort(), ['CONTRIBUTING.md', 'README.md', 'docs/ADR/My Topic/ADR.md', 'docs/a.md']);
  assert.ok(!files.includes('CLAUDE.md'));
  assert.ok(!files.some((file) => /node_modules|dist/.test(file)));
  assert.deepStrictEqual(problems, []);
  assert.deepStrictEqual(run({ include: ['README.md', 'CHANGELOG.md'] }).problems, ['guides: the include pattern "CHANGELOG.md" matches no markdown file']);
});

test('*.md picks CLAUDE.md, a user exclude drops it again', () => {
  assert.ok(run({ include: ['*.md'] }).files.includes('CLAUDE.md'));
  const { files, problems } = run({ include: ['*.md'], exclude: ['CLAUDE.md'] });
  assert.deepStrictEqual([...files].sort(), ['CONTRIBUTING.md', 'README.md']);
  assert.deepStrictEqual(problems, []);
});

test('component docs are dropped', () => {
  const { files } = run({ include: ['src/**/*.md', 'README.md'] }, new Set(['src/lib/button/README.md']));
  assert.deepStrictEqual(files, ['README.md']);
  assert.deepStrictEqual(run({ include: ['src/**/*.md'] }).files, ['src/lib/button/README.md']);
});

test('{config}/ files come back with the prefix', () => {
  const { files, problems } = run({ include: ['{config}/architecture/*.md'] });
  assert.deepStrictEqual(files, ['{config}/architecture/x.md']);
  assert.deepStrictEqual(problems, []);
});

test('an include pattern that matches nothing warns', () => {
  const { problems } = run({ include: ['README.md', 'guides/**/*.md'] });
  assert.deepStrictEqual(problems, ['guides: the include pattern "guides/**/*.md" matches no markdown file']);
});

test('a user exclude that removes nothing warns, the default excludes never do', () => {
  const { problems } = run({ include: ['README.md'], exclude: ['**/legacy/**'] });
  assert.deepStrictEqual(problems, ['guides: the exclude pattern "**/legacy/**" removes no file']);
  assert.deepStrictEqual(run({ include: ['README.md'] }).problems, []);
});

test('reachOf: the folder before the first wildcard and the depth', () => {
  assert.deepStrictEqual(reachOf('docs/**/*.md'), { prefix: 'docs', isDeep: true });
  assert.deepStrictEqual(reachOf('*.md'), { prefix: '', isDeep: false });
  assert.deepStrictEqual(reachOf('docs/*.md'), { prefix: 'docs', isDeep: false });
  assert.deepStrictEqual(reachOf('docs/a/b.md'), { prefix: 'docs/a', isDeep: false });
});

test('a folder that no include can reach is not walked', () => {
  const hidden = path.join(scratchFolder, 'secret');
  fs.mkdirSync(hidden);
  fs.writeFileSync(path.join(hidden, 'x.md'), '# x\n');
  fs.chmodSync(hidden, 0o000);
  try {
    assert.deepStrictEqual(run({ include: ['docs/*.md'] }).files, ['docs/a.md']);
  } finally {
    fs.chmodSync(hidden, 0o755);
    fs.rmSync(hidden, { recursive: true, force: true });
  }
});

test('guideWatchFolders gives the fixed folder of each include and skips missing ones', () => {
  const folders = guideWatchFolders(roots, ['README.md', 'docs/**/*.md', '{config}/architecture/*.md', 'nothing/**/*.md']);
  assert.deepStrictEqual(folders, [
    { folder: scratchFolder, isRecursive: false },
    { folder: path.join(scratchFolder, 'docs'), isRecursive: true },
    { folder: path.join(scratchFolder, 'config', 'architecture'), isRecursive: false },
  ]);
});

test('componentDocFiles gives the doc files relative to the library root', () => {
  const entries = [{ path: 'lib/button/button.component.ts', docs: [{ file: 'README.md' }] }, { path: 'lib/x/x.ts' }];
  const files = componentDocFiles(entries, { libraryRoot: scratchFolder, sourceDir: path.join(scratchFolder, 'src') });
  assert.deepStrictEqual([...files], ['src/lib/button/README.md']);
});
