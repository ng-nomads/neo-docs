/**
 * Reads ESLint results (the Node API result list, or the `-f json` report: the same shape) into
 * the shape of the quality cache: { [relativeFile]: { errors, warnings, problems } }.
 * A problem is { line, column, rule, severity: 'error' | 'warning', message }.
 */
const { relativeToLibrary } = require('../run/library-paths.cjs');

function readProblem(message) {
  return {
    line: message.line || 0,
    column: message.column || 0,
    rule: message.ruleId || (message.fatal ? 'parse error' : ''),
    severity: message.severity === 2 ? 'error' : 'warning',
    message: String(message.message || '').trim(),
  };
}

/** @param results ESLint results; @param paths { libraryRoot, anchor } */
function readLintResults(results, paths) {
  const files = {};
  (results || []).forEach((result) => {
    const problems = (result.messages || []).map(readProblem);
    files[relativeToLibrary(result.filePath, paths)] = {
      errors: problems.filter((problem) => problem.severity === 'error').length,
      warnings: problems.filter((problem) => problem.severity === 'warning').length,
      problems,
    };
  });
  return files;
}

module.exports = { readLintResults };
