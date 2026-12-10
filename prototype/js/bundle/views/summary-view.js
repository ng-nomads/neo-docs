// @ts-check
/*
 * The top of the Bundle page: the summary figures (initial and lazy sizes, chunk count, budget
 * results) and the budget list. Sizes of files are measured: raw, gzip (level 9), brotli (quality 11).
 */
import { esc } from '../../core/dom.js';
import { formatBytes } from '../model/size-format.js';

const STATUS = {
  ok: { icon: 'check_circle', label: 'OK' },
  warning: { icon: 'warning', label: 'Warning' },
  error: { icon: 'error', label: 'Error' },
  skipped: { icon: 'help', label: 'Not checked' },
};

/**
 * "80.1 kB gzip · 70.9 kB brotli".
 *
 * @param {{ gzip: number, brotli: number }} total
 * @returns {string}
 */
const compressedText = (total) => `${formatBytes(total.gzip)} gzip · ${formatBytes(total.brotli)} brotli`;

/** One figure of the summary card. */
function figureHtml(label, value, hints) {
  return `<li class="bundle-figure"><span class="figure-label">${esc(label)}</span><span class="figure-value">${esc(value)}</span>
    ${hints.map((hint) => `<span class="figure-hint">${esc(hint)}</span>`).join('')}</li>`;
}

/**
 * The count of each budget status: "2 OK, 1 warning".
 *
 * @param {any[]} budgets
 * @returns {string}
 */
function budgetCountText(budgets) {
  if (!budgets.length) return 'No budgets';
  const counts = ['error', 'warning', 'ok', 'skipped'].map((status) => [status, budgets.filter((budget) => budget.status === status).length]).filter(([, count]) => count);
  return counts.map(([status, count]) => `${count} ${status === 'ok' ? 'OK' : status === 'skipped' ? 'not checked' : `${status}${count === 1 ? '' : 's'}`}`).join(', ');
}

/**
 * The summary card.
 *
 * @param {any} report
 * @returns {string}
 */
export function summaryHtml(report) {
  const { initial, lazy, all } = report.totals;
  const figures = [
    figureHtml('Initial', formatBytes(initial.raw), [compressedText(initial), `${initial.files} ${initial.files === 1 ? 'file' : 'files'} load at start`]),
    figureHtml('Lazy', formatBytes(lazy.raw), [compressedText(lazy), `${lazy.files} ${lazy.files === 1 ? 'file' : 'files'} load later`]),
    figureHtml('Chunks', String(all.files), [`${formatBytes(all.raw)} raw in all`]),
    figureHtml('Budgets', budgetCountText(report.budgets), [`From angular.json (${report.configuration})`]),
  ];
  return `<ul class="bundle-summary card" aria-label="Summary">${figures.join('')}</ul>`;
}

/** The limit that the status names (or the first one), as text. */
function limitText(budget) {
  const limit = budget.limits.find((item) => item.severity === budget.status) || budget.limits[0];
  if (!limit) return '—';
  return `${limit.side === 'max' ? 'Max.' : 'Min.'} ${limit.severity} ${formatBytes(limit.bytes)} (${esc(limit.text)})`;
}

/**
 * The budget list. Empty text when the configuration has no budgets.
 *
 * @param {any} report
 * @returns {string}
 */
export function budgetsHtml(report) {
  if (!report.budgets.length) return `<section class="bundle-section"><h2>Budgets</h2><p class="bundle-note">The ${esc(report.configuration)} configuration has no budgets in angular.json.</p></section>`;
  const rows = report.budgets.map((budget) => {
    const status = STATUS[budget.status] || STATUS.skipped;
    const many = budget.count > 1 ? ` <span class="bundle-dim">(biggest of ${budget.count})</span>` : '';
    return `<tr><td><span class="bundle-status is-${esc(budget.status)}"><span class="ms" aria-hidden="true">${status.icon}</span>${status.label}</span></td>
      <td><code>${esc(budget.type)}</code>${budget.name ? ` <code>${esc(budget.name)}</code>` : ''}</td>
      <td class="bundle-path">${esc(budget.label)}${many}</td><td class="num">${formatBytes(budget.size)}</td><td>${limitText(budget)}</td></tr>`;
  });
  return `<section class="bundle-section"><h2>Budgets</h2>
    <div class="table-scroll"><table class="bundle-table"><thead><tr><th scope="col">Status</th><th scope="col">Budget</th><th scope="col">Measured</th><th scope="col" class="num">Size</th><th scope="col">Limit</th></tr></thead>
    <tbody>${rows.join('')}</tbody></table></div></section>`;
}
