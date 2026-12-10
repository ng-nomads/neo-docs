// @ts-check
/*
 * The composition graph of one entity: what it encompasses, package classes too (right side),
 * and what uses it (left side), each side in groups by the kind of relation (template, queries, injection, model types).
 * Inheritance is not here: the class diagram shows it. A member opens one more level ("open:
 * <side>:<id>" in the open keys); its children leave out the entity and the member (no cycle). A
 * group or a child list with more than GROUP_LIMIT members shows "+N more" until it is opened
 * ("more:<key>"). No DOM.
 */
import { nodeOf } from '../inventory/inventory-index.js';
import { relationsOf } from '../tree/relation-tree.js';

/** @typedef {import('../inventory/inventory-index.js').InventoryIndex} InventoryIndex */
/** @typedef {import('../inventory/inventory-index.js').GraphNode} GraphNode */
/** @typedef {'left' | 'right'} Side */
/**
 * @typedef {{ id: string, node: GraphNode, types: string[], style: 'uses' | 'depends', childCount: number,
 *   isOpen: boolean, children: Member[], hiddenChildren: number }} Member
 */
/** @typedef {{ key: string, label: string, members: Member[], hiddenCount: number }} MemberGroup */
/** @typedef {{ rootId: string, left: MemberGroup[], right: MemberGroup[] }} CompositionGraph */

/** A group shows this many members before "+N more". */
export const GROUP_LIMIT = 8;

/** The relation groups, in the order they show. `style`: the line of the diagram. */
export const CATEGORIES = [
  { key: 'template', label: 'Template', style: 'uses', types: ['uses-in-template', 'host-directive', 'imports'] },
  { key: 'queries', label: 'Queries', style: 'depends', types: ['content-query', 'view-query'] },
  { key: 'injection', label: 'Injection', style: 'depends', types: ['injects', 'provides'] },
  { key: 'types', label: 'Model types', style: 'depends', types: ['input-type', 'output-type', 'member-type', 'param-type', 'return-type', 'type-reference'] },
];

const SECTION_OF = { right: 'encompasses', left: 'used-by' };

/**
 * The group of a relation: the first category that has one of its types. Null when it has only
 * inheritance types.
 *
 * @param {string[]} types
 * @returns {typeof CATEGORIES[number] | null}
 */
export const categoryOf = (types) => CATEGORIES.find((category) => types.some((type) => category.types.includes(type))) || null;

/**
 * The relations of a side, without inheritance and without the ids to leave out.
 *
 * @param {InventoryIndex} index
 * @param {Side} side
 * @param {string} id
 * @param {string[]} leaveOut
 */
function sideRelations(index, side, id, leaveOut) {
  const external = side === 'right' ? relationsOf(index, 'external', id) : [];
  return [...relationsOf(index, /** @type {any} */ (SECTION_OF[side]), id), ...external]
    .filter((relation) => !leaveOut.includes(relation.id) && categoryOf(relation.types))
    .map((relation) => ({ ...relation, types: relation.types.filter((type) => type !== 'extends' && type !== 'implements') }));
}

/**
 * A member and, when it is open, its children.
 *
 * @param {InventoryIndex} index
 * @param {Side} side
 * @param {{ id: string, types: string[] }} relation
 * @param {string} rootId
 * @param {Set<string>} openKeys
 * @param {boolean} canOpen False for children (one more level only).
 * @returns {Member}
 */
function makeMember(index, side, relation, rootId, openKeys, canOpen) {
  const style = /** @type {'uses' | 'depends'} */ (categoryOf(relation.types).style);
  const member = { id: relation.id, node: nodeOf(index, relation.id), types: relation.types, style, childCount: 0, isOpen: false, children: [], hiddenChildren: 0 };
  if (!canOpen || member.node.isExternal) return member;
  const children = sideRelations(index, side, relation.id, [rootId, relation.id]);
  member.childCount = children.length;
  member.isOpen = children.length > 0 && openKeys.has(`open:${side}:${relation.id}`);
  if (!member.isOpen) return member;
  const shown = openKeys.has(`more:child:${side}:${relation.id}`) ? children : children.slice(0, GROUP_LIMIT);
  member.hiddenChildren = children.length - shown.length;
  member.children = shown.map((child) => makeMember(index, side, child, rootId, openKeys, false));
  return member;
}

/**
 * The groups of one side.
 *
 * @param {InventoryIndex} index
 * @param {Side} side
 * @param {string} rootId
 * @param {Set<string>} openKeys
 * @returns {MemberGroup[]}
 */
function sideGroups(index, side, rootId, openKeys) {
  const relations = sideRelations(index, side, rootId, [rootId]);
  return CATEGORIES.map((category) => {
    const key = `${side}:${category.key}`;
    const inGroup = relations.filter((relation) => categoryOf(relation.types) === category);
    const shown = openKeys.has(`more:${key}`) ? inGroup : inGroup.slice(0, GROUP_LIMIT);
    return { key, label: category.label, hiddenCount: inGroup.length - shown.length, members: shown.map((relation) => makeMember(index, side, relation, rootId, openKeys, true)) };
  }).filter((group) => group.members.length);
}

/**
 * The composition graph of an entity.
 *
 * @param {InventoryIndex} index
 * @param {string} rootId
 * @param {Set<string>} openKeys
 * @returns {CompositionGraph}
 */
export function compositionGraph(index, rootId, openKeys) {
  return { rootId, left: sideGroups(index, 'left', rootId, openKeys), right: sideGroups(index, 'right', rootId, openKeys) };
}

/**
 * Tells if the graph has a member on either side.
 *
 * @param {CompositionGraph} graph
 * @returns {boolean}
 */
export const hasComposition = (graph) => graph.left.length + graph.right.length > 0;
