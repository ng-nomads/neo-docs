// @ts-check
/*
 * The muted line of the dashboard summary when `relations.exclude` hides package items:
 * "12 external items hidden by relations.exclude." (inventory `stats.hiddenExternals`).
 */
import { formatCount } from './view-frame.js';

/**
 * @param {{ hiddenExternals?: { count: number } }} stats  inventory `stats`
 * @returns {string} the line, or "" when the config hides nothing
 */
export function hiddenNoteHtml(stats) {
  const hidden = stats.hiddenExternals;
  if (!hidden || !hidden.count) return '';
  const items = hidden.count === 1 ? 'external item' : 'external items';
  return `<span class="figure-hint" data-hidden-externals>${formatCount(hidden.count)} ${items} hidden by relations.exclude.</span>`;
}
