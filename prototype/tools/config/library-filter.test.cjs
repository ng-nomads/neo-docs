/** `--library` on build, dev and check (config/library-filter.cjs). */
const assert = require('node:assert');
const test = require('node:test');
const { keepWantedLibraries, libraryArguments } = require('./library-filter.cjs');

const plan = {
  form: 'libraries',
  libraries: [
    { slug: 'ui-core', name: '@acme/ui-core', dependsOn: [] },
    { slug: 'ui-forms', name: '@acme/ui-forms', dependsOn: ['ui-core'] },
    { slug: 'ui-charts', name: '@acme/ui-charts', dependsOn: ['ui-core'] },
  ],
};

test('--library values: repeated, with =, comma lists; no repeats', () => {
  assert.deepStrictEqual(libraryArguments(['node', 'x', 'build', '--library', 'ui-core', '--library=@acme/ui-forms', '--library', 'ui-core,ui-charts', '--out', 'site']), ['ui-core', '@acme/ui-forms', 'ui-charts']);
  assert.deepStrictEqual(libraryArguments(['build', '--library', '--split']), []);
});

test('the filter keeps the named libraries in plan order, by slug or package name, and keeps the full list', () => {
  const kept = keepWantedLibraries(plan, ['ui-charts', '@acme/ui-forms']);
  assert.deepStrictEqual(kept.libraries.map((library) => library.slug), ['ui-forms', 'ui-charts']);
  assert.deepStrictEqual(kept.libraries[0].dependsOn, [], 'a library that is not built is outside the site');
  assert.strictEqual(kept.allLibraries.length, 3);
  assert.strictEqual(keepWantedLibraries(plan, []).libraries.length, 3);
});

test('a value that names no library stops with one sentence that lists the libraries', () => {
  assert.throws(() => keepWantedLibraries(plan, ['ui-tables']), /Config error: --library ui-tables names no library of this config\. Known libraries: ui-core \(@acme\/ui-core\)/);
});
