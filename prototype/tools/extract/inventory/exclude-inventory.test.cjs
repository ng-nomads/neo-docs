#!/usr/bin/env node
/*
 * Proves `relations.exclude` on the fixture library: the package nodes and every edge to them are
 * gone, the library's own edges stay, and `stats.hiddenExternals` says what was hidden.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const path = require('path');
const { extractLibrary } = require('../extract-library.cjs');
const { buildInventory } = require('./build-inventory.cjs');
const { readTrial, skipWithoutTrial } = require('../../test-support/trial.cjs');

if (skipWithoutTrial(test)) return;

const libraryDir = path.join(__dirname, 'fixture-library');
const packageJson = { name: 'fixture-lib', version: '1.0.0' };
const docsConfig = { components: { exclude: ['fx-hidden-list'] } };
const extracted = extractLibrary({ repoRoot: readTrial().libraryRoot, libraryDir, packageJson, entryFile: path.join(libraryDir, 'public-api.ts'), docsConfig });
const inventoryWith = (exclude) => buildInventory(extracted, packageJson, { exclude });
const packagesOf = (inventory) => new Set(inventory.externals.map((external) => external.package));

test('no pattern: nothing is hidden and the stats have no hiddenExternals', () => {
  const inventory = inventoryWith([]);
  assert.strictEqual(inventory.stats.hiddenExternals, undefined);
  assert.ok(packagesOf(inventory).has('@angular/common'));
  assert.deepStrictEqual(inventory, buildInventory(extracted, packageJson), 'the default rules are the same as no rules');
});

test('a package pattern removes its nodes and every edge to them, and fills the stats', () => {
  const before = inventoryWith([]);
  const inventory = inventoryWith(['@angular/common']);
  const common = before.externals.filter((external) => external.package === '@angular/common');
  assert.ok(common.length >= 3, 'the fixture uses CommonModule, NgIf and UpperCasePipe');
  assert.ok(!packagesOf(inventory).has('@angular/common'));
  const ids = new Set(common.map((external) => external.id));
  assert.ok(!inventory.edges.some((edge) => ids.has(edge.to) || ids.has(edge.from)));
  assert.deepStrictEqual(inventory.stats.hiddenExternals, { count: common.length, patterns: ['@angular/common'] });
  assert.strictEqual(inventory.edges.length, before.edges.filter((edge) => !ids.has(edge.to)).length);
  assert.strictEqual(inventory.stats.totals.edges, inventory.edges.length);
  assert.strictEqual(inventory.stats.totals.externals, inventory.externals.length);
  assert.strictEqual(inventory.stats.packages['@angular/common'], undefined);
  assert.ok(inventory.edges.some((edge) => edge.from === 'component:fx-row' && edge.to === 'service:row'), 'the edges inside the library stay');
});

test('the symbol form hides one item, and own declarations stay', () => {
  const inventory = inventoryWith(['@angular/common#CommonModule', '*#Hidden*', 'fixture-lib']);
  assert.ok(!inventory.externals.some((external) => external.name === 'CommonModule'));
  assert.ok(inventory.externals.some((external) => external.name === 'NgIf'), 'the other items of the package stay');
  assert.ok(inventory.externals.some((external) => external.name === 'HiddenListComponent'), 'an own declaration is never hidden');
  assert.strictEqual(inventory.stats.hiddenExternals.count, 1);
});
