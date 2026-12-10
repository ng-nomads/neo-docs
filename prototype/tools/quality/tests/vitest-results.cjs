/**
 * Reads the Vitest JSON report (the `json` reporter: Jest-like `testResults`, and `coverageMap`
 * when coverage is on) into the shape of the quality cache:
 *   { specs: { [relativeSpec]: { tests: [{ name, status, durationMs, failure }] } }, coverage }
 * status: 'passed' | 'failed' | 'skipped'. failure: { message, file, line } with the first stack
 * frame inside the library that is not in node_modules. Durations are whole milliseconds.
 */
const { relativeToLibrary } = require('../run/library-paths.cjs');
const { countCoverageReport } = require('../coverage/coverage-summary.cjs');

const STATUS = { passed: 'passed', failed: 'failed', skipped: 'skipped', pending: 'skipped', todo: 'skipped', disabled: 'skipped' };
const STACK_FRAME = /\(?((?:file:\/\/)?\/[^\s():]+):(\d+):(\d+)\)?/g;

/** The first stack frame in a library file (not node_modules): { file, line }, or null. */
function findFailurePlace(text, paths) {
  for (const match of text.matchAll(STACK_FRAME)) {
    if (match[1].includes('/node_modules/')) continue;
    return { file: relativeToLibrary(match[1], paths), line: Number(match[2]) };
  }
  return null;
}

/** The failure of a test: first message line(s) without the stack, and the place. */
function readFailure(messages, paths) {
  if (!messages || !messages.length) return null;
  const text = messages.join('\n');
  const message = text.split('\n').filter((line) => !/^\s+at /.test(line)).join('\n').trim().slice(0, 600);
  const place = findFailurePlace(text, paths);
  return { message, file: place ? place.file : null, line: place ? place.line : null };
}

function readTest(assertion, paths) {
  const status = STATUS[assertion.status] || 'skipped';
  const test = { name: assertion.fullName || [...(assertion.ancestorTitles || []), assertion.title].join(' '), status, durationMs: Math.round(assertion.duration || 0) };
  if (status === 'failed') test.failure = readFailure(assertion.failureMessages, paths);
  return test;
}

/**
 * @param report the parsed JSON report
 * @param paths { libraryRoot, anchor } (library-paths.cjs)
 */
function readVitestReport(report, paths) {
  const specs = {};
  (report.testResults || []).forEach((suite) => {
    const tests = (suite.assertionResults || []).map((assertion) => readTest(assertion, paths));
    if (suite.status === 'failed' && !tests.some((test) => test.status === 'failed')) {
      tests.push({ name: '(the spec file did not load)', status: 'failed', durationMs: 0, failure: readFailure([suite.message || 'Load error'], paths) });
    }
    specs[relativeToLibrary(suite.name, paths)] = { tests };
  });
  const coverage = {};
  Object.entries(countCoverageReport(report.coverageMap)).forEach(([file, counts]) => {
    coverage[relativeToLibrary(file, paths)] = counts;
  });
  return { specs, coverage: report.coverageMap ? coverage : null };
}

module.exports = { readVitestReport, readFailure };
