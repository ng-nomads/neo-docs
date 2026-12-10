/**
 * The results that `neo-docs build` (and the dev data step) shows, in one shape:
 *   { source, lint: files | null, tests: specs | null, coverage: files | null }
 * - build: each part from `quality.reports` (the CI made them), else from the last cache;
 * - dev: from the cache (the dev session keeps it up to date).
 * A cache part is used only when that part is on in the config. A report that is set but missing
 * prints a warning, and the cache is used for that part. The build never runs lint or tests.
 */
const fs = require('fs');
const { openStore } = require('../run/quality-store.cjs');
const { anchorOf } = require('../run/detect-runners.cjs');
const { readLintResults } = require('../lint/lint-results.cjs');
const { readTestReport } = require('../tests/test-runner.cjs');
const { countCoverageReport } = require('../coverage/coverage-summary.cjs');
const { relativeToLibrary } = require('../run/library-paths.cjs');

function readCoverageReport(file, paths) {
  const counts = countCoverageReport(JSON.parse(fs.readFileSync(file, 'utf8')));
  return Object.fromEntries(Object.entries(counts).map(([name, value]) => [relativeToLibrary(name, paths), value]));
}

/** The parts of the configured reports that exist. */
function readReports(reports, paths) {
  const found = { lint: null, tests: null, coverage: null };
  const exists = (name) => {
    if (!reports[name]) return false;
    if (fs.existsSync(reports[name])) return true;
    console.log(`neo-docs: warning: quality.reports.${name} ${reports[name]} does not exist; the last cache is used`);
    return false;
  };
  if (exists('lint')) found.lint = readLintResults(JSON.parse(fs.readFileSync(reports.lint, 'utf8')), paths);
  if (exists('tests')) {
    const testReport = readTestReport(reports.tests, paths);
    found.tests = testReport.specs;
    if (testReport.coverage && !reports.coverage) found.coverage = testReport.coverage;
  }
  if (exists('coverage')) found.coverage = readCoverageReport(reports.coverage, paths);
  return found;
}

function readCache(config) {
  const store = openStore(config.libraryRoot).readAll();
  const quality = config.quality;
  return {
    lint: quality.lint.isEnabled && store.lint ? store.lint.files : null,
    tests: quality.tests.isEnabled && store.tests ? store.tests.specs : null,
    coverage: quality.tests.hasCoverage && store.coverage ? store.coverage.files : null,
  };
}

/**
 * @param config the read config (read-config.cjs)
 * @param options.isBuild true in `neo-docs build`: the reports come first
 */
function readQualityResults(config, { isBuild = false } = {}) {
  const cache = readCache(config);
  if (!isBuild) return { source: 'cache', ...cache };
  const reports = readReports(config.quality.reports, { libraryRoot: config.libraryRoot, anchor: anchorOf(config) });
  const pick = (name) => reports[name] || cache[name];
  const isFromReports = Object.values(reports).some(Boolean);
  return { source: isFromReports ? 'reports' : 'cache', lint: pick('lint'), tests: pick('tests'), coverage: pick('coverage') };
}

module.exports = { readQualityResults };
