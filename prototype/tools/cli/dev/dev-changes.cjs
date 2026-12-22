/**
 * `neo-docs dev`, the changes: runs one batch of changes (config restart, layout, preview, library
 * job) at a time. Changes that come during a batch are merged into the next one.
 */
const { runLibraryJob } = require('../library-steps.cjs');
const { publishPendingQuality } = require('./dev-quality.cjs');
const { startSession, runLayoutStep, reportProblems, relative, errorOf } = require('./dev-session.cjs');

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

module.exports = { queueChanges };
