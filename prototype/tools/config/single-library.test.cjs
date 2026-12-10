#!/usr/bin/env node
/*
 * Proves how form A finds the package.json of a library: the root package.json counts when the
 * entry is src/public-api.ts and its name is the importName. Run: npm test, or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readSingleLibrary } = require('./single-library.cjs');

/** A scratch library: root package.json plus src/public-api.ts and src/lib. */
function makeLibrary(packageJson) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'single-library-'));
  fs.mkdirSync(path.join(root, 'src/lib'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src/public-api.ts'), '');
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(packageJson));
  return root;
}

const read = (root, importName) => readSingleLibrary(
  { library: { root: '.', entry: 'src/public-api.ts', sourceDir: 'src/lib', importName } },
  { libraryRoot: root, sourceDir: path.join(root, 'src/lib') });

test('form A: the root package.json gives the version when its name is the importName', () => {
  const root = makeLibrary({ name: '@x/kit', version: '1.0.0', description: 'Kit' });
  const library = read(root, '@x/kit');
  assert.strictEqual(library.version, '1.0.0');
  assert.strictEqual(library.description, 'Kit');
  assert.strictEqual(library.root, '');
  fs.rmSync(root, { recursive: true, force: true });
});

test('form A: a root package.json of another name is not the library', () => {
  const root = makeLibrary({ name: 'workspace', version: '9.9.9' });
  const library = read(root, '@x/kit');
  assert.strictEqual(library.version, '0.0.0');
  assert.strictEqual(library.name, '@x/kit');
  fs.rmSync(root, { recursive: true, force: true });
});
