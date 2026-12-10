/**
 * The quality part of `neo-docs dev` (off unless the config turns it on).
 * - First run: lint every file (the ESLint cache makes a restart fast); run every spec with
 *   coverage, or after a restart only the specs whose component changed (spec-select.cjs).
 * - Each saved file: format it (format.onSave), lint it, run the specs of its component.
 * Jobs run one at a time; files saved during a job are merged into the next one.
 * It reports progress with onStatus("Linting 1 file…") and new results with onResults().
 */
const path = require('path');
const { detectRunners } = require('./detect-runners.cjs');
const { openStore } = require('./quality-store.cjs');
const { findFiles } = require('./library-paths.cjs');
const { startLintWorker } = require('../lint/lint-client.cjs');
const { runLintStep } = require('../lint/lint-step.cjs');
const { runTestStep, runnerKeyOf } = require('../tests/test-step.cjs');
const { selectSpecs, selectStaleSpecs } = require('../tests/spec-select.cjs');
const { createWriteGuard } = require('../format/write-guard.cjs');
const { formatChangedFiles } = require('../format/format-on-save.cjs');

const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function logLint(log, result) {
  if (result) log(`quality: lint ${plural(result.files, 'file')} (${result.isFull ? 'full' : 'delta'}) in ${seconds(result.ms)}: ${plural(result.errors, 'error')}, ${plural(result.warnings, 'warning')}`);
}

function logTests(log, result) {
  const kind = result.hasNoDelta ? 'full: the test command has no {specs}, so it cannot run a delta' : result.isFull ? 'full' : 'delta';
  log(`quality: tests ${plural(result.specs, 'spec')} (${kind}) in ${seconds(result.ms)}: ${result.passed} passed, ${result.failed} failed, ${result.skipped} skipped`);
}

/** The test selection of the first run: full without comparable saved results, else the stale specs. */
function firstSelection(context) {
  const saved = context.store.read('tests');
  const hasCoverage = !context.hasCoverage || context.store.read('coverage');
  if (!saved || saved.runnerKey !== runnerKeyOf(context.runner.tests, context.hasCoverage) || !hasCoverage) return { isFull: true, specs: [], removedSpecs: [] };
  const specFiles = findFiles(context.runner.tests.specRoot, /\.spec\.ts$/);
  return { isFull: false, ...selectStaleSpecs(specFiles, saved.specs, { libraryRoot: context.libraryRoot }) };
}

async function runLint(context, files) {
  if (!context.runner.lint) return;
  const count = files ? files.length : 0;
  context.onStatus(files ? `Linting ${plural(count, 'file')}…` : 'Linting all files…');
  logLint(context.log, await runLintStep({ ...context, runner: context.runner.lint }, files));
  context.onResults();
}

async function runTests(context, selection) {
  if (!context.runner.tests || (!selection.isFull && !selection.specs.length && !selection.removedSpecs.length)) return;
  context.onStatus(selection.isFull ? 'Running all specs…' : `Running ${plural(selection.specs.length, 'spec')}…`);
  logTests(context.log, await runTestStep({ ...context, runner: context.runner.tests }, selection));
  context.onResults();
}

/** One job: `files` null is the first run, else the saved files (absolute). */
async function runJob(context, files) {
  if (!files) {
    await runLint(context, null);
    if (!context.runner.tests) return;
    const selection = firstSelection(context);
    const isUpToDate = !selection.isFull && !selection.specs.length && !selection.removedSpecs.length;
    if (isUpToDate) context.log('quality: tests up to date: no component changed since the last run');
    else await runTests(context, selection);
    return;
  }
  const changed = await formatChangedFiles(context, files);
  if (!changed.length) return;
  await runLint(context, changed);
  if (context.runner.tests) await runTests(context, selectSpecs(changed, { libraryRoot: context.libraryRoot, fullRunFiles: context.runner.tests.fullRunFiles }));
}

/** Starts the next job when none runs: the first run, else the saved files merged so far. */
function runNextJob(context, queue, life) {
  if (queue.isBusy || (!queue.isFirstWaiting && !queue.files.size)) return;
  const files = queue.isFirstWaiting ? null : [...queue.files];
  queue.isFirstWaiting = false;
  if (files) queue.files.clear();
  queue.isBusy = true;
  queue.idle = runJob(context, files)
    .then(() => false)
    .catch((error) => { context.log(`quality: ${error.message}`); return true; })
    .then((isFailed) => {
      queue.isBusy = false;
      if (life.isStopped) return;
      if (isFailed) context.onStatus('Quality run failed. See the dev server log.');
      else if (!queue.isFirstWaiting && !queue.files.size) context.onStatus(null);
      runNextJob(context, queue, life);
    });
}

/** The lint worker, when ESLint runs through its Node API or format on save is on. */
function startWorkerFor(config, runner, store) {
  const isNeeded = (runner.lint && runner.lint.kind === 'eslint') || config.quality.format.isOnSave;
  if (!isNeeded) return null;
  return startLintWorker({ libraryRoot: config.libraryRoot, configFile: runner.lint ? runner.lint.configFile : null, cacheLocation: store.eslintCache });
}

/**
 * @param options { config, onStatus(text | null), onResults(), log(line) }
 * @returns {{ start(), onChanges(files), stop(), whenIdle() }}
 */
function createQualitySession({ config, onStatus, onResults, log = console.log }) {
  const runner = detectRunners(config);
  const store = openStore(config.libraryRoot);
  const worker = startWorkerFor(config, runner, store);
  const life = { isStopped: false };
  const context = {
    config, runner, store, worker, log, guard: createWriteGuard(),
    onStatus: (text) => { if (!life.isStopped) onStatus(text); },
    onResults: () => { if (!life.isStopped) onResults(); },
    libraryRoot: config.libraryRoot, hasCoverage: config.quality.tests.hasCoverage,
    paths: { libraryRoot: config.libraryRoot, anchor: runner.anchor },
  };
  const queue = { isBusy: false, isFirstWaiting: false, files: new Set(), idle: Promise.resolve() };
  const next = () => runNextJob(context, queue, life);
  return {
    start() { queue.isFirstWaiting = true; next(); },
    onChanges(files) {
      files.filter((file) => file.startsWith(config.libraryRoot + path.sep) && !file.includes(`${path.sep}node_modules${path.sep}`)).forEach((file) => queue.files.add(file));
      next();
    },
    whenIdle: () => queue.idle,
    stop() { life.isStopped = true; if (worker) worker.stop(); },
  };
}

module.exports = { createQualitySession };
