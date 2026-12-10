#!/usr/bin/env node
/*
 * Proves the config forms and rules of docs/MULTI-LIBRARY.md 3: form A (one library), forms B and C
 * (detect, include / exclude / order, settings), the merge table, the placeholders and the errors.
 * Uses the angular-cli fixture workspace and the trial config. Run: npm test, or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { readLibraryPlan } = require('./library-plan.cjs');
const { mergeLibrarySettings, mergeBlock } = require('./merge-settings.cjs');
const { readTrial, SKIP_REASON, hasTrial } = require('../test-support/trial.cjs');

const WORKSPACE = path.join(__dirname, '../extract/fixtures/multi-library/angular-cli');
const CONFIG_FILE = path.join(WORKSPACE, 'neo-docs.config.json');
const planOf = (raw) => readLibraryPlan(raw, { configFile: CONFIG_FILE });
const errorOf = (raw) => assert.throws(() => planOf(raw), (error) => /^Config error: [^\n]+$/.test(error.message)) && null;
const messageOf = (raw) => { try { planOf(raw); } catch (error) { return error.message; } return ''; };

test('form A: the trial config gives one library, its package root and its two entry points', { skip: !hasTrial() && SKIP_REASON }, () => {
  const trial = readTrial();
  const plan = readLibraryPlan(trial.raw, { configFile: trial.file });
  assert.strictEqual(plan.form, 'library');
  const [library] = plan.libraries;
  assert.strictEqual(library.name, trial.raw.library.importName, 'the package name is the importName of the trial config');
  assert.strictEqual(library.sourceDir, trial.sourceDir);
  assert.strictEqual(library.entryPoints[0].entryFile, trial.entryFile, 'library.entry is the primary entry file');
  assert.deepStrictEqual(library.entryPoints.map((entryPoint) => entryPoint.subPath), ['', 'icons']);
  assert.strictEqual(library.settings, trial.raw, 'form A keeps the whole config as the docs config');
});

test('form B: every library of the workspace, in detection order, with default source folders', () => {
  const plan = planOf({});
  assert.strictEqual(plan.form, 'libraries');
  assert.deepStrictEqual(plan.libraries.map((library) => library.slug), ['ui-core', 'ui-forms', 'ui-charts']);
  assert.strictEqual(path.relative(WORKSPACE, plan.libraries[2].sourceDir), path.join('projects/ui-charts/src/lib'));
  assert.deepStrictEqual(plan.warnings, []);
});

test('form C: include, exclude (it wins), order, and a warning for a pattern that matches nothing', () => {
  const plan = planOf({ libraries: { include: ['@ng-nomads/ui-*'], exclude: ['@ng-nomads/ui-forms', '@ng-nomads/nothing'], order: ['@ng-nomads/ui-charts'] } });
  assert.deepStrictEqual(plan.libraries.map((library) => library.slug), ['ui-charts', 'ui-core']);
  assert.deepStrictEqual(plan.warnings, ['libraries.exclude: the pattern "@ng-nomads/nothing" matches no library']);
});

test('settings: slug, title, entry, and a manual library with root', () => {
  const plan = planOf({ libraries: { settings: {
    '@ng-nomads/ui-charts': { slug: 'charts', title: 'Charts' },
    '@ng-nomads/extra': { root: 'projects/ui-core/testing', entry: 'src/public-api.ts' },
  } } });
  const charts = plan.libraries.find((library) => library.name === '@ng-nomads/ui-charts');
  assert.deepStrictEqual([charts.slug, charts.title], ['charts', 'Charts']);
  const extra = plan.libraries.find((library) => library.name === '@ng-nomads/extra');
  assert.strictEqual(path.relative(WORKSPACE, extra.entryPoints[0].entryFile), path.join('projects/ui-core/testing/src/public-api.ts'));
});

test('merge: objects key by key, arrays replace, site keys and guides are not inherited, placeholders', () => {
  assert.deepStrictEqual(mergeBlock({ a: { b: 1, c: [1, 2] }, d: 1 }, { a: { c: [3] }, e: 2 }), { a: { b: 1, c: [3] }, d: 1, e: 2 });
  const raw = { site: { theme: {} }, guides: { include: ['docs/**/*.md'] }, components: { publicOnly: true, exclude: ['x'] }, preview: { styles: ['{lib}/a.scss'] } };
  const merged = mergeLibrarySettings(raw, { components: { exclude: ['y'] }, slug: 'core' }, { lib: '/w/core', workspace: '/w', config: '/c' });
  assert.deepStrictEqual(merged, { components: { publicOnly: true, exclude: ['y'] }, preview: { styles: ['/w/core/a.scss'] } });
});

test('errors are one sentence: library with libraries, unknown keys, site keys, unknown package, slugs', () => {
  errorOf({ library: { root: '.' }, libraries: {} });
  assert.match(messageOf({ library: { root: '.' }, libraries: {} }), /not both/);
  assert.match(messageOf({ libraries: { only: [] } }), /libraries\.only is not a known option/);
  assert.match(messageOf({ libraries: { settings: { '@ng-nomads/ui-core': { colour: 1 } } } }), /"@ng-nomads\/ui-core"\.colour is not a known option/);
  assert.match(messageOf({ libraries: { settings: { '@ng-nomads/ui-core': { site: {} } } } }), /is for the whole site/);
  assert.match(messageOf({ libraries: { settings: { '@ng-nomads/missing': { title: 'x' } } } }), /no library with this package name/);
  assert.match(messageOf({ libraries: { settings: { '@ng-nomads/ui-core': { slug: 'dashboard' } } } }), /route name of the site/);
  assert.match(messageOf({ libraries: { settings: { '@ng-nomads/ui-core': { slug: 'ui-forms' } } } }), /have the same library slug "ui-forms"/);
  assert.match(messageOf({ libraries: { include: '@ng-nomads/*' } }), /must be a list of package names/);
});

test('an excluded library may still have settings (no error)', () => {
  const plan = planOf({ libraries: { exclude: ['@ng-nomads/ui-charts'], settings: { '@ng-nomads/ui-charts': { slug: 'charts' } } } });
  assert.deepStrictEqual(plan.libraries.map((library) => library.slug), ['ui-core', 'ui-forms']);
  assert.ok(fs.existsSync(CONFIG_FILE));
});
