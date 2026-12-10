// Tests for search-scope.js: which libraries the search covers, and the Entry point filter.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_LIBRARIES, entryPointOptions, scopeSlugs, shownValues, toggleLibrary } from './search-scope.js';

const SLUGS = ['ui-core', 'ui-forms', 'ui-charts'];

test('the search covers the library on screen by default', () => {
  assert.deepEqual(scopeSlugs(new Set(), 'ui-forms', SLUGS), ['ui-forms']);
  assert.deepEqual([...shownValues(new Set(), 'ui-forms')], ['ui-forms']);
});

test('the Library filter adds libraries in site order, or all of them', () => {
  assert.deepEqual(scopeSlugs(new Set(['ui-charts', 'ui-core']), 'ui-forms', SLUGS), ['ui-core', 'ui-charts']);
  assert.deepEqual(scopeSlugs(new Set([ALL_LIBRARIES]), 'ui-forms', SLUGS), SLUGS);
});

test('toggleLibrary adds a library to the default, and "All libraries" excludes the others', () => {
  const chosen = new Set();
  toggleLibrary(chosen, 'ui-charts', 'ui-core');
  assert.deepEqual([...chosen].sort(), ['ui-charts', 'ui-core']);
  toggleLibrary(chosen, ALL_LIBRARIES, 'ui-core');
  assert.deepEqual([...chosen], [ALL_LIBRARIES]);
  toggleLibrary(chosen, 'ui-forms', 'ui-core');
  assert.deepEqual([...chosen], ['ui-forms']);
});

test('toggleLibrary goes back to the default (an empty filter) for the library on screen alone', () => {
  const chosen = new Set(['ui-core', 'ui-charts']);
  toggleLibrary(chosen, 'ui-charts', 'ui-core');
  assert.equal(chosen.size, 0);
  toggleLibrary(chosen, 'ui-core', 'ui-core');
  assert.equal(chosen.size, 0, 'unchecking the only library gives the default again: the search never covers nothing');
});

test('entryPointOptions shows the filter only when a library has more than one entry point', () => {
  const one = [{ importFrom: '@ng-nomads/ui-core' }, { importFrom: '@ng-nomads/ui-forms', library: 'ui-forms' }];
  assert.deepEqual(entryPointOptions(one, 'ui-core'), []);
  const two = [...one, { importFrom: '@ng-nomads/ui-core/icons' }, { className: 'NoImport' }];
  assert.deepEqual(entryPointOptions(two, 'ui-core'), ['@ng-nomads/ui-core', '@ng-nomads/ui-core/icons', '@ng-nomads/ui-forms']);
});
