/** `neo-docs libraries --changed <ref>`: which split sites a change needs (changed-libraries.cjs). */
const assert = require('node:assert');
const test = require('node:test');
const { changedLibraries } = require('./changed-libraries.cjs');

const libraries = [
  { slug: 'ui-core', root: 'projects/ui-core', dependsOn: [] },
  { slug: 'ui-forms', root: 'projects/ui-forms', dependsOn: ['ui-core'] },
  { slug: 'ui-wizard', root: 'projects/ui-wizard', dependsOn: ['ui-forms'] },
  { slug: 'ui-charts', root: 'projects/ui-charts', dependsOn: [] },
];

test('a library change also changes the libraries that use it, through other libraries', () => {
  assert.deepStrictEqual(changedLibraries(['projects/ui-core/src/lib/button/button.component.ts'], libraries), ['ui-core', 'ui-forms', 'ui-wizard']);
  assert.deepStrictEqual(changedLibraries(['projects/ui-charts/README.md'], libraries), ['ui-charts']);
});

test('a workspace file changes every library; a workspace guide or an app changes none', () => {
  assert.deepStrictEqual(changedLibraries(['package-lock.json'], libraries).length, 4);
  assert.deepStrictEqual(changedLibraries(['docs/neo-docs.config.json'], libraries, { configFile: 'docs/neo-docs.config.json' }).length, 4);
  assert.deepStrictEqual(changedLibraries(['docs/getting-started.md', 'projects/demo-app/src/main.ts'], libraries), []);
});

test('the longest root wins (a nested package), and a one-library config owns every file', () => {
  const nested = [{ slug: 'outer', root: 'libs/outer', dependsOn: [] }, { slug: 'inner', root: 'libs/outer/inner', dependsOn: [] }];
  assert.deepStrictEqual(changedLibraries(['libs/outer/inner/src/a.ts'], nested), ['inner']);
  assert.deepStrictEqual(changedLibraries(['src/lib/a.ts'], [{ slug: 'one', root: '', dependsOn: [] }]), ['one']);
});
