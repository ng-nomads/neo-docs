import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInventoryIndex } from '../inventory/inventory-index.js';
import { filterSections, flattenSections, mapSections, matchesFilter, relationSentence } from './map-model.js';

const entity = (id, isPublic = true) => ({ id, name: id.split(':')[1], kind: id.split(':')[0], isPublic, path: 'a.ts', line: 1 });
const edge = (from, to, type) => ({ from, to, type });
const CVA = 'external:@angular/forms#ControlValueAccessor';
const VALIDATOR = 'external:@angular/forms#Validator';

/** a, b and c implement CVA; a and b implement Validator too; mid extends retry; low extends mid. */
const INVENTORY = {
  schemaVersion: '0.4.0', name: 'lib', version: '1', kindGroups: [],
  stats: { byKind: {}, totals: {}, edgesByType: {}, packages: {}, unreferenced: [] },
  entities: [entity('component:a'), entity('component:b', false), entity('pipe:c'), entity('interface:retry'), entity('interface:mid'), entity('interface:low')],
  externals: [{ id: CVA, name: 'ControlValueAccessor', package: '@angular/forms' }, { id: VALIDATOR, name: 'Validator', package: '@angular/forms' }],
  edges: [
    edge('component:a', CVA, 'implements'), edge('component:b', CVA, 'implements'), edge('pipe:c', CVA, 'implements'),
    edge('component:a', VALIDATOR, 'implements'), edge('component:b', VALIDATOR, 'implements'),
    edge('interface:mid', 'interface:retry', 'extends'), edge('interface:low', 'interface:mid', 'extends'),
    edge('component:a', 'component:b', 'uses-in-template'),
  ],
};
const INDEX = buildInventoryIndex(INVENTORY);
const ids = (list) => list.map((item) => item.id);

test('one section per base, biggest first, a chain nested under its top base', () => {
  const sections = mapSections(INDEX);
  assert.deepEqual(ids(sections), [CVA, VALIDATOR, 'interface:retry']);
  assert.deepEqual(ids(sections[2].nested), ['interface:mid']);
  assert.deepEqual(ids(flattenSections(sections).map((entry) => entry.section)), [CVA, VALIDATOR, 'interface:retry', 'interface:mid']);
  assert.deepEqual(flattenSections(sections).map((entry) => entry.depth), [0, 0, 0, 1]);
});

test('a child lists the other bases it also implements', () => {
  const [cva] = mapSections(INDEX);
  assert.deepEqual(ids(cva.children), ['component:a', 'component:b', 'pipe:c']);
  assert.deepEqual(ids(cva.children[0].also), [VALIDATOR]);
  assert.deepEqual(cva.children[2].also, []);
});

test('the filter keeps matching children and drops empty sections', () => {
  const pipes = filterSections(mapSections(INDEX), { kind: 'pipe', access: 'all' });
  assert.deepEqual(ids(pipes), [CVA]);
  assert.deepEqual(ids(pipes[0].children), ['pipe:c']);
  const internal = filterSections(mapSections(INDEX), { kind: 'all', access: 'internal' });
  assert.deepEqual(ids(internal), [CVA, VALIDATOR]);
  assert.equal(matchesFilter(INDEX.nodes.get(CVA), { kind: 'all', access: 'all' }), true);
});

test('the sentence names the relation and counts the kinds', () => {
  const words = (kind, count) => `${count} ${kind}${count === 1 ? '' : 's'}`;
  const [cva, , retry] = mapSections(INDEX);
  assert.equal(relationSentence(cva.children, words), 'Implemented by 2 components and 1 pipe');
  assert.equal(relationSentence(retry.children, words), 'Extended by 1 interface');
  assert.equal(relationSentence([...cva.children, ...retry.children], words), 'Extended or implemented by 2 components, 1 interface and 1 pipe');
});
