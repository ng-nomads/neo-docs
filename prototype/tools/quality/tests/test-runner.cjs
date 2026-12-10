/**
 * Runs the library's tests once and reads the report.
 * - angular: `ng test <project> --no-watch --reporters=json --output-file=<report>`, with
 *   `--include <spec>` per spec for a delta run, and `--coverage --coverage-reporters=text-summary`
 *   when coverage is on (the JSON report then holds the coverage map: no coverage files to read).
 *   VITEST_COVERAGE_DIR points the coverage work folder into the neo-docs cache, for libraries
 *   whose vitest config reads it.
 * - command: the config command, {specs} and {output} filled in. Without {specs}, a full run.
 * The report is Vitest JSON or JUnit XML (the first character tells which).
 */
const fs = require('fs');
const path = require('path');
const { expandCommand, runCommand } = require('../run/run-command.cjs');
const { readVitestReport } = require('./vitest-results.cjs');
const { readJunitReport } = require('./junit-results.cjs');

function angularCommand(runner, { libraryRoot, specs, hasCoverage, reportFile }) {
  const ng = path.join(libraryRoot, 'node_modules/@angular/cli/bin/ng.js');
  const coverage = hasCoverage ? ['--coverage', '--coverage-reporters=text-summary'] : ['--no-coverage'];
  const include = (specs || []).flatMap((spec) => ['--include', spec]);
  return [process.execPath, ng, 'test', runner.project, '--no-watch', '--reporters=json', `--output-file=${reportFile}`, ...coverage, ...include];
}

/** Reads a report file into { specs, coverage } (vitest-results.cjs shape). */
function readTestReport(file, paths) {
  const text = fs.readFileSync(file, 'utf8');
  return text.trimStart().startsWith('<') ? readJunitReport(text, paths) : readVitestReport(JSON.parse(text), paths);
}

/**
 * @param runner from detect-runners.cjs (kind 'angular' or 'command')
 * @param options { libraryRoot, specs (null = full run), hasCoverage, reportFile, coverageWork, paths }
 * @returns {Promise<{ results, ms, isFull }>} results: { specs, coverage }
 */
async function runTests(runner, options) {
  const isFull = !options.specs || !runner.hasDelta;
  const specs = isFull ? null : options.specs;
  fs.rmSync(options.reportFile, { force: true });
  fs.mkdirSync(path.dirname(options.reportFile), { recursive: true });
  const parts = runner.kind === 'angular'
    ? angularCommand(runner, { ...options, specs })
    : expandCommand(runner.command, { files: specs || [], output: options.reportFile });
  const run = await runCommand(parts, { cwd: options.libraryRoot, env: { VITEST_COVERAGE_DIR: options.coverageWork } });
  if (!fs.existsSync(options.reportFile)) {
    throw new Error(`the test runner wrote no report (exit code ${run.code}): ${run.log.trim().split('\n').slice(-4).join(' / ')}`);
  }
  return { results: readTestReport(options.reportFile, options.paths), ms: run.ms, isFull };
}

module.exports = { runTests, readTestReport };
