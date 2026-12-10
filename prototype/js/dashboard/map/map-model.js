// @ts-check
/*
 * The model of the library map: one section per base (a class, interface or package class that
 * something extends or implements), with its direct children. A base that is itself the child of
 * a base is nested in the section of its biggest parent, so a chain reads top down (RetryOptions >
 * FileUploadSourceBase > its sources). Each child lists the other bases it also extends or
 * implements. Sections are sorted by size, then by name. A cycle in bad data cannot loop. No DOM.
 */
import { nodeOf } from '../inventory/inventory-index.js';
import { HERITAGE_TYPES } from '../heritage/heritage-graph.js';

/** @typedef {import('../inventory/inventory-index.js').InventoryIndex} InventoryIndex */
/** @typedef {import('../inventory/inventory-index.js').GraphNode} GraphNode */
/** @typedef {{ id: string, node: GraphNode, type: string }} BaseLink */
/** @typedef {{ id: string, node: GraphNode, type: string, also: BaseLink[] }} MapChild */
/** @typedef {{ id: string, node: GraphNode, parents: BaseLink[], children: MapChild[], nested: MapSection[] }} MapSection */
/** @typedef {{ kind: string, access: string }} MapFilter */

/**
 * The heritage edges, one per pair, without self links.
 *
 * @param {InventoryIndex} index
 * @returns {InventoryEdge[]}
 */
function heritageEdges(index) {
  const seen = new Set();
  return index.inventory.edges.filter((edge) => HERITAGE_TYPES.includes(edge.type) && edge.from !== edge.to && !seen.has(`${edge.from}>${edge.to}`) && seen.add(`${edge.from}>${edge.to}`));
}

const byName = (index) => (first, second) => nodeOf(index, first.id).name.localeCompare(nodeOf(index, second.id).name);

/**
 * Every base with its parents and children, before nesting.
 *
 * @param {InventoryIndex} index
 * @returns {Map<string, MapSection>}
 */
function flatSections(index) {
  const edges = heritageEdges(index);
  const link = (id, type) => ({ id, node: nodeOf(index, id), type });
  const parentsOf = (id) => edges.filter((edge) => edge.from === id).map((edge) => link(edge.to, edge.type)).sort(byName(index));
  const sections = new Map();
  [...new Set(edges.map((edge) => edge.to))].forEach((id) => {
    const children = edges.filter((edge) => edge.to === id)
      .map((edge) => ({ ...link(edge.from, edge.type), also: parentsOf(edge.from).filter((parent) => parent.id !== id) }))
      .sort((first, second) => HERITAGE_TYPES.indexOf(first.type) - HERITAGE_TYPES.indexOf(second.type) || byName(index)(first, second));
    sections.set(id, { id, node: nodeOf(index, id), parents: parentsOf(id), children, nested: [] });
  });
  return sections;
}

const bySize = (index) => (first, second) => second.children.length - first.children.length || byName(index)(first, second);

/**
 * The sections of the map: the top bases, each with its nested bases.
 *
 * @param {InventoryIndex} index
 * @returns {MapSection[]}
 */
export function mapSections(index) {
  const sections = flatSections(index);
  const placed = new Set();
  const tops = [];
  const home = (section) => section.parents.map((parent) => sections.get(parent.id)).filter(Boolean).sort(bySize(index))[0];
  [...sections.values()].sort(bySize(index)).forEach((section) => {
    const parent = home(section);
    if (parent && parent !== section) parent.nested.push(section); else tops.push(section);
  });
  const sortTree = (list, path) => list.filter((section) => !path.has(section.id) && !placed.has(section.id)).map((section) => {
    placed.add(section.id);
    return { ...section, nested: sortTree(section.nested.sort(bySize(index)), new Set([...path, section.id])) };
  });
  const tree = sortTree(tops.sort(bySize(index)), new Set());
  const lost = [...sections.values()].filter((section) => !placed.has(section.id));
  return [...tree, ...sortTree(lost, new Set())];
}

/**
 * Tells if a child matches the filter. A package class never is a child.
 *
 * @param {GraphNode} node
 * @param {MapFilter} filter `kind`: a kind or "all"; `access`: all, public or internal.
 * @returns {boolean}
 */
export function matchesFilter(node, filter) {
  if (node.isExternal) return filter.kind === 'all' && filter.access !== 'internal';
  const isKind = filter.kind === 'all' || node.kind === filter.kind;
  const isAccess = filter.access === 'all' || (filter.access === 'public') === node.isPublic;
  return isKind && isAccess;
}

/**
 * The sections with only the children that match, and without the sections (and nested
 * sections) that are left with nothing.
 *
 * @param {MapSection[]} sections
 * @param {MapFilter} filter
 * @returns {MapSection[]}
 */
export function filterSections(sections, filter) {
  return sections.map((section) => ({ ...section, children: section.children.filter((child) => matchesFilter(child.node, filter)), nested: filterSections(section.nested, filter) }))
    .filter((section) => section.children.length || section.nested.length);
}

/**
 * The sentence under a base: "Implemented by 24 components", "Extended by 2 classes and 1 directive".
 *
 * @param {MapChild[]} children
 * @param {(kind: string, count: number) => string} kindWords
 * @returns {string}
 */
export function relationSentence(children, kindWords) {
  const types = new Set(children.map((child) => child.type));
  const verb = types.size > 1 ? 'Extended or implemented by' : types.has('extends') ? 'Extended by' : 'Implemented by';
  const counts = new Map();
  children.forEach((child) => counts.set(child.node.kind, (counts.get(child.node.kind) || 0) + 1));
  const parts = [...counts.entries()].sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0])).map(([kind, count]) => kindWords(kind, count));
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0] || 'nothing';
  return `${verb} ${list}`;
}

/**
 * Every section of the tree in reading order, with its depth (for the index).
 *
 * @param {MapSection[]} sections
 * @param {number} [depth]
 * @returns {{ section: MapSection, depth: number }[]}
 */
export const flattenSections = (sections, depth = 0) => sections.flatMap((section) => [{ section, depth }, ...flattenSections(section.nested, depth + 1)]);
