#!/usr/bin/env node
/*
 * Proves the library inventory: kinds, public state, ids, kind essentials, the relation graph and
 * the counts. It reads fixture-library/ with the TypeScript and Angular of the library repo (read-only).
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const path = require('path');
const { extractLibrary } = require('../extract-library.cjs');
const { buildInventory } = require('./build-inventory.cjs');
const { countKinds } = require('./count-inventory.cjs');
const { kebabCase } = require('./declarations/assign-ids.cjs');
const { readTrial, skipWithoutTrial } = require('../../test-support/trial.cjs');

if (skipWithoutTrial(test)) return;

const repoRoot = readTrial().libraryRoot;
const libraryDir = path.join(__dirname, 'fixture-library');
const packageJson = { name: 'fixture-lib', version: '1.0.0' };
const docsConfig = { components: { exclude: ['fx-hidden-list'] } };

const extracted = extractLibrary({ repoRoot, libraryDir, packageJson, entryFile: path.join(libraryDir, 'public-api.ts'), docsConfig });
const inventory = buildInventory(extracted, packageJson);
const byId = new Map(inventory.entities.map((entity) => [entity.id, entity]));
const edgesFrom = (id, type) => inventory.edges.filter((edge) => edge.from === id && edge.type === type).map((edge) => edge.to).sort();

test('every declaration gets its kind and a <kind>:<slug> id', () => {
  const kinds = Object.fromEntries(inventory.entities.map((entity) => [entity.name, entity.kind]));
  assert.deepStrictEqual(kinds, {
    RowComponent: 'component', PageComponent: 'component', HighlightDirective: 'directive', ShoutPipe: 'pipe',
    RowService: 'service', ROW_TOKEN: 'token', RowGuard: 'guard', rowAccessGuard: 'guard', rowResolver: 'resolver',
    rowInterceptor: 'interceptor', BaseRow: 'interface', Row: 'interface', HiddenModel: 'interface', Tone: 'type',
    Size: 'enum', Owner: 'class', makeRow: 'function', ROW_LIMIT: 'constant',
  });
  assert.ok(byId.has('service:row') && byId.has('guard:row') && byId.has('token:row-token') && byId.has('component:fx-row'));
  assert.strictEqual(kebabCase('ACMEButtonNav'), 'acme-button-nav');
  assert.strictEqual(kebabCase('DATE_PICKER_SIZE'), 'date-picker-size');
});

test('public state, import path, doc summary and deprecated flag', () => {
  assert.strictEqual(byId.get('interface:row').isPublic, true);
  assert.strictEqual(byId.get('interface:row').importFrom, 'fixture-lib');
  assert.strictEqual(byId.get('interface:hidden-model').isPublic, false);
  assert.strictEqual(byId.get('interface:hidden-model').importFrom, undefined);
  assert.strictEqual(byId.get('interface:row').summary, 'One table row.');
  assert.strictEqual(byId.get('interface:row').path, 'models.ts');
  assert.strictEqual(byId.get('type:tone').deprecated, true);
  assert.strictEqual(byId.get('interface:row').deprecated, undefined);
  assert.ok(!byId.has('component:fx-hidden-list'), 'the config rules drop the hidden list');
});

test('kind essentials: members, enum values, service methods, token type, functional guards', () => {
  const row = byId.get('interface:row');
  assert.deepStrictEqual(row.members.map((member) => [member.name, member.optional]), [['title', false], ['size', true], ['owner', false], ['pick', false]]);
  assert.deepStrictEqual(byId.get('enum:size').members, [{ name: 'Small', value: 'small' }, { name: 'Large', value: 'large' }]);
  const service = byId.get('service:row');
  assert.strictEqual(service.providedIn, 'root');
  assert.deepStrictEqual(service.methods.map((method) => method.name), ['load'], 'protected and private members are left out');
  assert.match(service.methods[0].signature, /\(id: string\): Row\[\]/);
  assert.strictEqual(byId.get('token:row-token').type, 'Row');
  assert.deepStrictEqual([byId.get('guard:row-access').isFunctional, byId.get('guard:row-access').type], [true, 'CanActivateFn']);
  assert.strictEqual(byId.get('type:tone').definition, "'calm' | 'loud'");
  assert.strictEqual(byId.get('pipe:shout').pipeName, 'shout');
  assert.strictEqual(byId.get('component:fx-row').entryId, 'fx-row');
});

test('code edges: extends, implements, injects, provides, host directive, content query', () => {
  assert.deepStrictEqual(edgesFrom('interface:row', 'extends'), ['interface:base-row']);
  assert.deepStrictEqual(edgesFrom('guard:row', 'implements'), ['external:@angular/router#CanActivate']);
  assert.deepStrictEqual(edgesFrom('guard:row', 'injects'), ['service:row']);
  assert.deepStrictEqual(edgesFrom('service:row', 'injects'), ['token:row-token']);
  assert.deepStrictEqual(edgesFrom('resolver:row', 'injects'), ['service:row']);
  assert.deepStrictEqual(edgesFrom('component:fx-row', 'provides'), ['service:row']);
  assert.deepStrictEqual(edgesFrom('component:fx-row', 'host-directive'), ['directive:fxHighlight']);
  assert.deepStrictEqual(edgesFrom('component:fx-row', 'content-query'), ['directive:fxHighlight']);
  assert.deepStrictEqual(edgesFrom('pipe:shout', 'implements'), ['external:@angular/core#PipeTransform']);
});

test('template edges: library selectors, pipes, and package selectors from an imported NgModule', () => {
  const used = edgesFrom('component:fx-row', 'uses-in-template');
  assert.ok(used.includes('directive:fxHighlight') && used.includes('pipe:shout'), used.join(' '));
  assert.ok(used.includes('external:@angular/common#NgIf') && used.includes('external:@angular/common#UpperCasePipe'), used.join(' '));
  assert.ok(!used.includes('external:@angular/common#NgClass'), 'an export of the module that the template does not use');
  assert.ok(edgesFrom('component:fx-row', 'imports').includes('external:@angular/common#CommonModule'));
  const excluded = inventory.externals.find((external) => external.name === 'HiddenListComponent');
  assert.deepStrictEqual(excluded, { id: 'external:fixture-lib#HiddenListComponent', name: 'HiddenListComponent', package: 'fixture-lib', isExcluded: true });
  assert.ok(edgesFrom('component:fx-page', 'uses-in-template').includes(excluded.id));
});

test('type edges: input and output types, member types, signature types, token types', () => {
  assert.deepStrictEqual(edgesFrom('component:fx-row', 'input-type'), ['enum:size', 'interface:row']);
  assert.deepStrictEqual(edgesFrom('component:fx-row', 'output-type'), ['interface:row']);
  assert.deepStrictEqual(edgesFrom('interface:row', 'member-type'), ['class:owner', 'enum:size']);
  assert.deepStrictEqual(edgesFrom('interface:row', 'param-type'), ['type:tone']);
  assert.deepStrictEqual(edgesFrom('service:row', 'return-type'), ['interface:row']);
  assert.deepStrictEqual(edgesFrom('function:make-row', 'return-type'), ['interface:row']);
  assert.deepStrictEqual(edgesFrom('token:row-token', 'type-reference'), ['interface:row']);
  const input = inventory.edges.find((edge) => edge.type === 'input-type' && edge.to === 'enum:size');
  assert.strictEqual(input.via, 'size');
});

test('counts per kind, public and internal, undocumented, deprecated; edges are unique and sorted', () => {
  const { byKind, totals, edgesByType } = inventory.stats;
  assert.deepStrictEqual(byKind.interface, { total: 3, public: 2, internal: 1, deprecated: 0, undocumented: 0 });
  assert.strictEqual(byKind.component.total, 2);
  assert.deepStrictEqual(byKind.type, { total: 1, public: 1, internal: 0, deprecated: 1, undocumented: 1 });
  assert.strictEqual(totals.total, inventory.entities.length);
  assert.strictEqual(totals.edges, inventory.edges.length);
  assert.strictEqual(Object.values(edgesByType).reduce((sum, count) => sum + count, 0), inventory.edges.length);
  assert.deepStrictEqual(countKinds(inventory.entities).guard, 2);
  const keys = inventory.edges.map((edge) => `${edge.from} ${edge.type} ${edge.to} ${edge.via || ''}`);
  assert.strictEqual(new Set(keys).size, keys.length);
  assert.deepStrictEqual(keys, [...keys].sort());
  assert.ok(inventory.stats.unreferenced.includes('interface:hidden-model'));
});
