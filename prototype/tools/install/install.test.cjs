#!/usr/bin/env node
/*
 * The write folders and the package lookup of an installed neo-docs (work-folders.cjs, load-module.cjs).
 * Run: npm test, or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { workFolders, workFolderOf, defaultConfigFile, PACKAGE_ROOT } = require('./work-folders.cjs');
const { requireTool, angularModulesOf, resolveFrom } = require('./load-module.cjs');

const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), 'neo-docs-install-'));

test('installed: every write folder is in <project>/.neo-docs, none in the package', () => {
  process.env.NEO_DOCS_INSTALLED = '1';
  try {
    const project = scratch();
    const folders = workFolders(path.join(project, 'neo-docs.config.json'));
    assert.strictEqual(folders.base, project);
    [folders.cache, folders.home, folders.fontCache, folders.workspaces, folders.site].forEach((folder) => {
      assert.ok(folder.startsWith(path.join(project, '.neo-docs') + path.sep), folder);
    });
  } finally { delete process.env.NEO_DOCS_INSTALLED; }
});

test('checkout: the folders stay in the neo-docs folder', () => {
  process.env.NEO_DOCS_INSTALLED = '0';
  try {
    const folders = workFolders('/any/neo-docs.config.json');
    assert.deepStrictEqual([folders.base, folders.home, folders.site], [PACKAGE_ROOT, path.join(PACKAGE_ROOT, 'preview'), null]);
  } finally { delete process.env.NEO_DOCS_INSTALLED; }
});

test('no config file: a default config in .neo-docs/ finds the libraries of the project root', () => {
  const project = scratch();
  const file = defaultConfigFile(project);
  assert.strictEqual(file, path.join(project, '.neo-docs/neo-docs.config.json'));
  assert.strictEqual(JSON.parse(fs.readFileSync(file, 'utf8')).workspace.root, '..');
  assert.strictEqual(workFolderOf(file), path.join(project, '.neo-docs'));
  assert.match(fs.readFileSync(path.join(project, '.neo-docs/.gitignore'), 'utf8'), /^\*$/m);
  fs.writeFileSync(path.join(project, 'neo-docs.config.json'), '{}');
  assert.strictEqual(defaultConfigFile(project), path.join(project, 'neo-docs.config.json'));
});

test('the Angular node_modules is found from a sub-folder up (a hoisted monorepo)', () => {
  const project = scratch();
  fs.mkdirSync(path.join(project, 'node_modules/@angular/core'), { recursive: true });
  fs.writeFileSync(path.join(project, 'node_modules/@angular/core/package.json'), '{}');
  fs.mkdirSync(path.join(project, 'libs/ui'), { recursive: true });
  assert.strictEqual(angularModulesOf(path.join(project, 'libs/ui')), path.join(project, 'node_modules'));
});

test('tools come from the neo-docs dependencies; a missing package is null or a clear error', () => {
  assert.strictEqual(typeof requireTool('yaml').parse, 'function');
  assert.strictEqual(resolveFrom('no-such-package-neo', [PACKAGE_ROOT]), null);
  assert.throws(() => requireTool('no-such-package-neo'), /cannot find the package "no-such-package-neo"/);
});
