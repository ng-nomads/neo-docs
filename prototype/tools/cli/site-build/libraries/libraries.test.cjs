/** `neo-docs build --split` data and links, and the cache keys (split-sites.cjs, build-cache.cjs). */
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');
const { writeSplitData, splitIndexOf } = require('./split-sites.cjs');
const { libraryKeys } = require('./build-cache.cjs');

const site = {
  schemaVersion: '0.6.0',
  libraries: ['ui-core', 'ui-forms'].map((slug) => ({
    slug, name: `@ng-nomads/${slug}`, version: '1.0.0', title: slug, stats: { guides: 1 }, preview: 'preview/',
    files: { library: `libraries/${slug}/library.js`, inventory: `libraries/${slug}/inventory.js`, guides: `libraries/${slug}/guides.js` },
  })),
  guides: { count: 2, file: 'guides.js' },
};

test('a split site has its own library and relative links to the others', () => {
  const index = splitIndexOf(site, 'ui-forms', 3);
  assert.strictEqual(index.split, true);
  assert.deepStrictEqual(index.libraries.map((library) => [library.slug, library.files.library, library.preview]), [['ui-forms', 'library.js', 'preview/']]);
  assert.deepStrictEqual(index.otherLibraries, [{ slug: 'ui-core', name: '@ng-nomads/ui-core', version: '1.0.0', title: 'ui-core', url: '../ui-core/' }]);
  assert.deepStrictEqual(index.guides, { count: 1, file: 'guides.js' });
});

test('the split data folder: the library files in the data root, the edges of this library only', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-split-'));
  const staging = path.join(root, 'staging');
  fs.mkdirSync(path.join(staging, 'libraries/ui-forms'), { recursive: true });
  fs.writeFileSync(path.join(staging, 'site.json'), JSON.stringify(site));
  fs.writeFileSync(path.join(staging, 'libraries/ui-forms/library.json'), '{}');
  const edges = [{ from: 'ui-forms/component:a', to: 'ui-core/component:b' }, { from: 'ui-charts/x', to: 'ui-core/y' }];
  fs.writeFileSync(path.join(staging, 'relations.json'), JSON.stringify({ schemaVersion: '0.6.0', edges }));
  const dataDir = path.join(root, 'ui-forms/data');
  writeSplitData({ stagingDir: staging, dataDir, slug: 'ui-forms' });
  assert.ok(fs.existsSync(path.join(dataDir, 'library.json')));
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dataDir, 'relations.json'), 'utf8')).edges, [edges[0]]);
  assert.match(fs.readFileSync(path.join(dataDir, 'site.js'), 'utf8'), /^window\.NEO_SITE = \{.*"url":"\.\.\/ui-core\/"/);
  assert.throws(() => writeSplitData({ stagingDir: staging, dataDir, slug: 'ui-tables' }), /no data for the library ui-tables/);
  fs.rmSync(root, { recursive: true, force: true });
});

test('a change in a library gives it and the libraries that use it a new key, and no other library', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-keys-'));
  const configFile = path.join(root, 'config/neo-docs.config.json');
  fs.mkdirSync(path.dirname(configFile), { recursive: true });
  fs.writeFileSync(configFile, '{}');
  const libraries = ['ui-core', 'ui-forms', 'ui-charts'].map((slug) => {
    fs.mkdirSync(path.join(root, slug), { recursive: true });
    fs.writeFileSync(path.join(root, slug, 'a.ts'), `export const name = '${slug}';`);
    return { slug, name: slug, version: '1', title: slug, rootDir: path.join(root, slug), dependsOn: slug === 'ui-forms' ? ['ui-core'] : [] };
  });
  const config = { file: configFile, libraryFilter: [], libraryPlan: () => ({ modulesRoot: root, workspaceRoot: root, libraries }) };
  const before = libraryKeys(config);
  assert.deepStrictEqual(libraryKeys(config), before, 'the same input gives the same keys');
  assert.deepStrictEqual(libraryKeys({ ...config, libraryFilter: ['ui-forms'] }), before, 'a split site does not depend on --library');
  fs.writeFileSync(path.join(root, 'ui-core/a.ts'), "export const name = 'changed';");
  const after = libraryKeys(config);
  assert.notStrictEqual(after['ui-core'], before['ui-core']);
  assert.notStrictEqual(after['ui-forms'], before['ui-forms']);
  assert.strictEqual(after['ui-charts'], before['ui-charts']);
  fs.rmSync(root, { recursive: true, force: true });
});
