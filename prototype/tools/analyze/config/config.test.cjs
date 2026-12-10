#!/usr/bin/env node
/*
 * Proves the `analyze` config block (off by default, `enabled` must be true or false, known keys
 * only) and the choice of the application project in angular.json.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readAnalyzeConfig } = require('./analyze-config.cjs');
const { pickProject, checkBuilder, budgetsOf } = require('./app-projects.cjs');

const FIXTURE = path.join(__dirname, '../fixtures');
const CONFIG_FILE = path.join(path.sep, 'work', 'shop', 'neo-docs.config.json');

test('no analyze block: off, configuration production, the config folder is the workspace', () => {
  assert.deepStrictEqual(readAnalyzeConfig({}, CONFIG_FILE), { isEnabled: false, project: null, configuration: 'production', statsFile: null, root: path.dirname(CONFIG_FILE) });
  assert.strictEqual(readAnalyzeConfig({ analyze: { enabled: false } }, CONFIG_FILE).isEnabled, false);
});

test('enabled true, with project, configuration, statsFile and workspace.root', () => {
  const settings = readAnalyzeConfig({ workspace: { root: '../repo' }, analyze: { $comment: 'x', enabled: true, project: 'nn-shop', configuration: 'staging', statsFile: 'dist/stats.json' } }, CONFIG_FILE);
  assert.deepStrictEqual(settings, {
    isEnabled: true, project: 'nn-shop', configuration: 'staging',
    statsFile: path.join(path.sep, 'work', 'shop', 'dist/stats.json'), root: path.join(path.sep, 'work', 'repo'),
  });
});

test('a wrong value stops with one sentence that names the key', () => {
  assert.throws(() => readAnalyzeConfig({ analyze: { enabled: 'yes' } }, CONFIG_FILE), /analyze\.enabled must be true or false/);
  assert.throws(() => readAnalyzeConfig({ analyze: { enable: true } }, CONFIG_FILE), /analyze\.enable is not a known option/);
  assert.throws(() => readAnalyzeConfig({ analyze: { project: ' ' } }, CONFIG_FILE), /analyze\.project must be a text/);
  assert.throws(() => readAnalyzeConfig({ analyze: true }, CONFIG_FILE), /analyze must be an object/);
});

test('the only application project is the default; a library project is not an app', () => {
  const project = pickProject(FIXTURE, null);
  assert.strictEqual(project.name, 'nn-shop');
  assert.strictEqual(checkBuilder(project.name, project.build), '@angular/build:application');
  assert.strictEqual(budgetsOf(project.build, 'production').length, 6);
  assert.throws(() => budgetsOf(project.build, 'staging'), /no configuration "staging"/);
  assert.throws(() => pickProject(FIXTURE, 'nn-ui'), /"nn-ui" is not an application project/);
});

test('more than one app with no choice, the webpack builder and no angular.json stop with a clear line', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-apps-'));
  try {
    const app = (builder) => ({ projectType: 'application', architect: { build: { builder } } });
    fs.writeFileSync(path.join(folder, 'angular.json'), JSON.stringify({ projects: { 'nn-a': app('@angular/build:application'), 'nn-b': app('@angular-devkit/build-angular:browser') } }));
    assert.throws(() => pickProject(folder, null), /2 application projects: nn-a, nn-b\. Choose one with --project/);
    const webpack = pickProject(folder, 'nn-b');
    assert.throws(() => checkBuilder(webpack.name, webpack.build), /does not support it yet/);
    assert.throws(() => pickProject(path.join(folder, 'none'), null), /There is no angular\.json/);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
