#!/usr/bin/env node
/*
 * Proves the nx and package-workspaces fixtures (expected.json) and the dev worker rule of
 * docs/MULTI-LIBRARY.md 8.2: a save re-extracts only its library, and the libraries that use it when
 * its exports change; the data then equals a cold extract. Run: npm test, or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { runExtract } = require('../run-extract.cjs');
const { createSiteSession } = require('./site-session.cjs');
const { createProgramLoader } = require('../session/program-loader.cjs');
const { readTrial, skipWithoutTrial } = require('../../test-support/trial.cjs');

if (skipWithoutTrial(test)) return;

const MODULES = readTrial().libraryRoot;
const FIXTURES = path.join(__dirname, '../fixtures/multi-library');
const EXPECTED = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'expected.json'), 'utf8'));

const quiet = (run) => { const log = console.log; console.log = () => {}; try { return run(); } finally { console.log = log; } };
const extractSite = (workspace, extra = {}) => quiet(() => runExtract({ repoRoot: workspace, configFile: path.join(workspace, 'neo-docs.config.json'), modulesRoot: MODULES, ...extra })).site;
/** The data of a site run as text: entries and inventory of each library. */
const dataOf = (site) => JSON.stringify(site.libraries.map(({ result }) => [result.entries, result.inventory, result.reexports]));

for (const name of ['nx', 'workspaces']) {
  test(`${name}: libraries, entry points, dependsOn and cross-library edges of expected.json`, () => {
    const expected = EXPECTED[name];
    const site = extractSite(path.join(FIXTURES, name));
    assert.strictEqual(site.plan.detectedFrom, expected.detectedFrom);
    expected.libraries.forEach((want, index) => {
      const { library, result } = site.libraries[index];
      assert.deepStrictEqual([library.slug, library.name], [want.slug, want.package]);
      assert.deepStrictEqual(library.entryPoints.map((entryPoint) => entryPoint.importPath), want.entryPoints);
      assert.deepStrictEqual(library.dependsOn, want.dependsOn || []);
      assert.ok(result.entries.every((entry) => entry.isPublic && entry.importFrom === library.name), 'src/index.ts or public-api.ts gives the public API');
    });
    (expected.crossLibraryEdges || []).forEach((want) => {
      const types = site.relations.filter((edge) => edge.from === want.from && edge.to === want.to).map((edge) => edge.type).sort();
      assert.deepStrictEqual(types, [...want.types].sort());
    });
  });
}

test('dev: a save re-extracts its library only; an export change also re-extracts the libraries that use it', () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-docs-site-'));
  try {
    fs.cpSync(path.join(FIXTURES, 'angular-cli'), workspace, { recursive: true });
    const dev = { session: createSiteSession(), programLoader: createProgramLoader() };
    assert.deepStrictEqual(extractSite(workspace, dev).extracted.sort(), ['ui-charts', 'ui-core', 'ui-forms']);
    const legend = path.join(workspace, 'projects/ui-charts/src/lib/legend/legend.component.ts');
    fs.writeFileSync(legend, fs.readFileSync(legend, 'utf8').replace('The legend of a chart.', 'The legend of one chart.'));
    const afterLegend = extractSite(workspace, { ...dev, changedFiles: [legend] });
    assert.deepStrictEqual(afterLegend.extracted, ['ui-charts']);
    assert.strictEqual(dataOf(afterLegend), dataOf(extractSite(workspace)), 'the kept data equals a cold extract');
    const badge = path.join(workspace, 'projects/ui-core/src/lib/badge/badge.component.ts');
    fs.writeFileSync(badge, fs.readFileSync(badge, 'utf8').replace('readonly count = input(0);', 'readonly count = input(0);\n  /** Added by the test. */\n  readonly max = input(99);'));
    const afterBadge = extractSite(workspace, { ...dev, changedFiles: [badge] });
    assert.deepStrictEqual(afterBadge.extracted.sort(), ['ui-core', 'ui-forms']);
    assert.strictEqual(dataOf(afterBadge), dataOf(extractSite(workspace)));
    let reads = 0;
    const read = () => { reads += 1; return { libraries: [{ slug: 'a', dependsOn: [] }] }; };
    dev.session.planOf('key', [badge], read).libraries[0].dependsOn.push('b');
    assert.deepStrictEqual(dev.session.planOf('key', [badge], read).libraries[0].dependsOn, [], 'the kept plan is a copy');
    dev.session.planOf('key', [path.join(workspace, 'projects/ui-core/icons/ng-package.json')], read);
    dev.session.planOf('other config', [badge], read);
    assert.strictEqual(reads, 3, 'read again for an ng-package.json save and for a changed config, not for a source save');
    const readme = path.join(workspace, 'README.md');
    assert.strictEqual(extractSite(workspace, { ...dev, changedFiles: [readme] }).extracted.length, 3, 'a file outside every library extracts all');
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});
