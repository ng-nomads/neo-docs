#!/usr/bin/env node
/*
 * Proves that no scan enters node_modules, also when the config has its own `exclude` list:
 * the shared walk, the TypeScript program files (components and inventory), the docs files,
 * the quality file lists, the guides and the component filter.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test, before, after } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { listFiles, withBuiltInExclude, isInPackageFolder } = require('./skip-folders.cjs');
const { readComponentRules, filterComponents } = require('./component-filter.cjs');
const { findSidecarFiles } = require('../anatomy/read-sidecars.cjs');
const { findFiles } = require('../../quality/run/library-paths.cjs');
const { selectGuides } = require('../guides/select-guides.cjs');
const { readGuidesConfig } = require('../guides/guides-config.cjs');

const FILES = [
  'README.md', 'docs/guide.md', 'docs/node_modules/pkg/guide.md', 'node_modules/pkg/README.md',
  'src/button.component.ts', 'src/button.docs.json', 'src/node_modules/pkg/index.ts', 'src/node_modules/pkg/x.docs.json',
  'node_modules/pkg/button.spec.ts', '.git/HEAD.md',
];
let root;

before(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-skip-'));
  FILES.forEach((file) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), '# x\n');
  });
});
after(() => fs.rmSync(root, { recursive: true, force: true }));

const relative = (files) => files.map((file) => path.relative(root, file).split(path.sep).join('/')).sort();

test('the walk does not enter node_modules or dot folders', () => {
  const files = relative(listFiles(root));
  assert.ok(!files.some((file) => file.includes('node_modules') || file.startsWith('.git')));
  assert.ok(files.includes('src/button.component.ts') && files.includes('docs/guide.md'));
});

test('the walk does not read a node_modules folder at all', () => {
  const read = [];
  const original = fs.readdirSync;
  fs.readdirSync = (folder, ...rest) => { read.push(String(folder)); return original(folder, ...rest); };
  try { listFiles(root); } finally { fs.readdirSync = original; }
  assert.ok(!read.some(isInPackageFolder), read.filter(isInPackageFolder).join(', '));
});

test('docs files and quality files skip node_modules', () => {
  assert.deepStrictEqual(relative(findSidecarFiles(root, 'src')), ['src/button.docs.json']);
  assert.deepStrictEqual(relative(findSidecarFiles(root, '**/*.docs.json')), ['src/button.docs.json']);
  assert.deepStrictEqual(relative(findFiles(root, /\.ts$/)), ['src/button.component.ts']);
});

test('a custom exclude adds to the built-in node_modules exclude; it does not replace it', () => {
  assert.deepStrictEqual(withBuiltInExclude(['CLAUDE.md']), ['**/node_modules/**', 'CLAUDE.md']);
  const rules = readGuidesConfig({ include: ['**/*.md'], exclude: ['CLAUDE.md'] });
  assert.ok(rules.exclude.includes('**/node_modules/**'));
  const { files } = selectGuides({ roots: { libraryRoot: root, configDir: root }, rules, componentDocs: new Set() });
  assert.deepStrictEqual([...files].sort(), ['README.md', 'docs/guide.md']);
});

test('the component filter leaves out a class in node_modules, also with a custom exclude', () => {
  const classOf = (className, file) => ({ className, metadata: { selector: className }, file: path.join(root, file) });
  const classes = [classOf('ButtonComponent', 'src/button.component.ts'), classOf('PackageComponent', 'src/node_modules/pkg/index.ts')];
  const result = filterComponents(classes, { rules: readComponentRules({ components: { exclude: ['Other*'] } }), libraryDir: root, isExported: () => true });
  assert.deepStrictEqual(result.kept.map((entry) => entry.className), ['ButtonComponent']);
});
