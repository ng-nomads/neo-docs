#!/usr/bin/env node
/*
 * Proves phase 0 of docs/MULTI-LIBRARY.md 10 on one library: the public API comes from every entry
 * point (`library.entry` and each ng-package.json `lib.entryFile`), `importFrom` names the entry point,
 * the same name in two entry points gets two ids, and an example name resolves to its entry point.
 * Reads the trial library (read-only) and the ui-charts fixture (entry file src/index.ts).
 * Run: npm test, or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const path = require('path');
const { readLibraryPlan } = require('../../config/library-plan.cjs');
const { extractLibrary } = require('../extract-library.cjs');
const { buildInventory } = require('../inventory/build-inventory.cjs');
const { listExports } = require('./read-public-api.cjs');
const { readTrial, skipWithoutTrial } = require('../../test-support/trial.cjs');

if (skipWithoutTrial(test)) return;

const trial = readTrial();
const [library] = readLibraryPlan(trial.raw, { configFile: trial.file }).libraries;
const packageJson = { name: library.name, version: library.version };
const extracted = extractLibrary({ repoRoot: trial.libraryRoot, library, packageJson, docsConfig: { stories: false, groups: { fromStories: false } } });
const inventory = buildInventory(extracted, packageJson);
const ICONS = `${library.name}/icons`;
// The names of the trial library, read from its own data: the icon entry point has two `<Prefix>SvgIcon` entities.
const PREFIX = (inventory.entities.map((entity) => /^(\w+)SvgIcon$/.exec(entity.name)).find(Boolean) || [])[1];
if (!PREFIX) throw new Error('The trial library has no <Prefix>SvgIcon export, so the test cannot find its prefix.');
const CONST_PREFIX = PREFIX.toUpperCase();
const CAMEL_PREFIX = PREFIX[0].toLowerCase() + PREFIX.slice(1);
const KEBAB_PREFIX = PREFIX.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const ICON_CONSTANT = inventory.entities.find((entity) => entity.importFrom === ICONS && new RegExp(`^${CAMEL_PREFIX}Icon[A-Z]`).test(entity.name) && entity.name !== `${CAMEL_PREFIX}IconName`).name;

test('trial: the 99 exports of the icons entry point are public with importFrom /icons', () => {
  const icons = inventory.entities.filter((entity) => entity.importFrom === ICONS);
  assert.strictEqual(icons.length, 99);
  assert.ok(icons.every((entity) => entity.entryPoint === 'icons' && entity.isPublic));
  assert.deepStrictEqual([`${PREFIX}IconName`, `${CONST_PREFIX}_ICONS`, ICON_CONSTANT].map((name) => inventory.entities.find((entity) => entity.name === name).importFrom), [ICONS, ICONS, ICONS]);
  assert.strictEqual(inventory.entities.filter((entity) => entity.importFrom === library.name).length, 470, 'the primary entry point keeps its 470 public entities (before: all public entities)');
});

test('trial: the svg icon in both entry points gives two entities; the primary one keeps its id', () => {
  const ids = inventory.entities.filter((entity) => entity.name === `${PREFIX}SvgIcon`).map((entity) => [entity.id, entity.importFrom || null, entity.entryPoint || '']);
  assert.deepStrictEqual(ids, [[`interface:${KEBAB_PREFIX}-svg-icon`, library.name, ''], [`interface:${KEBAB_PREFIX}-svg-icon-icons`, null, 'icons']]);
});

test('trial: the examples symbol table imports icon constants from /icons', () => {
  const table = new Map(listExports(extracted.context, extracted.publicApi, library).map(({ name, importFrom }) => [name, importFrom]));
  assert.strictEqual(table.get(ICON_CONSTANT), ICONS);
  assert.strictEqual(table.get('ButtonComponent'), library.name);
});

test('form A with an Nx-style entry file (src/index.ts) gives a public API', () => {
  const root = path.join(__dirname, '../fixtures/multi-library/angular-cli');
  const raw = { library: { root: '.', entry: 'projects/ui-charts/src/index.ts', sourceDir: 'projects/ui-charts/src/lib' } };
  const [charts] = readLibraryPlan(raw, { configFile: path.join(root, 'neo-docs.config.json') }).libraries;
  const result = extractLibrary({ repoRoot: trial.libraryRoot, library: charts, packageJson: { name: charts.name, version: charts.version } });
  assert.deepStrictEqual(result.gaps, []);
  assert.deepStrictEqual(result.entries.map((entry) => [entry.className, entry.isPublic, entry.importFrom]).sort(), [
    ['AxisLabelComponent', true, '@ng-nomads/ui-charts'], ['BadgeComponent', true, '@ng-nomads/ui-charts'], ['LegendComponent', true, '@ng-nomads/ui-charts'],
  ]);
});
