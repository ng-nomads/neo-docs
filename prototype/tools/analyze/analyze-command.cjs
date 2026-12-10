/*
 * `neo-docs analyze [--project <name>] [--stats <file>] [--out <folder>] [--config <file>]`:
 * the production bundle analyzer. It builds the app (or reads a stats file), writes analyze.json
 * (report/run-analysis.cjs) and prints a summary. Exit code 1 when a budget has the status "error",
 * so a CI job can stop on it. It runs also when `analyze.enabled` is not true; then it says that the
 * Bundle page of the site is off.
 */
const { runAnalysis } = require('./report/run-analysis.cjs');
const { summaryLines } = require('./report/summary-print.cjs');

const OFF_NOTE = 'The Bundle page is off. Set analyze.enabled to true in neo-docs.config.json to show it.';

/**
 * @param {{ configFile: string, project?: string, statsFile?: string, outFolder?: string }} options
 * @returns {Promise<number>} the exit code
 */
async function analyzeCommand(options) {
  const result = runAnalysis(options);
  const lines = await summaryLines(result.report, { file: result.file, base: process.cwd() });
  lines.forEach((line) => console.log(line));
  if (result.isBuildFailed) console.log('  note: ng build ended with an error (for example a budget error). The analysis uses its output.');
  if (!result.settings.isEnabled) console.log(OFF_NOTE);
  const errors = result.report.budgets.filter((budget) => budget.status === 'error');
  if (errors.length) console.log(`neo-docs analyze: ${errors.length} budget ${errors.length === 1 ? 'error' : 'errors'}.`);
  return errors.length ? 1 : 0;
}

module.exports = { analyzeCommand, OFF_NOTE };
