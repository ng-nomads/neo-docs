/*
 * Checks the Angular budgets of a build configuration against the analysis, with the rules of the
 * Angular CLI: raw sizes, and
 *   initial            the initial files together
 *   allScript, all     every script / every file (no component stylesheet)
 *   anyScript, any     each script / each file: the result names the biggest one
 *   anyComponentStyle  each component stylesheet (the metafile has them as .css outputs)
 *   bundle             the files with this name (main, polyfills, styles, a lazy chunk name)
 * The status of a budget is its worst limit: "error", "warning" or "ok"; "skipped" for a type that
 * is not known or a size that does not parse.
 */
const { limitsOf } = require('./budget-limits.cjs');

const STATUS_ORDER = ['ok', 'warning', 'error'];
const sum = (files) => files.reduce((total, file) => total + file.raw, 0);

/** The measured items of a budget: [{ label, size }]. Null for a type that is not known. */
function measure(budget, facts) {
  const scripts = facts.files.filter((file) => file.type === 'script');
  const each = (files) => files.map((file) => ({ label: file.file, size: file.raw }));
  switch (budget.type) {
    case 'initial': return [{ label: 'initial', size: sum(facts.files.filter((file) => file.isInitial)) }];
    case 'allScript': return [{ label: 'all scripts', size: sum(scripts) }];
    case 'all': return [{ label: 'all files', size: sum(facts.files) }];
    case 'anyScript': return each(scripts);
    case 'any': return each(facts.files);
    case 'anyComponentStyle': return each(facts.componentStyles);
    case 'bundle': return budget.name ? [{ label: budget.name, size: sum(facts.files.filter((file) => file.name === budget.name)) }] : null;
    default: return null;
  }
}

/** The worst status of one size against the limits. */
function statusOf(size, limits) {
  return limits.reduce((worst, limit) => {
    const isOver = limit.side === 'max' ? size > limit.bytes : size < limit.bytes;
    return isOver && STATUS_ORDER.indexOf(limit.severity) > STATUS_ORDER.indexOf(worst) ? limit.severity : worst;
  }, 'ok');
}

/**
 * @param {Record<string, any>[]} budgets the `budgets` list of angular.json
 * @param {{ files: { file: string, name: string, type: string, isInitial: boolean, raw: number }[], componentStyles: { file: string, raw: number }[] }} facts
 * @returns {{ type: string, name?: string, label: string, size: number, count: number, over: number, status: string, limits: object[] }[]}
 */
function checkBudgets(budgets, facts) {
  return budgets.map((budget) => {
    const limits = limitsOf(budget);
    const items = measure(budget, facts);
    const base = { type: String(budget.type), ...(budget.name ? { name: String(budget.name) } : {}), limits };
    if (!items || limits.some((limit) => Number.isNaN(limit.bytes))) return { ...base, label: base.name || base.type, size: 0, count: 0, over: 0, status: 'skipped' };
    const rated = items.map((item) => ({ ...item, status: statusOf(item.size, limits) }));
    const worst = rated.reduce((pick, item) => (STATUS_ORDER.indexOf(item.status) > STATUS_ORDER.indexOf(pick.status) || (item.status === pick.status && item.size > pick.size) ? item : pick), rated[0] || { label: 'none', size: 0, status: 'ok' });
    return { ...base, label: worst.label, size: worst.size, count: rated.length, over: rated.filter((item) => item.status !== 'ok').length, status: worst.status };
  });
}

module.exports = { checkBudgets, statusOf };
