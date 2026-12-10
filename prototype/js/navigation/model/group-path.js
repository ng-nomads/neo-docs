// @ts-check
/* The group path of an entry, for the header menu, the breadcrumbs, the search results and the page header. */
import { categoryLabel, folderLabel, LIB } from '../../core/library-state.js';
import { SITE } from '../../core/site-config.js';

/**
 * The group path of an entry: from its tag or story (library data `groupPath`), else from its folder.
 *
 * @param {Entry} entry
 * @returns {string[]} For example ['Organisms', 'Analytics'].
 */
export function groupPathOf(entry) {
  if (entry.groupPath && entry.groupPath.length) return entry.groupPath;
  return [categoryLabel(entry.category), ...(entry.group ? [folderLabel(entry.group.split('/')[0])] : [])];
}

/**
 * The top groups that come first: the config `groups.order`; without it, the order of the site folders.
 *
 * @returns {string[]}
 */
export function topGroupOrder() {
  if (LIB.groupOrder && LIB.groupOrder.length) return LIB.groupOrder;
  return Object.values(SITE.categories).sort((first, second) => first.order - second.order).map((category) => category.label);
}

/**
 * The group path as one line: "Organisms › Analytics".
 *
 * @param {Entry} entry
 * @returns {string}
 */
export const groupLine = (entry) => groupPathOf(entry).join(' › ');
