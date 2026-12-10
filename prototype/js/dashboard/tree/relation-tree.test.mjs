import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInventoryIndex, usedByCount, importLine } from '../inventory/inventory-index.js';
import { childNodes, relationsOf, sectionCount, treeSections } from './relation-tree.js';

const entity = (id, extra = {}) => ({ id, name: id.split(':')[1], kind: id.split(':')[0], isPublic: true, path: 'a.ts', line: 1, ...extra });
const edge = (from, to, type, via) => ({ from, to, type, ...(via ? { via } : {}) });

/** card uses button in its template and imports it; button and icon use each other (a cycle). */
const INVENTORY = {
  schemaVersion: '0.4.0', name: 'lib', version: '1', kindGroups: [],
  stats: { byKind: {}, totals: {}, edgesByType: {}, packages: {}, unreferenced: [] },
  entities: [
    entity('component:card'), entity('component:button'), entity('component:icon', { isPublic: false }),
    entity('class:base'), entity('interface:size'), entity('service:theme'),
  ],
  externals: [
    { id: 'external:@angular/forms#ControlValueAccessor', name: 'ControlValueAccessor', package: '@angular/forms' },
    { id: 'external:@angular/material/button#MatButton', name: 'MatButton', package: '@angular/material/button' },
  ],
  edges: [
    edge('component:card', 'component:button', 'imports'),
    edge('component:card', 'component:button', 'uses-in-template'),
    edge('component:card', 'class:base', 'extends'),
    edge('component:card', 'service:theme', 'injects', 'theme'),
    edge('component:card', 'interface:size', 'input-type', 'size'),
    edge('component:card', 'interface:size', 'input-type', 'iconSize'),
    edge('component:card', 'external:@angular/forms#ControlValueAccessor', 'implements'),
    edge('component:card', 'external:@angular/material/button#MatButton', 'imports'),
    edge('component:button', 'component:icon', 'uses-in-template'),
    edge('component:icon', 'component:button', 'uses-in-template'),
    edge('class:base', 'interface:size', 'member-type', 'size'),
  ],
};
const INDEX = buildInventoryIndex(INVENTORY);
const section = (key) => treeSections(INDEX, 'component:card').find((item) => item.key === key);
const names = (nodes) => nodes.map((node) => node.node.name);

test('the used-by index counts distinct users from the reverse edges', () => {
  assert.equal(usedByCount(INDEX, 'component:button'), 2);
  assert.equal(usedByCount(INDEX, 'interface:size'), 2);
  assert.equal(usedByCount(INDEX, 'component:card'), 0);
});

test('one node per target, with its edge types in tree order and the members that give them', () => {
  const [button] = relationsOf(INDEX, 'encompasses', 'component:card');
  assert.deepEqual(button.types, ['uses-in-template', 'imports']);
  const size = relationsOf(INDEX, 'encompasses', 'component:card').find((relation) => relation.id === 'interface:size');
  assert.deepEqual(size.vias, { 'input-type': ['size', 'iconSize'] });
});

test('the sections: inherits up, encompasses library targets only, externals grouped by package', () => {
  assert.deepEqual(names(section('inherits').nodes), ['base', 'ControlValueAccessor']);
  assert.deepEqual(names(section('encompasses').nodes), ['button', 'theme', 'size']);
  assert.deepEqual(names(section('used-by').nodes), []);
  const external = section('external');
  assert.deepEqual(names(external.nodes), ['@angular/forms', '@angular/material/button']);
  assert.equal(sectionCount(external), 2);
  assert.deepEqual(names(childNodes(INDEX, external.nodes[1])), ['MatButton']);
});

test('expansion is lazy, counts the children and stops at a cycle', () => {
  const button = section('encompasses').nodes[0];
  assert.equal(button.childCount, 1);
  const [icon] = childNodes(INDEX, button);
  assert.equal(icon.node.name, 'icon');
  assert.equal(icon.childCount, 1);
  const [buttonAgain] = childNodes(INDEX, icon);
  assert.equal(buttonAgain.isCycle, true, 'button is already on the path');
  assert.equal(buttonAgain.childCount, 0);
  assert.deepEqual(childNodes(INDEX, buttonAgain), []);
});

test('node keys are unique per path, so one entity can show in two places', () => {
  const keys = [section('encompasses'), section('inherits')].flatMap((item) => item.nodes.map((node) => node.key));
  assert.equal(new Set(keys).size, keys.length);
});

test('the import line is only for public entities', () => {
  assert.equal(importLine({ ...entity('component:card'), importFrom: '@lib/ui' }), "import { card } from '@lib/ui';");
  assert.equal(importLine({ ...entity('component:icon', { isPublic: false }), importFrom: '@lib/ui' }), '');
});
