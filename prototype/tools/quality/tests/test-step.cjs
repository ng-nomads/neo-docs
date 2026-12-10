/**
 * One test run, and its results into the quality cache (tests.json, coverage.json).
 * A full run replaces the saved results. A delta run replaces the specs that ran, and merges
 * the coverage of the files of their components (coverage-merge.cjs). Each spec keeps the hash
 * of its folder's source files, so a restart runs only the specs whose component changed.
 */
const path = require('path');
const { hashText } = require('../run/library-paths.cjs');
const { mergeCoverage } = require('../coverage/coverage-merge.cjs');
const { hashSpecInputs } = require('./spec-select.cjs');
const { runTests } = require('./test-runner.cjs');

/** Changes when the runner or its options change: then the saved results are not comparable. */
const runnerKeyOf = (runner, hasCoverage) => hashText(JSON.stringify({ ...runner, hasCoverage }));

function countTests(specs) {
  const counts = { specs: Object.keys(specs).length, passed: 0, failed: 0, skipped: 0 };
  Object.values(specs).forEach((spec) => spec.tests.forEach((test) => { counts[test.status] += 1; }));
  return counts;
}

/** The files in the run's coverage that sit in the folder of a spec that ran. */
function ownFilesOf(specs, coverage) {
  const folders = new Set(specs.map((spec) => path.posix.dirname(spec)));
  return new Set(Object.keys(coverage).filter((file) => folders.has(path.posix.dirname(file))));
}

/**
 * @param context { runner, store, paths, libraryRoot, hasCoverage }
 * @param selection { isFull, specs, removedSpecs } (spec-select.cjs)
 * @returns { isFull, hasNoDelta, specs, passed, failed, skipped, ms }
 */
async function runTestStep(context, selection) {
  const { runner, store, libraryRoot, hasCoverage } = context;
  const runnerKey = runnerKeyOf(runner, hasCoverage);
  const run = selection.specs.length || selection.isFull
    ? await runTests(runner, { libraryRoot, specs: selection.isFull ? null : selection.specs, hasCoverage, reportFile: store.reportFile, coverageWork: store.coverageWork, paths: context.paths })
    : { results: { specs: {}, coverage: null }, ms: 0, isFull: false };
  const savedTests = store.read('tests');
  const specs = run.isFull || !savedTests ? {} : { ...savedTests.specs };
  selection.removedSpecs.forEach((spec) => delete specs[spec]);
  Object.entries(run.results.specs).forEach(([spec, result]) => {
    specs[spec] = { inputHash: hashSpecInputs(path.join(libraryRoot, spec)), tests: result.tests };
  });
  store.write('tests', { runnerKey, specs });
  if (hasCoverage && run.results.coverage) {
    const saved = (store.read('coverage') || {}).files || {};
    const ownFiles = ownFilesOf(Object.keys(run.results.specs), run.results.coverage);
    store.write('coverage', { files: mergeCoverage(saved, run.results.coverage, { isFull: run.isFull, ownFiles }) });
  }
  return { isFull: run.isFull, hasNoDelta: run.isFull && !selection.isFull, ...countTests(run.results.specs), ms: run.ms };
}

module.exports = { runTestStep, runnerKeyOf, countTests };
