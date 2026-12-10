#!/usr/bin/env node
/*
 * Proves library detection (docs/MULTI-LIBRARY.md 2) on the three fixture workspaces against
 * fixtures/multi-library/expected.json, and on the trial library (one library, two entry points).
 * No TypeScript program: detection only reads files. Run: npm test, or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { detectLibraries } = require('./find-libraries.cjs');
const { createFileOwner } = require('./file-owner.cjs');
const { assignSlugs, slugProblem } = require('./library-slugs.cjs');
const { stripComments, readPnpmPackages } = require('./read-json.cjs');
const { readTrial, SKIP_REASON, hasTrial } = require('../../test-support/trial.cjs');

const FIXTURES = path.join(__dirname, '../fixtures/multi-library');
const EXPECTED = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'expected.json'), 'utf8'));
const relative = (workspace, file) => path.relative(path.join(FIXTURES, workspace), file).split(path.sep).join('/');
const importPaths = (library) => library.entryPoints.map((entryPoint) => entryPoint.importPath);

for (const workspace of ['angular-cli', 'nx', 'workspaces']) {
  test(`${workspace}: the source, the libraries and the skipped projects of expected.json`, () => {
    const expected = EXPECTED[workspace];
    const found = detectLibraries(path.join(FIXTURES, workspace));
    assert.strictEqual(found.detectedFrom, expected.detectedFrom);
    assert.deepStrictEqual(found.skipped, expected.skipped);
    assert.deepStrictEqual(found.libraries.map((library) => library.slug), expected.libraries.map((library) => library.slug));
    expected.libraries.forEach((want, index) => {
      const library = found.libraries[index];
      assert.strictEqual(library.name, want.package);
      if (want.version) assert.strictEqual(library.version, want.version);
      if (want.root) assert.strictEqual(library.root, want.root);
      const wantPaths = want.entryPoints.map((entryPoint) => (typeof entryPoint === 'string' ? entryPoint : entryPoint.importPath));
      assert.deepStrictEqual(importPaths(library), wantPaths);
      want.entryPoints.filter((entryPoint) => entryPoint.entryFile).forEach((entryPoint, at) => {
        assert.strictEqual(relative(workspace, library.entryPoints[at].entryFile), entryPoint.entryFile, 'lib.entryFile is read, not guessed');
      });
    });
  });
}

test('angular-cli: the angular.json prefix, and dependsOn from package.json', () => {
  const found = detectLibraries(path.join(FIXTURES, 'angular-cli'));
  assert.deepStrictEqual(found.libraries.map((library) => library.selectorPrefix), ['nn', 'nn', 'nn']);
  assert.deepStrictEqual(found.libraries.find((library) => library.slug === 'ui-forms').dependsOn, ['ui-core']);
});

test('the trial gives one library with two entry points', { skip: !hasTrial() && SKIP_REASON }, () => {
  const found = detectLibraries(readTrial().libraryRoot);
  assert.strictEqual(found.detectedFrom, 'angular.json');
  assert.strictEqual(found.libraries.length, 1);
  const name = readTrial().raw.library.importName;
  assert.deepStrictEqual(importPaths(found.libraries[0]), [name, `${name}/icons`]);
});

test('a file belongs to the entry point with the longest folder', () => {
  const library = { slug: 'ui-core' };
  const root = path.join(os.tmpdir(), 'ui-core');
  const owner = createFileOwner([
    { importPath: '@ng-nomads/ui-core', subPath: '', folder: root, library },
    { importPath: '@ng-nomads/ui-core/icons', subPath: 'icons', folder: path.join(root, 'icons'), library },
  ]);
  assert.strictEqual(owner.ownerOf(path.join(root, 'icons/src/lib/icon.ts')).subPath, 'icons');
  assert.strictEqual(owner.ownerOf(path.join(root, 'src/lib/button.ts')).subPath, '');
  assert.strictEqual(owner.ownerOf(path.join(os.tmpdir(), 'other/x.ts')), null);
});

test('slugs: the last part of the name; the full name when two collide; reserved and wrong slugs are reported', () => {
  const libraries = assignSlugs([{ name: '@ng-nomads/core' }, { name: '@other/core' }, { name: '@ng-nomads/ui-forms' }]);
  assert.deepStrictEqual(libraries.map((library) => library.slug), ['ng-nomads-core', 'other-core', 'ui-forms']);
  assert.match(slugProblem('guides'), /route name/);
  assert.match(slugProblem('UI_Core'), /a-z, 0-9/);
  assert.strictEqual(slugProblem('ui-core'), null);
});

test('workspace files: comments and trailing commas in JSON, and the pnpm list form', () => {
  assert.deepStrictEqual(JSON.parse(stripComments('{ // a\n "url": "https://x", /* b */ "list": [1, 2,], }')), { url: 'https://x', list: [1, 2] });
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-docs-pnpm-'));
  try {
    fs.writeFileSync(path.join(folder, 'pnpm-workspace.yaml'), "packages:\n  - 'packages/*'\n  - \"libs/**\" # all\nother: 1\n");
    assert.deepStrictEqual(readPnpmPackages(path.join(folder, 'pnpm-workspace.yaml')), ['packages/*', 'libs/**']);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
