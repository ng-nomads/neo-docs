/**
 * `neo-docs dev`: serves the site, watches the library and the docs, rebuilds only what a change
 * needs, and tells the open shells by server-sent events (dev-events.cjs).
 * Start: the server answers at once with the last output. Then a full prepare (extraction, fonts,
 * generated inputs) and the Angular watch build. A config change starts all of that again.
 * The dev client (client/) exists only here: the site server puts it into index.html.
 * `--shell-only`: no preview build and no generated inputs; only the shell data (for the checks,
 * which run a second dev server on a scratch library next to the main one).
 * Quality (lint, tests, coverage, format on save) runs only when the config turns it on (dev-quality.cjs).
 * The Mermaid chunk (data/mermaid/) is made once per mermaid version (site-build/mermaid-chunk.cjs).
 */
const path = require('path');
const { readConfig, ROOT, SITE_DATA } = require('../../../../preview/tools/read-config.cjs');
const { requireTool } = require('../../install/load-module.cjs');
const { ensureDevMermaid } = require('../site-build/mermaid-chunk.cjs');
const { prepare } = require('../../../../preview/tools/prepare-build.cjs');
const { createDevEvents } = require('./server/dev-events.cjs');
const { startSiteServer } = require('./server/site-server.cjs');
const { createThemeHead } = require('./server/dev-theme-head.cjs');
const { startPreviewWatch } = require('./watch/preview-watch.cjs');
const { watchSources } = require('./watch/watch-sources.cjs');
const { runLibraryJob, runExtraction, dataFingerprint } = require('../library-steps.cjs');
const { createExtractWorker } = require('../../extract/session/worker-client.cjs');
const { formatError } = require('./watch/build-errors.cjs');
const { writeLayoutData } = require('../../../../preview/tools/generate/write-layout.cjs');
const { refreshShellData } = require('../../../../preview/tools/prepare-build.cjs');
const { startDevQuality, publishPendingQuality } = require('./dev-quality.cjs');
const { prepareGroups } = require('../../../../preview/tools/workspace/prepare-workspace.cjs');
const { groupOutput } = require('../../../../preview/tools/profiles/preview-groups.cjs');
const { otherGroupFolders } = require('../../../../preview/tools/workspace/build-workspace.cjs');

/** Messages name paths relative to it: the neo-docs folder (checkout) or the project (installed). */
const BASE_DIR = ROOT;

/** The preview of `--shell-only`: none. */
const NO_PREVIEW = { expectBuild() {}, stop() {} };
const relative = (file) => path.relative(BASE_DIR, file) || file;
const errorOf = (error) => [{ file: '', line: 0, column: 0, level: 'error', message: error.message }];
/** Problems with level error fail the library job; warnings only print. */
const errorsIn = (problems) => problems.filter((problem) => problem.level === 'error');

function reportProblems(events, problems) {
  problems.forEach((problem) => console.log(`  ${formatError(problem)}`));
  if (errorsIn(problems).length) events.fail('library', errorsIn(problems));
}

/**
 * The preview watch: one Angular watch in preview/ (one library), or one per preview group in its own
 * workspace (more than one library, preview/tools/workspace/). Returns { expectBuild, stop }.
 */
function startPreview(dev, config, groups) {
  if (dev.isShellOnly) return NO_PREVIEW;
  if (!groups) return startPreviewWatch({ config, events: dev.events, baseDir: BASE_DIR });
  const watches = groups.map((group) => startPreviewWatch({
    config, events: dev.events, baseDir: BASE_DIR, workspace: group.workspace,
    outputPath: groupOutput(config.outputPath, group), keepFolders: group.isDefault ? otherGroupFolders(groups) : [],
  }));
  return { expectBuild: () => watches.forEach((watch) => watch.expectBuild()), stop: () => watches.forEach((watch) => watch.stop()) };
}

/** One run of the watch set-up for one config. A config change stops it and starts a new one. */
async function startSession(dev) {
  const config = readConfig();
  dev.events.start('library');
  const dataBefore = dataFingerprint(config);
  const worker = createExtractWorker({ cwd: BASE_DIR });
  const problems = await runExtraction(config, { worker });
  ensureDevMermaid({ esbuild: requireTool('esbuild', config.libraryRoot), dataDir: path.dirname(config.data) });
  let groups = null;
  if (dev.isShellOnly) refreshShellData(config);
  else if (config.isMultiLibrary) groups = await prepareGroups(config);
  else await prepare();
  dev.events.finish('library', { data: dataFingerprint(config) !== dataBefore, fonts: dev.isRestart });
  reportProblems(dev.events, problems);
  const preview = startPreview(dev, config, groups);
  const watcher = watchSources(config, (files, needs) => dev.onChanges(files, needs));
  console.log(`neo-docs dev: watching ${watcher.folders.map(relative).join(', ')}`);
  const quality = startDevQuality(dev, config);
  return { config, preview, watcher, quality, worker, stop() { watcher.close(); preview.stop(); worker.stop(); if (quality) quality.stop(); } };
}

