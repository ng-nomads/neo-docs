/** Preview groups and library profiles of a preview of more than one library (docs/MULTI-LIBRARY.md 6.2). */
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');
const { previewGroups, angularCoreOf, previewPathsBySlug, groupOutput } = require('./preview-groups.cjs');
const { libraryProfiles } = require('./library-profiles.cjs');

const library = (slug, extra = {}) => ({ slug, name: `@ng-nomads/${slug}`, rootDir: `/w/${slug}`, dependsOn: [], settings: {}, ...extra });

test('libraries that resolve one @angular/core share the default group; another core gets its own group', () => {
  const cores = { '/w/ui-core': '/a/core/package.json', '/w/ui-forms': '/a/core/package.json', '/w/legacy': '/b/core/package.json' };
  const groups = previewGroups([library('ui-core'), library('legacy'), library('ui-forms')], { coreOf: (folder) => cores[folder] });
  assert.deepStrictEqual(groups.map((group) => [group.name, group.libraries, group.isDefault]), [['', ['ui-core', 'ui-forms'], true], ['legacy', ['legacy'], false]]);
  assert.deepStrictEqual(previewPathsBySlug(groups), { 'ui-core': 'preview/', 'ui-forms': 'preview/', legacy: 'preview/legacy/' });
  assert.strictEqual(groupOutput('/site/preview', groups[1]), path.join('/site/preview', 'legacy'));
});

test('preview.split forces a group of one; no Angular installed is one group, not an error', () => {
  const split = library('ui-charts', { settings: { preview: { split: true } } });
  const groups = previewGroups([library('ui-core'), split, library('ui-forms')], { coreOf: () => null });
  assert.deepStrictEqual(groups.map((group) => group.libraries), [['ui-core', 'ui-forms'], ['ui-charts']]);
  assert.strictEqual(groups[0].version, null);
});

test('a library with its own node_modules/@angular/core is a second group (real resolution, fixture variant)', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-groups-'));
  const install = (folder, version) => {
    fs.mkdirSync(path.join(folder, 'node_modules/@angular/core'), { recursive: true });
    fs.writeFileSync(path.join(folder, 'node_modules/@angular/core/package.json'), JSON.stringify({ name: '@angular/core', version }));
  };
  install(root, '21.2.0');
  install(path.join(root, 'projects/legacy'), '19.2.0');
  ['projects/ui-core', 'projects/legacy/src'].forEach((folder) => fs.mkdirSync(path.join(root, folder), { recursive: true }));
  const libraries = [library('ui-core', { rootDir: path.join(root, 'projects/ui-core') }), library('legacy', { rootDir: path.join(root, 'projects/legacy') })];
  const groups = previewGroups(libraries);
  assert.deepStrictEqual(groups.map((group) => [group.name, group.version]), [['', '21.2.0'], ['legacy', '19.2.0']]);
  assert.strictEqual(angularCoreOf(path.join(root, 'nowhere'), root), fs.realpathSync(path.join(root, 'node_modules/@angular/core/package.json')));
  fs.rmSync(root, { recursive: true, force: true });
});

test('a profile loads the styles of the libraries it uses first, then its own; dependencyStyles: false turns that off', () => {
  const styles = (files) => ({ preview: { styles: files } });
  const libraries = [
    library('ui-core', { settings: styles(['/w/ui-core/theme.scss']) }),
    library('ui-forms', { dependsOn: ['ui-core'], settings: styles(['forms.scss']) }),
    library('ui-wizard', { dependsOn: ['ui-forms', 'ui-core'], settings: {} }),
    library('ui-charts', { dependsOn: ['ui-core'], settings: { preview: { styles: ['{library}/charts.scss'], dependencyStyles: false, zone: false } } }),
  ];
  const profiles = libraryProfiles(libraries, { configDir: '/config', workspaceRoot: '/w', generatedDir: '/g' });
  const bySlug = Object.fromEntries(profiles.map((profile) => [profile.slug, profile]));
  assert.deepStrictEqual(bySlug['ui-forms'].styles, ['/w/ui-core/theme.scss', '/config/forms.scss']);
  assert.deepStrictEqual(bySlug['ui-wizard'].styles, ['/w/ui-core/theme.scss', '/config/forms.scss']);
  assert.deepStrictEqual(bySlug['ui-charts'].styles, ['/w/charts.scss']);
  assert.strictEqual(bySlug['ui-charts'].zone, false);
  assert.strictEqual(bySlug['ui-core'].zone, true);
  assert.throws(() => libraryProfiles([library('x', { settings: { preview: { split: 'yes' } } })], { configDir: '/', workspaceRoot: '/', generatedDir: '/' }), /preview\.split/);
});
