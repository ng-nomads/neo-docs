#!/usr/bin/env node
/*
 * Proves the multi-library extract (docs/MULTI-LIBRARY.md 4, 5) on the angular-cli fixture against
 * fixtures/multi-library/expected.json: one program, site ids, importFrom per entry point,
 * alsoExportedFrom, re-exports, dependsOn, cross-library edges, the selector warning, guides, and
 * the examples auto-import from a secondary entry point. TypeScript and Angular come from the trial
 * repo (read-only). Run: npm test, or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { runExtract } = require('../run-extract.cjs');
const { analyzeCode } = require('../examples/resolve/typescript-scope.cjs');
const { listExports } = require('../program/read-public-api.cjs');
const { readTrial, skipWithoutTrial } = require('../../test-support/trial.cjs');

if (skipWithoutTrial(test)) return;

const MODULES = readTrial().libraryRoot;
const FIXTURES = path.join(__dirname, '../fixtures/multi-library');
const EXPECTED = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'expected.json'), 'utf8'))['angular-cli'];
const WORKSPACE = path.join(FIXTURES, 'angular-cli');

const quiet = (run) => { const log = console.log; console.log = () => {}; try { return run(); } finally { console.log = log; } };
const { site } = quiet(() => runExtract({ repoRoot: WORKSPACE, configFile: path.join(WORKSPACE, 'neo-docs.config.json'), modulesRoot: MODULES }));
const resultOf = (slug) => site.libraries.find(({ library }) => library.slug === slug).result;
const allEntries = site.libraries.flatMap(({ library, result }) => result.entries.map((entry) => ({ ...entry, siteId: `${library.slug}/${entry.id}` })));

test('libraries, versions, roots, entry points and dependsOn', () => {
  assert.deepStrictEqual(site.libraries.map(({ library }) => library.slug), EXPECTED.libraries.map((library) => library.slug));
  EXPECTED.libraries.forEach((want) => {
    const { library } = site.libraries.find((found) => found.library.slug === want.slug);
    assert.deepStrictEqual([library.name, library.version, library.root], [want.package, want.version, want.root]);
    assert.deepStrictEqual(library.dependsOn, want.dependsOn || []);
  });
});

test('components: site ids, importFrom of the right entry point, alsoExportedFrom', () => {
  EXPECTED.libraries.flatMap((library) => library.components).forEach((want) => {
    const entry = allEntries.find((found) => found.siteId === want.id);
    assert.ok(entry, `${want.id} is an entry`);
    assert.strictEqual(entry.className, want.className);
    assert.strictEqual(entry.importFrom, want.importFrom);
    assert.deepStrictEqual(entry.alsoExportedFrom || [], want.alsoExportedFrom || []);
    assert.strictEqual(entry.isPublic, true);
  });
  assert.strictEqual(allEntries.length, 8, 'a re-exported component is not a second entry');
  const sameName = EXPECTED.sameClassName[0].map((id) => allEntries.find((entry) => entry.siteId === id).className);
  assert.deepStrictEqual(sameName, ['BadgeComponent', 'BadgeComponent']);
});

test('other public declarations of every entry point, and the spec file is not read', () => {
  const core = resultOf('ui-core').inventory.entities;
  EXPECTED.libraries[0].otherPublic.forEach((want) => {
    const entity = core.find((found) => found.name === want.name);
    assert.deepStrictEqual([entity.kind, entity.importFrom, entity.isPublic], [want.kind, want.importFrom, true]);
  });
  assert.ok(!core.some((entity) => entity.name === 'SPEC_ONLY'));
});

test('re-exports: no second entity, a reexports record, crossRefs in the inventory', () => {
  assert.deepStrictEqual(resultOf('ui-forms').reexports, EXPECTED.libraries[1].reexports);
  assert.ok(!resultOf('ui-forms').inventory.entities.some((entity) => entity.name === 'ButtonComponent'));
  const refs = resultOf('ui-forms').inventory.crossRefs.map((ref) => `${ref.id} ${ref.importFrom}`);
  assert.deepStrictEqual(refs, ['ui-core/component:nn-button @ng-nomads/ui-core', 'ui-core/component:nn-icon @ng-nomads/ui-core/icons', 'ui-core/type:tone @ng-nomads/ui-core']);
});

test('cross-library edges and the selector warning', () => {
  EXPECTED.crossLibraryEdges.forEach((want) => {
    const types = site.relations.filter((edge) => edge.from === want.from && edge.to === want.to).map((edge) => edge.type).sort();
    assert.deepStrictEqual(types, [...want.types].sort(), `${want.from} -> ${want.to}`);
  });
  assert.deepStrictEqual(site.diagnostics.map((diagnostic) => diagnostic.message), EXPECTED.warnings);
});

test('workspace guides and library guides', () => {
  assert.deepStrictEqual(site.guides.guides.map((guide) => guide.file).sort(), EXPECTED.workspaceGuides);
  Object.entries(EXPECTED.libraryGuides).forEach(([slug, files]) => {
    const { library, result } = site.libraries.find((found) => found.library.slug === slug);
    assert.deepStrictEqual(result.guides.map((guide) => `${library.root}/${guide.file}`), files);
  });
});

test('an example that uses ICON_NAMES with no import line imports it from @ng-nomads/ui-core/icons', () => {
  const { context, publicApi } = resultOf('ui-core').extracted;
  const library = { packageName: '@ng-nomads/ui-core', exports: listExports(context, publicApi, context.library), hiddenClasses: new Set() };
  const results = analyzeCode(context.typescript, MODULES, library, [{ key: 'a', text: 'names = ICON_NAMES;\ntone: Tone = "accent";', line: 1, label: 'x.md' }]);
  const { imports, problems } = results.get('a');
  assert.deepStrictEqual(problems, []);
  assert.deepStrictEqual(Object.fromEntries(imports), { ICON_NAMES: '@ng-nomads/ui-core/icons', Tone: '@ng-nomads/ui-core' });
});
