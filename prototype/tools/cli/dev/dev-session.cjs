/**
 * `neo-docs dev`, the session: one run of the watch set-up for one config (extraction, prepare,
 * preview watch, source watch, quality) and the layout step. start-dev.cjs and dev-changes.cjs use it.
 */
const path = require('path');
const { readConfig, ROOT } = require('../../../../preview/tools/read-config.cjs');
const { requireTool } = require('../../install/load-module.cjs');
const { ensureDevMermaid } = require('../site-build/mermaid-chunk.cjs');
const { prepare, refreshShellData } = require('../../../../preview/tools/prepare-build.cjs');
const { startPreviewWatch } = require('./watch/preview-watch.cjs');
const { watchSources } = require('./watch/watch-sources.cjs');
const { runExtraction, dataFingerprint } = require('../library-steps.cjs');
const { createExtractWorker } = require('../../extract/session/worker-client.cjs');
const { formatError } = require('./watch/build-errors.cjs');
const { writeLayoutData } = require('../../../../preview/tools/generate/write-layout.cjs');
const { startDevQuality } = require('./dev-quality.cjs');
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

module.exports = { startSession, runLayoutStep, reportProblems, relative, errorOf };
