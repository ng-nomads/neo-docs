/*
 * The summary that `neo-docs analyze` prints: totals, the biggest packages and the budgets.
 * Size texts come from the shell module (js/bundle/model/size-format.js), so both say the same.
 */
const path = require('path');
const { pathToFileURL } = require('url');

const FORMAT = pathToFileURL(path.join(__dirname, '../../../js/bundle/model/size-format.js')).href;
const TOP_PACKAGES = 5;

/** "70.9 kB raw, 21.0 kB gzip, 18.2 kB brotli (3 files)". */
const sizeLine = (format, total) => `${format.formatBytes(total.raw)} raw, ${format.formatBytes(total.gzip)} gzip, ${format.formatBytes(total.brotli)} brotli (${total.files} ${total.files === 1 ? 'file' : 'files'})`;

/** One budget line: "error  initial: 260.5 kB, limit maximumError 250kb (250.0 kB)". */
function budgetLine(format, budget) {
  if (budget.status === 'skipped') return `  skipped  ${budget.type}: the type or a size is not known to neo-docs`;
  const hit = budget.limits.find((limit) => limit.severity === budget.status) || budget.limits[0];
  const limit = hit ? `, ${hit.side === 'max' ? 'maximum' : 'minimum'} ${hit.severity} ${hit.text} (${format.formatBytes(hit.bytes)})` : '';
  const many = budget.count > 1 ? ` (biggest of ${budget.count}; ${budget.over} over)` : '';
  return `  ${budget.status.padEnd(8)} ${budget.type}${budget.name ? ` ${budget.name}` : ''}: ${budget.label} ${format.formatBytes(budget.size)}${limit}${many}`;
}

/**
 * @param {Record<string, any>} report the analysis
 * @param {{ file: string, base: string }} where the written file and the folder that paths are relative to
 * @returns {Promise<string[]>} the lines
 */
async function summaryLines(report, { file, base }) {
  const format = await import(FORMAT);
  const lines = [
    `neo-docs analyze: ${report.project} (${report.configuration}), Angular ${report.angular || 'unknown'}`,
    `  initial  ${sizeLine(format, report.totals.initial)}`,
    `  lazy     ${sizeLine(format, report.totals.lazy)}`,
    `  biggest packages (share of the raw size): ${report.packages.slice(0, TOP_PACKAGES).map((item) => `${item.name} ${format.formatBytes(item.raw)}`).join(', ')}`,
  ];
  if (report.budgets.length) lines.push('  budgets:', ...report.budgets.map((budget) => `  ${budgetLine(format, budget)}`));
  else lines.push('  budgets: none in this configuration');
  lines.push(`  written: ${path.relative(base, file) || file}`);
  return lines;
}

module.exports = { summaryLines };
