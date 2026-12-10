// @ts-check
/*
 * Size texts for the Bundle page and the `neo-docs analyze` summary. 1 kB = 1000 bytes, as in the
 * Angular CLI build table and its budgets. No DOM.
 */

/**
 * A byte count as text: "512 B", "70.9 kB", "1.25 MB".
 *
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytes(bytes) {
  const value = Math.max(0, Math.round(bytes || 0));
  if (value < 1000) return `${value} B`;
  if (value < 1000 * 1000) return `${(value / 1000).toFixed(1)} kB`;
  return `${(value / (1000 * 1000)).toFixed(2)} MB`;
}

/**
 * A part of a total as text: "12.5 %", "< 0.1 %" for a very small part, "0 %" for nothing.
 *
 * @param {number} part
 * @param {number} total
 * @returns {string}
 */
export function formatPercent(part, total) {
  if (!total || !part) return '0 %';
  const percent = (part / total) * 100;
  return percent < 0.1 ? '< 0.1 %' : `${percent.toFixed(1)} %`;
}