/** The layout file changed (a save, or a hand edit): write data/layout.js again. */
function runLayoutStep(dev) {
  if (!dev.session) return;
  const { config } = dev.session;
  dev.events.start('layout');
  try {
    dev.events.finish('layout', { layout: writeLayoutData(config.layout, config.layoutData) });
  } catch (error) {
    console.log(`neo-docs dev: ${error.message}`);
    dev.events.fail('layout', errorOf(error));
  }
}

async function runChanges(dev, needs, changedFiles = null) {
  if (needs.restart) {
    console.log('neo-docs dev: the config changed; starting again');
    dev.session.stop();
    dev.isRestart = true;
    dev.session = await startSession(dev);
    return;
  }
  if (needs.layout) runLayoutStep(dev);
  if (needs.expectPreview) dev.session.preview.expectBuild();
  if (!needs.refresh) return;
  const started = Date.now();
  dev.events.start('library');
  const { config, worker } = dev.session;
  const result = await runLibraryJob(config, { isExtracted: needs.extract, isGenerated: needs.generate, isShellOnly: dev.isShellOnly, worker, changedFiles });
  if (result.isGeneratedChanged) dev.session.preview.expectBuild();
  dev.events.finish('library', { data: result.isDataChanged });
  reportProblems(dev.events, result.problems);
  console.log(`library: ${needs.extract ? 'extracted' : 'generate steps'} in ${Date.now() - started} ms; data ${result.isDataChanged ? 'changed' : 'same'}`);
}

/** Runs one batch at a time. Changes that come during a batch are merged into the next one. */
function queueChanges(dev, files, needs) {
  files.forEach((file) => console.log(`changed: ${relative(file)}`));
  if (dev.session && dev.session.quality && files.length) dev.session.quality.onChanges(files);
  Object.keys(needs).forEach((key) => { dev.queued[key] = dev.queued[key] || needs[key]; });
  dev.queuedFiles = new Set([...(dev.queuedFiles || []), ...files]);
  if (dev.isBusy) return;
  dev.isBusy = true;
  const next = dev.queued;
  // The saved files tell the extract worker which library to extract again (extract/site/site-session.cjs).
  const changedFiles = [...dev.queuedFiles];
  dev.queued = {};
  dev.queuedFiles = new Set();
  runChanges(dev, next, changedFiles)
    .catch((error) => { console.log(`neo-docs dev: ${error.message}`); dev.events.fail('library', errorOf(error)); })
    .finally(() => {
      dev.isBusy = false;
      publishPendingQuality(dev);
      if (Object.values(dev.queued).some(Boolean)) queueChanges(dev, [], {});
    });
}

/** `site.llms` of the config of now. A config error counts as off: the page shows the error. */
function isLlmsOn() {
  try { return readConfig().llms; } catch { return false; }
}

async function startDev({ siteRoot, host = '127.0.0.1', port = 8888, isStrictPort = false, isShellOnly = false }) {
  const dev = { events: createDevEvents(), queued: {}, isBusy: false, isRestart: false, isShellOnly, isQualityPending: false, session: null };
  dev.onChanges = (files, needs) => queueChanges(dev, files, needs);
  const layout = {
    layoutFile: () => (dev.session ? dev.session.config : readConfig()).layout,
    onSaved: (file) => dev.onChanges([file], { layout: true }),
  };
  const started = await startSiteServer({ root: siteRoot, dataRoot: SITE_DATA, host, port, isStrict: isStrictPort, events: dev.events, layout, themeHead: createThemeHead(readConfig), isLlmsOn });
  if (started.port !== port) console.log(`neo-docs dev: port ${port} is in use, so the server uses port ${started.port}.`);
  console.log(`neo-docs dev: http://localhost:${started.port}/ (site ${relative(siteRoot)})`);
  dev.port = started.port;
  try {
    dev.session = await startSession(dev);
  } catch (error) {
    console.log(`neo-docs dev: ${error.message}`);
    dev.events.fail('library', errorOf(error));
  }
  return dev;
}

module.exports = { startDev };
