// @ts-check
/*
 * The navigation model of the header: the groups of every entry (from the group path of each entry)
 * and the pattern pages. The header menu, the sibling switcher, the search and presentation mode
 * read it from here. No DOM.
 */
import { displayName, folderLabel, LIB } from '../../core/library-state.js';
import { ancestorKeys, buildGroupTree, flattenGroups } from './group-model.js';
import { groupPathOf, topGroupOrder } from './group-path.js';

/** @typedef {import('./group-model.js').GroupNode} GroupNode */

/** The key of the Examples group. A group label cannot hold "/", so no library group has this key. */
export const EXAMPLES_KEY = '/examples';

/**
 * The groups of every entry, in the order of the config, with their sub-groups and counts.
 *
 * @returns {GroupNode[]}
 */
export const entryGroups = () => buildGroupTree(LIB.entries, { pathOf: groupPathOf, nameOf: displayName, order: topGroupOrder() });

/**
 * Every entry in the order of the navigation: group by group.
 *
 * @returns {Entry[]}
 */
export const orderedEntries = () => flattenGroups(entryGroups());

/**
 * The pattern pages, by the folder of their examples file: [{ label, patterns }].
 *
 * @returns {{ label: string, patterns: Pattern[] }[]}
 */
export function patternFolders() {
  const folders = new Map();
  (LIB.patterns || []).forEach((pattern) => folders.set(pattern.group, [...(folders.get(pattern.group) || []), pattern]));
  return [...folders.entries()].sort().map(([folder, patterns]) => ({ label: folderLabel(folder), patterns }));
}

/**
 * Finds a group by its key, at any depth.
 *
 * @param {GroupNode[]} nodes
 * @param {string} key
 * @returns {GroupNode | null}
 */
export function findGroup(nodes, key) {
  for (const node of nodes) {
    if (node.key === key) return node;
    const inside = findGroup(node.children, key);
    if (inside) return inside;
  }
  return null;
}

/**
 * The deepest group that lists the entry as a plain item. A single-entry sub-group joins its
 * parent (group-model.js), so this can be a group above the full group path.
 *
 * @param {Entry} entry
 * @returns {GroupNode | null}
 */
export function groupOfEntry(entry) {
  const nodes = entryGroups();
  const keys = ancestorKeys(groupPathOf(entry)).reverse();
  for (const key of keys) {
    const node = findGroup(nodes, key);
    if (node && node.items.includes(entry)) return node;
  }
  return null;
}

/**
 * The top group key of an entry, for example "Input" for ['Input', 'Date Picker'].
 *
 * @param {Entry} entry
 * @returns {string}
 */
export const topKeyOf = (entry) => groupPathOf(entry)[0];

/**
 * The entries next to an entry: the plain items of its group, in the order of the navigation.
 *
 * @param {Entry} entry
 * @returns {Entry[]}
 */
export function siblingsOf(entry) {
  const group = groupOfEntry(entry);
  return group ? group.items : [entry];
}
