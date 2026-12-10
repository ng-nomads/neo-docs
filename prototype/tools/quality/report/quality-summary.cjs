/**
 * The quality of one docs entry, from the results (quality cache or CI reports) and the files of
 * the entry (component-map.cjs).
 * - summary (in library.json, small): { lint: { errors, warnings }, tests: { passed, failed,
 *   skipped }, coverage: { lines, branches, functions } }. A part is left out when no file of the
 *   entry has results for it.
 * - details (data/quality/<id>.json, loaded on demand): lint problems, every test with its status
 *   and duration, coverage per own file.
 * Lists are sorted, so the same results always give the same bytes.
 */
const { addCounts, percentages } = require('../coverage/coverage-summary.cjs');

const byPlace = (a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column || a.message.localeCompare(b.message);

function summarizeLint(files, lintFiles) {
  const linted = [...files.ownFiles, ...files.specFiles].filter((file) => lintFiles[file]);
  if (!linted.length) return null;
  const problems = linted.flatMap((file) => lintFiles[file].problems.map((problem) => ({ file, ...problem }))).sort(byPlace);
  const errors = problems.filter((problem) => problem.severity === 'error').length;
  return { summary: { errors, warnings: problems.length - errors }, details: problems };
}

function summarizeTests(files, specs) {
  const ran = files.specFiles.filter((spec) => specs[spec]);
  // Tests ran, but this entry has no spec: say so ("Tests none"), do not hide it.
  if (!ran.length) return { summary: { passed: 0, failed: 0, skipped: 0 }, details: [] };
  const tests = ran.flatMap((spec) => specs[spec].tests.map((test) => ({ spec, ...test })));
  const countOf = (status) => tests.filter((test) => test.status === status).length;
  return { summary: { passed: countOf('passed'), failed: countOf('failed'), skipped: countOf('skipped') }, details: tests };
}

function summarizeCoverage(files, coverageFiles) {
  const covered = files.ownFiles.filter((file) => coverageFiles[file]);
  if (!covered.length) return null;
  const details = covered.map((file) => ({ file, ...percentages(coverageFiles[file]) }));
  return { summary: percentages(addCounts(covered.map((file) => coverageFiles[file]))), details };
}

/**
 * @param files { ownFiles, specFiles } of the entry
 * @param results { lint: files | null, tests: specs | null, coverage: files | null }
 * @returns {{ summary, details } | null} null when the entry has no results at all
 */
function summarizeEntry(files, results) {
  const parts = {
    lint: results.lint ? summarizeLint(files, results.lint) : null,
    tests: results.tests ? summarizeTests(files, results.tests) : null,
    coverage: results.coverage ? summarizeCoverage(files, results.coverage) : null,
  };
  const names = Object.keys(parts).filter((name) => parts[name]);
  if (!names.length) return null;
  return {
    summary: Object.fromEntries(names.map((name) => [name, parts[name].summary])),
    details: Object.fromEntries(names.map((name) => [name, parts[name].details])),
  };
}

module.exports = { summarizeEntry };
