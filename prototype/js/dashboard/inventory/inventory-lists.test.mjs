import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInventoryIndex, mostUsed } from './inventory-index.js';
import { accessCounts, dashboardGroups, entitiesOf, filterRows, isListKey, listRows, listTitle } from './inventory-lists.js';

const count = (total, internal = 0) => ({ total, public: total - internal, internal, deprecated: 0, undocumented: 0 });
const entity = (id, extra = {}) => ({ id, name: id.split(':')[1], kind: id.split(':')[0], isPublic: true, path: `lib/${id.split(':')[1]}.ts`, line: 1, ...extra });

const INVENTORY = {
  schemaVersion: '0.4.0', name: 'lib', version: '1', kindGroups: [],
  stats: {
    byKind: { component: count(2), service: count(1, 1), interface: count(1), guard: count(0), widget: count(1), function: count(1) },
    totals: {}, edgesByType: {}, packages: {}, unreferenced: ['service:store'],
  },
  entities: [
    entity('component:card', { summary: 'A card.' }),
    entity('component:button', { deprecated: true, summary: 'Press it.' }),
    entity('service:store', { isPublic: false }),
    entity('interface:size'),
    entity('widget:thing'),
    entity('function:make-id', { summary: 'Makes an id.' }),
  ],
  externals: [],
  edges: [
    { from: 'component:card', to: 'component:button', type: 'uses-in-template' },
    { from: 'component:card', to: 'interface:size', type: 'input-type' },
    { from: 'component:button', to: 'interface:size', type: 'input-type' },
  ],
};
const INDEX = buildInventoryIndex(INVENTORY);

test('kinds group into building blocks, models and other; empty kinds go; unknown kinds go to Other', () => {
  const groups = dashboardGroups(INVENTORY.stats);
  assert.deepEqual(groups.map((group) => group.name), ['Angular building blocks', 'Models', 'Other']);
  assert.deepEqual(groups[0].kinds.map((row) => row.kind), ['component', 'service']);
  assert.deepEqual(groups[2].kinds.map((row) => row.kind), ['function', 'widget']);
  assert.equal(groups[0].kinds[1].count.internal, 1);
});

test('a group with no kinds is not shown', () => {
  const stats = { ...INVENTORY.stats, byKind: { component: count(3) } };
  assert.deepEqual(dashboardGroups(stats).map((group) => group.name), ['Angular building blocks']);
});

test('health lists: undocumented, deprecated and unreferenced internals', () => {
  assert.deepEqual(entitiesOf(INDEX, 'undocumented').map((item) => item.name), ['store', 'size', 'thing']);
  assert.deepEqual(entitiesOf(INDEX, 'deprecated').map((item) => item.name), ['button']);
  assert.deepEqual(entitiesOf(INDEX, 'unreferenced').map((item) => item.name), ['store']);
  assert.equal(listTitle('unreferenced'), 'Unreferenced internals');
  assert.equal(listTitle('class'), 'Classes');
  assert.ok(isListKey(INDEX, 'service') && isListKey(INDEX, 'deprecated') && !isListKey(INDEX, 'pipe'));
});

test('list rows filter by access and text, and sort by name or used-by count', () => {
  const rows = listRows(INDEX, 'component');
  assert.deepEqual(filterRows(rows, { query: '', access: 'all', sort: 'name' }).map((row) => row.entity.name), ['button', 'card']);
  assert.deepEqual(filterRows(rows, { query: 'press', access: 'all', sort: 'name' }).map((row) => row.entity.name), ['button']);
  assert.deepEqual(filterRows(rows, { query: '', access: 'internal', sort: 'name' }), []);
  const all = [...rows, ...listRows(INDEX, 'interface')];
  assert.deepEqual(filterRows(all, { query: '', access: 'all', sort: 'used-by' }).map((row) => [row.entity.name, row.usedBy]), [['size', 2], ['button', 1], ['card', 0]]);
  assert.deepEqual(accessCounts(listRows(INDEX, 'service')), { all: 1, public: 0, internal: 1 });
});

test('most used: entities with users, most users first', () => {
  assert.deepEqual(mostUsed(INDEX, 5).map((row) => [row.entity.name, row.usedBy]), [['size', 2], ['button', 1]]);
});
