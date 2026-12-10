import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInventoryIndex, nodeOf } from '../inventory/inventory-index.js';
import { categoryOf, compositionGraph, GROUP_LIMIT, hasComposition } from './composition-graph.js';
import { layoutComposition } from './composition-layout.js';

const entity = (id) => ({ id, name: id.split(':')[1], kind: id.split(':')[0], isPublic: true, path: 'a.ts', line: 1 });
const edge = (from, to, type) => ({ from, to, type });
const USERS = Array.from({ length: 10 }, (_, position) => `component:user${position}`);

/** card uses button (template) and injects theme; button uses icon; icon uses card (a cycle). */
const INVENTORY = {
  schemaVersion: '0.4.0', name: 'lib', version: '1', kindGroups: [],
  stats: { byKind: {}, totals: {}, edgesByType: {}, packages: {}, unreferenced: [] },
  entities: ['component:card', 'component:button', 'component:icon', 'service:theme', 'class:base', ...USERS].map(entity),
  externals: [{ id: 'external:@angular/material/button#MatButton', name: 'MatButton', package: '@angular/material/button' }],
  edges: [
    edge('component:card', 'component:button', 'uses-in-template'),
    edge('component:card', 'service:theme', 'injects'),
    edge('component:card', 'class:base', 'extends'),
    edge('component:card', 'external:@angular/material/button#MatButton', 'imports'),
    edge('component:button', 'component:icon', 'uses-in-template'),
    edge('component:icon', 'component:card', 'uses-in-template'),
    ...USERS.map((id) => edge(id, 'component:card', 'uses-in-template')),
  ],
};
const INDEX = buildInventoryIndex(INVENTORY);
const ids = (group) => group.members.map((member) => member.id);
const measure = (text) => text.length * 7;

test('relations go into groups by kind; inheritance stays out', () => {
  assert.equal(categoryOf(['injects']).key, 'injection');
  assert.equal(categoryOf(['extends']), null);
  const graph = compositionGraph(INDEX, 'component:card', new Set());
  assert.deepEqual(graph.right.map((group) => group.label), ['Template', 'Injection']);
  assert.deepEqual(ids(graph.right[0]), ['component:button', 'external:@angular/material/button#MatButton']);
  assert.equal(graph.right[1].members[0].style, 'depends');
  assert.ok(hasComposition(graph));
});

test('a wide group shows GROUP_LIMIT members and the rest when it is open', () => {
  const closed = compositionGraph(INDEX, 'component:card', new Set());
  assert.equal(closed.left[0].members.length, GROUP_LIMIT);
  assert.equal(closed.left[0].hiddenCount, USERS.length + 1 - GROUP_LIMIT);
  const open = compositionGraph(INDEX, 'component:card', new Set(['more:left:template']));
  assert.equal(open.left[0].members.length, USERS.length + 1);
});

test('a member opens one more level and leaves out the entity (no cycle)', () => {
  const graph = compositionGraph(INDEX, 'component:card', new Set(['open:right:component:button']));
  const button = graph.right[0].members[0];
  assert.equal(button.isOpen, true);
  assert.deepEqual(button.children.map((child) => child.id), ['component:icon']);
  assert.equal(button.children[0].childCount, 0);
  const icon = compositionGraph(INDEX, 'component:button', new Set(['open:right:component:icon'])).right[0].members[0];
  assert.deepEqual(icon.children.map((child) => child.id), ['component:card']);
});

test('the layout puts users left, the entity in the middle and the rest right, with one line per member', () => {
  const graph = compositionGraph(INDEX, 'component:card', new Set(['open:right:component:button']));
  const layout = layoutComposition(graph, nodeOf(INDEX, 'component:card'), measure);
  const box = (id) => layout.boxes.find((item) => item.id === id && item.side !== 'left') || layout.boxes.find((item) => item.id === id);
  assert.ok(box('component:user0').x < box('component:card').x);
  assert.ok(box('component:button').x > box('component:card').x);
  assert.ok(box('component:icon').x > box('component:button').x);
  assert.equal(layout.lines.length, GROUP_LIMIT + 4);
  const column = layout.boxes.filter((item) => item.x === box('component:user0').x);
  assert.ok(column.every((item) => item.width === column[0].width));
  assert.deepEqual(layoutComposition(graph, nodeOf(INDEX, 'component:card'), measure), layout);
});

test('opening a node makes the diagram taller, never wider', () => {
  const closed = layoutComposition(compositionGraph(INDEX, 'component:card', new Set()), nodeOf(INDEX, 'component:card'), measure);
  const open = layoutComposition(compositionGraph(INDEX, 'component:card', new Set(['open:right:component:button'])), nodeOf(INDEX, 'component:card'), measure);
  assert.ok(open.width - closed.width < 150, "no new column");
  assert.ok(open.height >= closed.height);
  const child = open.boxes.find((box) => box.id === 'component:icon' && box.side === 'right');
  const parent = open.boxes.find((box) => box.id === 'component:button');
  assert.equal(child.x + child.width, parent.x + parent.width);
  assert.equal(child.y, parent.y + parent.height + 12);
});

