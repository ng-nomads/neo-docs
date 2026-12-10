/**
 * Coverage counts of one file, from the istanbul shape (coverage-final.json, and the
 * `coverageMap` of the Vitest JSON report) or from the coverage-summary.json shape.
 * A count is [covered, total]. Lines are counted like istanbul does: the line of each statement
 * start, with the highest hit count of the statements on that line.
 * Percentages are rounded to one decimal, so the same counts always give the same bytes.
 */

/** @returns {{ lines: number[], branches: number[], functions: number[] }} */
function countFileCoverage(fileCoverage) {
  const hitsByLine = new Map();
  Object.entries(fileCoverage.statementMap || {}).forEach(([key, location]) => {
    const line = location.start.line;
    const hits = fileCoverage.s[key] || 0;
    if (!hitsByLine.has(line) || hitsByLine.get(line) < hits) hitsByLine.set(line, hits);
  });
  const functionHits = Object.values(fileCoverage.f || {});
  const branchHits = Object.values(fileCoverage.b || {}).flat();
  const coveredOf = (list) => list.filter((hits) => hits > 0).length;
  return {
    lines: [coveredOf([...hitsByLine.values()]), hitsByLine.size],
    branches: [coveredOf(branchHits), branchHits.length],
    functions: [coveredOf(functionHits), functionHits.length],
  };
}

/** One file of coverage-summary.json: { lines: { covered, total }, ... }. */
function countSummaryEntry(summary) {
  const pair = (metric) => [summary[metric]?.covered ?? 0, summary[metric]?.total ?? 0];
  return { lines: pair('lines'), branches: pair('branches'), functions: pair('functions') };
}

/**
 * Counts of every file in a coverage report, by absolute path.
 * Accepts the istanbul shape and the summary shape; the summary's "total" key is skipped.
 */
function countCoverageReport(report) {
  const counts = {};
  Object.entries(report || {}).forEach(([file, value]) => {
    if (file === 'total' || !value || typeof value !== 'object') return;
    counts[value.path || file] = value.statementMap ? countFileCoverage(value) : countSummaryEntry(value);
  });
  return counts;
}

/** Percentage of a [covered, total] count. No total gives null (nothing to cover). */
function percentOf([covered, total]) {
  if (!total) return null;
  return Math.round((covered / total) * 1000) / 10;
}

/** The sum of several file counts. */
function addCounts(list) {
  const sum = { lines: [0, 0], branches: [0, 0], functions: [0, 0] };
  list.forEach((counts) => {
    Object.keys(sum).forEach((metric) => {
      sum[metric][0] += counts[metric][0];
      sum[metric][1] += counts[metric][1];
    });
  });
  return sum;
}

/** { lines: 87.5, branches: 80, functions: 75 } from counts. */
function percentages(counts) {
  return { lines: percentOf(counts.lines), branches: percentOf(counts.branches), functions: percentOf(counts.functions) };
}

module.exports = { countFileCoverage, countCoverageReport, addCounts, percentages, percentOf };
