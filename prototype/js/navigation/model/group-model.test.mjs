import test from 'node:test';
import assert from 'node:assert/strict';
import { ancestorKeys, buildGroupTree, flattenGroups } from './group-model.js';

const entry = (name, path) => ({ name, path });
const options = (order = []) => ({ pathOf: (item) => item.path, nameOf: (item) => item.name, order });

const ENTRIES = [
  entry('Zed', ['Molecules']),
  entry('Ann', ['Atoms']),
  entry('Bob', ['Atoms']),
  entry('Cat', ['Organisms', 'Analytics']),
  entry('Dan', ['Organisms', 'Analytics']),
  entry('Eve', ['Organisms', 'Solo']),
  entry('Fay', ['Organisms', 'Analytics', 'Deep']),
  entry('Gus', ['Organisms', 'Analytics', 'Deep']),
];

test('the listed top groups come first in the given order, the others A to Z', () => {
  const labels = (order) => buildGroupTree(ENTRIES, options(order)).map((node) => node.label);
  assert.deepEqual(labels(['Organisms', 'Atoms']), ['Organisms', 'Atoms', 'Molecules']);
  assert.deepEqual(labels([]), ['Atoms', 'Molecules', 'Organisms']);
  assert.deepEqual(labels(['Nothing', 'Molecules']), ['Molecules', 'Atoms', 'Organisms']);
});

test('entries inside a group sort by name, and counts include the nested groups', () => {
  const [atoms, , organisms] = buildGroupTree([...ENTRIES].reverse(), options());
  assert.deepEqual(atoms.items.map((item) => item.name), ['Ann', 'Bob']);
  assert.equal(atoms.count, 2);
  assert.equal(organisms.count, 5);
});

test('deep paths nest, and a group with one entry becomes a plain item of its parent', () => {
  const [, , organisms] = buildGroupTree(ENTRIES, options());
  assert.deepEqual(organisms.items.map((item) => item.name), ['Eve']);
  const [analytics] = organisms.children;
  assert.equal(analytics.key, 'Organisms/Analytics');
  assert.equal(analytics.depth, 1);
  assert.deepEqual(analytics.items.map((item) => item.name), ['Cat', 'Dan']);
  assert.equal(analytics.children[0].key, 'Organisms/Analytics/Deep');
  assert.equal(analytics.count, 4);
});

test('a top group with one entry stays a group', () => {
  const [molecules] = buildGroupTree([ENTRIES[0]], options());
  assert.equal(molecules.label, 'Molecules');
  assert.equal(molecules.count, 1);
});

test('the flat order lists nested groups first, then the items', () => {
  const names = flattenGroups(buildGroupTree(ENTRIES, options())).map((item) => item.name);
  assert.deepEqual(names, ['Ann', 'Bob', 'Zed', 'Fay', 'Gus', 'Cat', 'Dan', 'Eve']);
});

test('ancestor keys run from the top group down', () => {
  assert.deepEqual(ancestorKeys(['A', 'B', 'C']), ['A', 'A/B', 'A/B/C']);
});
