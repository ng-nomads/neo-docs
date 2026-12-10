const test = require('node:test');
const assert = require('node:assert/strict');
const { readGroupsConfig } = require('./read-groups-config.cjs');

test('no block gives the defaults', () => {
  assert.deepEqual(readGroupsConfig(undefined), { tag: 'docsGroup', fromStories: true, order: [], folders: {} });
});

test('all keys are optional', () => {
  assert.deepEqual(readGroupsConfig({ order: ['Atoms'] }), { tag: 'docsGroup', fromStories: true, order: ['Atoms'], folders: {} });
  assert.equal(readGroupsConfig({ tag: 'category' }).tag, 'category');
  assert.equal(readGroupsConfig({ fromStories: false }).fromStories, false);
});

test('a wrong value gives a clear error', () => {
  assert.throws(() => readGroupsConfig({ tag: '@x' }), /groups\.tag/);
  assert.throws(() => readGroupsConfig({ fromStories: 'yes' }), /groups\.fromStories/);
  assert.throws(() => readGroupsConfig({ order: 'Atoms' }), /groups\.order/);
  assert.throws(() => readGroupsConfig({ order: ['A', 'A'] }), /twice/);
  assert.throws(() => readGroupsConfig({ colour: 1 }), /groups\.colour is not a known option/);
  assert.throws(() => readGroupsConfig([]), /groups must be an object/);
});

test('groups.folders is read and checked', () => {
  assert.deepEqual(readGroupsConfig({ folders: { molecules: 'General' } }).folders, { molecules: 'General' });
  assert.deepEqual(readGroupsConfig(undefined).folders, {});
  assert.throws(() => readGroupsConfig({ folders: ['x'] }), /groups.folders must be an object/);
  assert.throws(() => readGroupsConfig({ folders: { '../x': 'A' } }), /must be a folder under library.sourceDir/);
  assert.throws(() => readGroupsConfig({ folders: { molecules: 'A//B' } }), /must be a group path/);
});
