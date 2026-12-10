/*
 * The limits of one Angular budget, as the Angular CLI reads them (@angular/build
 * utils/bundle-calculator): a size is "<number>[b|kb|mb|gb|%]", with 1 kb = 1000 bytes. A percent
 * is a part of the baseline. With a baseline, a maximum is baseline + value, a minimum is
 * baseline - value. `warning` and `error` give a minimum and a maximum.
 */
const UNITS = { b: 1, kb: 1000, mb: 1000 ** 2, gb: 1000 ** 3 };

/**
 * Bytes of a size text, or NaN.
 * @param {string} text
 * @param {string} [baseline]
 * @param {1 | -1} [factor] 1 for a maximum, -1 for a minimum
 * @returns {number}
 */
function sizeBytes(text, baseline, factor = 1) {
  const match = String(text).trim().match(/^(\d+(?:\.\d+)?)[ \t]*(%|[kmg]?b)?$/i);
  if (!match) return NaN;
  const base = (baseline && sizeBytes(baseline)) || 0;
  const unit = (match[2] || 'b').toLowerCase();
  const value = unit === '%' ? (base * Number(match[1])) / 100 : Number(match[1]) * UNITS[unit];
  return base ? base + value * factor : value;
}

/** The keys of a budget that give a limit: [key, severity, side]. */
const LIMIT_KEYS = [
  ['maximumWarning', 'warning', 'max'], ['maximumError', 'error', 'max'],
  ['minimumWarning', 'warning', 'min'], ['minimumError', 'error', 'min'],
  ['warning', 'warning', 'min'], ['warning', 'warning', 'max'],
  ['error', 'error', 'min'], ['error', 'error', 'max'],
];

/**
 * @param {Record<string, string>} budget an item of `budgets` in angular.json
 * @returns {{ severity: 'warning' | 'error', side: 'max' | 'min', text: string, bytes: number }[]}
 */
function limitsOf(budget) {
  return LIMIT_KEYS.filter(([key]) => budget[key] !== undefined).map(([key, severity, side]) => ({
    severity, side, text: String(budget[key]), bytes: Math.round(sizeBytes(budget[key], budget.baseline, side === 'max' ? 1 : -1)),
  }));
}

module.exports = { sizeBytes, limitsOf };
