#!/usr/bin/env node
/**
 * Multi-library build check (docs/MULTI-LIBRARY.md phases 6 and 7). On the angular-cli fixture
 * (three libraries) it runs:
 * 1. `neo-docs build`: one site, one preview with a profile per library;
 * 2. `neo-docs build --split`: one site per library in <out>/<slug>/ with relative links;
 * 3. `neo-docs build --split --cache`: a second run takes every site from the cache, with the same bytes;
 * 4. `neo-docs build` with `preview.split: true` for ui-charts: a second preview build in preview/ui-charts/.
 * Each output passes the static build guards (no dev code, no remote fonts). The outputs are served by
 * a plain static server; the preview frames open in sandboxed iframes (frame-checks.cjs).
 * Usage: node prototype/tools/checks/live-checks/library-builds/run-library-builds.cjs
 */
const fs = require('fs');
const path = require('path');
const { chromium, OUT, makeReport } = require('../live-browser.cjs');
const { startStaticServer } = require('../static-build/static-server.cjs');
const { findForbidden } = require('../../../cli/site-build/build-site.cjs');
const { writeCheckConfig, runBuild, differentFiles, readJson } = require('./build-steps.cjs');
const { checkFrames, openFrame, writeHostPage } = require('./frame-checks.cjs');

const FOLDER = path.join(OUT, 'library-builds');
const PORT = Number(process.env.LIBRARY_BUILDS_PORT || 8896);
const BASE = `http://localhost:${PORT}/`;
const SLUGS = ['ui-core', 'ui-forms', 'ui-charts'];
const report = makeReport();

function checkGuards(folder, label) {
  const forbidden = findForbidden(folder);
  report.check(`${label}: no dev code and no remote font host in the output`, !forbidden.length, forbidden.slice(0, 2).join(' '));
}

function runBuilds() {
  const config = writeCheckConfig(FOLDER, 'fixture');
  const one = runBuild(['--config', config, '--out', path.join(FOLDER, 'site')]);
  const site = readJson(path.join(FOLDER, 'site/data/site.json'));
  const urls = site.libraries.map((library) => library.fileUrls && library.fileUrls.library);
  report.check('one site: three libraries, each with hashed data files in site.json', urls.every((url) => /^assets\/libraries\/[a-z-]+\/library\.[0-9a-f]{10}\.js$/.test(url || '')), `${one.seconds.toFixed(1)} s`);
  checkGuards(path.join(FOLDER, 'site'), 'one site');
  const split = runBuild(['--config', config, '--out', path.join(FOLDER, 'split'), '--split']);
  report.check('--split: one site per library', SLUGS.every((slug) => fs.existsSync(path.join(FOLDER, 'split', slug, 'index.html'))), `${split.seconds.toFixed(1)} s`);
  SLUGS.forEach((slug) => checkGuards(path.join(FOLDER, 'split', slug), `--split ${slug}`));
  const cache = path.join(FOLDER, 'cache');
  fs.rmSync(cache, { recursive: true, force: true });
  runBuild(['--config', config, '--out', path.join(FOLDER, 'split-cached'), '--split', '--cache', cache]);
  const again = runBuild(['--config', config, '--out', path.join(FOLDER, 'split-cached'), '--split', '--cache', cache]);
  const changed = differentFiles(path.join(FOLDER, 'split'), path.join(FOLDER, 'split-cached'));
  report.check('--cache: the second run takes every site from the cache, with the bytes of a fresh build', /from the cache: ui-core, ui-forms, ui-charts/.test(again.output) && !changed.length, changed.slice(0, 3).join(' ') || `${again.seconds.toFixed(1)} s`);
  const grouped = writeCheckConfig(FOLDER, 'grouped', { '@ng-nomads/ui-charts': { preview: { split: true } } });
  runBuild(['--config', grouped, '--out', path.join(FOLDER, 'grouped')]);
  const groupedSite = readJson(path.join(FOLDER, 'grouped/data/site.json'));
  const previews = Object.fromEntries(groupedSite.libraries.map((library) => [library.slug, library.preview]));
  report.check('preview.split gives ui-charts a second preview build in preview/ui-charts/', previews['ui-charts'] === 'preview/ui-charts/' && previews['ui-core'] === 'preview/' && fs.existsSync(path.join(FOLDER, 'grouped/preview/ui-charts/index.html')), JSON.stringify(previews));
  checkGuards(path.join(FOLDER, 'grouped'), 'two preview groups');
}

/** The links of the split sites: each names the others as ../<slug>/, and each edge target exists there. */
async function checkSplitLinks(page) {
  const sites = Object.fromEntries(SLUGS.map((slug) => [slug, readJson(path.join(FOLDER, 'split', slug, 'data/site.json'))]));
  const isNamed = SLUGS.every((slug) => sites[slug].split && sites[slug].otherLibraries.map((other) => other.url).sort().join() === SLUGS.filter((item) => item !== slug).map((item) => `../${item}/`).sort().join());
  report.check('--split: each site names the other libraries with a relative link ../<slug>/', isNamed);
  const crossRefs = readJson(path.join(FOLDER, 'split/ui-forms/data/inventory.json')).crossRefs || [];
  const targets = crossRefs.map((ref) => {
    const [slug, id] = [ref.id.slice(0, ref.id.indexOf('/')), ref.id.slice(ref.id.indexOf('/') + 1)];
    return readJson(path.join(FOLDER, 'split', slug, 'data/inventory.json')).entities.some((entity) => entity.id === id);
  });
  report.check('--split: every ui-forms edge to ui-core finds its target in the ui-core site', crossRefs.length > 0 && targets.every(Boolean), `${crossRefs.length} edges`);
  await page.goto(`${BASE}split/ui-forms/`);
  const linked = await page.evaluate(async () => {
    const site = window.NEO_SITE || (await (await fetch('data/site.json')).json());
    const other = site.otherLibraries.find((library) => library.slug === 'ui-core');
    const response = await fetch(new URL(`${other.url}data/site.json`, location.href));
    return response.ok ? (await response.json()).libraries[0].slug : `HTTP ${response.status}`;
  });
  report.check('--split: the relative link from the ui-forms site opens the ui-core site', linked === 'ui-core', linked);
}

async function checkBrowser(browser) {
  const page = await browser.newPage();
  await checkFrames(page, BASE, 'site/preview/', report, 'one site');
  const formsSplit = await openFrame(page, BASE, 'split/ui-forms/preview/', 'entry=TextFieldComponent');
  report.check('--split: the ui-forms site preview renders its own library with the ui-core theme', formsSplit.status === 'ok' && formsSplit.library === 'ui-forms' && formsSplit.accent === '#3557d4' && !formsSplit.surface, JSON.stringify(formsSplit.styles));
  const chartsGroup = await openFrame(page, BASE, 'grouped/preview/ui-charts/', 'lib=ui-charts&entry=LegendComponent');
  report.check('two preview groups: the ui-charts frame of preview/ui-charts/ has its dark theme', chartsGroup.library === 'ui-charts' && chartsGroup.surface === '#101820', JSON.stringify(chartsGroup));
  await checkSplitLinks(page);
  await page.close();
}

(async () => {
  runBuilds();
  writeHostPage(FOLDER);
  const server = await startStaticServer(FOLDER, PORT);
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
  try {
    await checkBrowser(browser);
  } finally {
    await browser.close();
    server.close();
  }
  report.done();
})().catch((error) => { console.log(`FAIL  multi-library build check: ${error.message}`); process.exitCode = 1; });
