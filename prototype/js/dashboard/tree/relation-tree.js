// @ts-check
/*
 * The relation tree of one entity, from its own point of view. Four sections:
 * - Inherits: extends and implements, up the chain;
 * - Encompasses: what it uses from the library (template, host directives, queries, injection,
 *   model types), each node with its own children;
 * - Used by: the entities with an edge to it (reverse edges), up the chain;
 * - External: the package classes and tokens it names, grouped by package.
 * Children are made only when a node opens. A node that is already on its own path is a cycle: it
 * shows, but has no children. No DOM.
 */
import { edgeRank } from '../inventory/relation-words.js';
import { nodeOf } from '../inventory/inventory-index.js';

/** @typedef {import('../inventory/inventory-index.js').InventoryIndex} InventoryIndex */
/** @typedef {import('../inventory/inventory-index.js').GraphNode} GraphNode */
/** @typedef {'inherits' | 'encompasses' | 'used-by' | 'external'} SectionKey */
/**
 * @typedef {{ key: string, node: GraphNode, section: SectionKey, types: string[], vias: Record<string, string[]>,
 *   path: string[], isCycle: boolean, childCount: number, children?: TreeNode[] }} TreeNode
 */
/** @typedef {{ key: SectionKey, label: string, nodes: TreeNode[] }} TreeSection */

const INHERIT_TYPES = new Set(['extends', 'implements']);
const isExternalId = (id) => id.startsWith('external:');

/** The edges of one section for one node, and the end of the edge that is the child. */
const SECTION_RULES = {
  inherits: { edges: (index, id) => outgoing(index, id).filter((edge) => INHERIT_TYPES.has(edge.type)), childId: (edge) => edge.to },
  encompasses: { edges: (index, id) => outgoing(index, id).filter((edge) => !INHERIT_TYPES.has(edge.type) && !isExternalId(edge.to)), childId: (edge) => edge.to },
  'used-by': { edges: (index, id) => index.incoming.get(id) || [], childId: (edge) => edge.from },
  external: { edges: (index, id) => outgoing(index, id).filter((edge) => isExternalId(edge.to)), childId: (edge) => edge.to },
};

const SECTION_LABELS = { inherits: 'Inherits', encompasses: 'Encompasses', 'used-by': 'Used by', external: 'External' };

/** @param {InventoryIndex} index @param {string} id */
function outgoing(index, id) {
  return index.outgoing.get(id) || [];
}

/**
 * The relations of a node in a section: one per child id, with its edge types (tree order) and the
 * members that give each type.
 *
 * @param {InventoryIndex} index
 * @param {SectionKey} section
 * @param {string} id
 * @returns {{ id: string, types: string[], vias: Record<string, string[]> }[]}
 */
export function relationsOf(index, section, id) {
  const rule = SECTION_RULES[section];
  const byChild = new Map();
  rule.edges(index, id).forEach((edge) => {
    const childId = rule.childId(edge);
    const relation = byChild.get(childId) || { id: childId, types: [], vias: {} };
    if (!relation.types.includes(edge.type)) relation.types.push(edge.type);
    if (edge.via) (relation.vias[edge.type] = relation.vias[edge.type] || []).push(edge.via);
    byChild.set(childId, relation);
  });
  const relations = [...byChild.values()];
  relations.forEach((relation) => relation.types.sort((first, second) => edgeRank(first) - edgeRank(second)));
  const nameOf = (relation) => nodeOf(index, relation.id).name;
  return relations.sort((first, second) => edgeRank(first.types[0]) - edgeRank(second.types[0]) || nameOf(first).localeCompare(nameOf(second)));
}

/**
 * Makes the tree nodes of a node's relations. A child that is on the path is a cycle.
 *
 * @param {InventoryIndex} index
 * @param {SectionKey} section
 * @param {string} id
 * @param {string[]} path The ids from the root to the node, both included.
 * @returns {TreeNode[]}
 */
function nodesOf(index, section, id, path) {
  return relationsOf(index, section, id).map((relation) => {
    const isCycle = path.includes(relation.id);
    const childPath = [...path, relation.id];
    const childCount = isCycle || section === 'external' ? 0 : relationsOf(index, section, relation.id).length;
    return {
      key: `${section}/${childPath.join('>')}`, node: nodeOf(index, relation.id), section,
      types: relation.types, vias: relation.vias, path: childPath, isCycle, childCount,
    };
  });
}

/**
 * The External section: one node per package, with its classes and tokens as children.
 *
 * @param {InventoryIndex} index
 * @param {string} rootId
 * @returns {TreeNode[]}
 */
function packageNodes(index, rootId) {
  const byPackage = new Map();
  nodesOf(index, 'external', rootId, [rootId]).forEach((child) => {
    const name = child.node.package || 'unknown';
    byPackage.set(name, [...(byPackage.get(name) || []), child]);
  });
  return [...byPackage.entries()].sort(([first], [second]) => first.localeCompare(second)).map(([name, children]) => ({
    key: `external/${rootId}>package:${name}`, section: /** @type {SectionKey} */ ('external'),
    node: { id: `package:${name}`, name, kind: 'package', isPublic: true, isExternal: true, package: name },
    types: [], vias: {}, path: [rootId], isCycle: false, childCount: children.length, children,
  }));
}

/**
 * The four sections of the tree of an entity.
 *
 * @param {InventoryIndex} index
 * @param {string} rootId
 * @returns {TreeSection[]}
 */
export function treeSections(index, rootId) {
  /** @type {SectionKey[]} */
  const keys = ['inherits', 'encompasses', 'used-by'];
  const sections = keys.map((key) => ({ key, label: SECTION_LABELS[key], nodes: nodesOf(index, key, rootId, [rootId]) }));
  return [...sections, { key: /** @type {SectionKey} */ ('external'), label: SECTION_LABELS.external, nodes: packageNodes(index, rootId) }];
}

/**
 * The children of a tree node, made when the node opens. A cycle has none.
 *
 * @param {InventoryIndex} index
 * @param {TreeNode} treeNode
 * @returns {TreeNode[]}
 */
export function childNodes(index, treeNode) {
  if (treeNode.children) return treeNode.children;
  if (treeNode.isCycle || !treeNode.childCount) return [];
  return nodesOf(index, treeNode.section, treeNode.node.id, treeNode.path);
}

/**
 * The number of nodes of a section, for its heading: the package classes for External.
 *
 * @param {TreeSection} section
 * @returns {number}
 */
export const sectionCount = (section) => section.nodes.reduce((sum, node) => sum + (node.children ? node.children.length : 1), 0);
