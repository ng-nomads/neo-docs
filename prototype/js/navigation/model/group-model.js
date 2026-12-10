// @ts-check
/* The group tree of the navigation: entries by group path, with counts and order. No DOM, no library state. */

/**
 * @typedef {{ key: string, label: string, depth: number, items: Entry[], children: GroupNode[], count: number }} GroupNode
 */

/** The key of a group: its path. The "/" cannot be in a label, because a path splits at "/". */
const keyOf = (labels) => labels.join('/');

function addToNode(nodes, labels, entry) {
  const label = labels[0];
  let node = nodes.find((candidate) => candidate.label === label);
  if (!node) {
    node = { key: '', label, depth: 0, items: [], children: [], count: 0 };
    nodes.push(node);
  }
  if (labels.length === 1) node.items.push(entry);
  else addToNode(node.children, labels.slice(1), entry);
}

/**
 * Sets key, depth and count. Below the top, a group with one entry and no group inside becomes a plain item of its parent.
 *
 * @param {GroupNode[]} nodes
 * @param {GroupNode | null} parent
 * @param {string[]} parentLabels
 * @param {(entry: Entry) => string} nameOf
 */
function finishNodes(nodes, parent, parentLabels, nameOf) {
  const kept = nodes.filter((node) => {
    const isSingle = parent && !node.children.length && node.items.length === 1;
    if (isSingle) parent.items.push(node.items[0]);
    return !isSingle;
  });
  kept.forEach((node) => {
    const labels = [...parentLabels, node.label];
    node.key = keyOf(labels);
    node.depth = parentLabels.length;
    node.children = finishNodes(node.children, node, labels, nameOf);
  });
  return kept;
}

/** Counts the entries of a group and sorts its entries by name. */
function countNode(node, nameOf) {
  node.items.sort((first, second) => nameOf(first).localeCompare(nameOf(second)));
  node.children.forEach((child) => countNode(child, nameOf));
  node.count = node.items.length + node.children.reduce((sum, child) => sum + child.count, 0);
}

/**
 * Builds the group tree.
 *
 * @param {Entry[]} entries
 * @param {{ pathOf: (entry: Entry) => string[], nameOf: (entry: Entry) => string, order: string[] }} options
 *   pathOf: the group path of an entry. order: the top-level groups that come first, then the others A to Z.
 * @returns {GroupNode[]}
 */
export function buildGroupTree(entries, { pathOf, nameOf, order }) {
  const top = [];
  entries.forEach((entry) => addToNode(top, pathOf(entry), entry));
  const nodes = finishNodes(top, null, [], nameOf);
  const rankOf = (label) => (order.includes(label) ? order.indexOf(label) : order.length);
  nodes.sort((first, second) => rankOf(first.label) - rankOf(second.label) || first.label.localeCompare(second.label));
  const sortChildren = (node) => { node.children.sort((first, second) => first.label.localeCompare(second.label)); node.children.forEach(sortChildren); };
  nodes.forEach((node) => { sortChildren(node); countNode(node, nameOf); });
  return nodes;
}

/**
 * The entries in the order of the tree: the groups inside first, then the plain items of each group.
 *
 * @param {GroupNode[]} nodes
 * @returns {Entry[]}
 */
export function flattenGroups(nodes) {
  return nodes.flatMap((node) => [...flattenGroups(node.children), ...node.items]);
}

/**
 * The keys of the groups that hold a path, from the top group down: ['A', 'A/B'].
 *
 * @param {string[]} labels
 * @returns {string[]}
 */
export const ancestorKeys = (labels) => labels.map((_, index) => keyOf(labels.slice(0, index + 1)));
