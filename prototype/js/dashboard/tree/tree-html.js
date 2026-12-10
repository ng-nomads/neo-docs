// @ts-check
/*
 * The HTML of the relation tree (ARIA tree pattern). The sections are the top tree items; each
 * node row shows the expand mark, the kind icon, the name (a link to its item view), the kind and
 * the access ("Component · Internal"), the relation in plain words and, when closed, the count of
 * its children. A group with more than SHOW_LIMIT nodes shows a "Show all" item.
 */
import { esc } from '../../core/dom.js';
import { accessWord, kindIcon, kindWord, relationLine } from '../inventory/relation-words.js';
import { otherLibraryHref, siteSlugs } from '../../core/site-scope.js';
import { slugOfSiteId } from '../../libraries/site/site-routes.js';
import { dashboardHash } from '../views/view-frame.js';
import { childNodes, sectionCount } from './relation-tree.js';

/** @typedef {import('./relation-tree.js').TreeNode} TreeNode */
/** @typedef {import('./relation-tree.js').TreeSection} TreeSection */
/** @typedef {import('../inventory/inventory-index.js').InventoryIndex} InventoryIndex */
/** @typedef {{ index: InventoryIndex, rootId: string, expanded: Set<string>, showAll: Set<string>, nodes: Map<string, TreeNode> }} TreeState */

/** A group shows this many nodes before "Show all". */
export const SHOW_LIMIT = 12;

const SECTION_EMPTY = {
  inherits: 'Extends and implements nothing in the library or a package.',
  encompasses: 'Uses no other entity of the library.',
  'used-by': 'No entity of the library uses it.',
  external: 'Names no package class or token.',
};

/**
 * The link of a node: its item view.
 *
 * @param {string} id
 * @returns {string}
 */
export function itemHref(id) {
  const slug = slugOfSiteId(id, siteSlugs());
  if (slug) return otherLibraryHref(slug, `#/dashboard/item/${encodeURIComponent(id.slice(slug.length + 1))}`);
  return `${dashboardHash()}/item/${encodeURIComponent(id)}`;
}

/** The quiet line under the name: "Component · Internal", "@angular/forms", "shown above". */
function metaText(treeNode) {
  const { node } = treeNode;
  if (node.kind === 'package') return `${treeNode.childCount} ${treeNode.childCount === 1 ? 'class or token' : 'classes and tokens'}`;
  const parts = [node.isExternal ? node.package : `${kindWord(node.kind)} · ${accessWord(node)}`];
  if (node.isExcluded) parts.push('not in the docs');
  if (treeNode.isCycle) parts.push('already on this path');
  return parts.join(' · ');
}

/** The expand mark, or a spacer for a node with no children. */
const markHtml = (isOpenable) => (isOpenable ? '<span class="ms rtree-mark" aria-hidden="true">chevron_right</span>' : '<span class="rtree-mark" aria-hidden="true"></span>');

function nameHtml(treeNode) {
  const { node } = treeNode;
  if (node.kind === 'package') return `<span class="rtree-name">${esc(node.name)}</span>`;
  return `<a class="rtree-name" href="${itemHref(node.id)}" tabindex="-1">${esc(node.name)}</a>`;
}

/**
 * One node and, when it is open, its children.
 *
 * @param {TreeState} state
 * @param {TreeNode} treeNode
 * @param {number} level
 * @returns {string}
 */
function nodeHtml(state, treeNode, level) {
  state.nodes.set(treeNode.key, treeNode);
  const isOpenable = treeNode.childCount > 0;
  const isOpen = isOpenable && state.expanded.has(treeNode.key);
  const icon = treeNode.node.kind === 'package' ? 'deployed_code' : kindIcon(treeNode.node.kind);
  const lock = !treeNode.node.isPublic ? '<span class="ms rtree-lock" aria-hidden="true">lock</span>' : '';
  const relation = treeNode.types.length ? `<span class="rtree-relation">${esc(relationLine(treeNode))}</span>` : '';
  const count = isOpenable && !isOpen ? `<span class="rtree-count" aria-label="${treeNode.childCount} inside">${treeNode.childCount}</span>` : '<span class="rtree-count"></span>';
  const children = isOpen ? groupHtml(state, childNodes(state.index, treeNode), level + 1, treeNode.key) : '';
  return `<li role="treeitem" class="rtree-item" data-key="${esc(treeNode.key)}" aria-level="${level}" tabindex="-1"${isOpenable ? ` aria-expanded="${isOpen}"` : ''}>
    <div class="rtree-row${treeNode.isCycle ? ' is-cycle' : ''}">${markHtml(isOpenable)}<span class="ms rtree-icon" aria-hidden="true">${icon}</span>
      <span class="rtree-main">${nameHtml(treeNode)}<span class="rtree-meta">${lock}${esc(metaText(treeNode))}</span></span>${relation}${count}</div>${children}</li>`;
}

/**
 * The child group of a node or a section, with "Show all" after SHOW_LIMIT nodes.
 *
 * @param {TreeState} state
 * @param {TreeNode[]} nodes
 * @param {number} level
 * @param {string} parentKey
 * @returns {string}
 */
function groupHtml(state, nodes, level, parentKey) {
  const isCut = nodes.length > SHOW_LIMIT && !state.showAll.has(parentKey);
  const shown = isCut ? nodes.slice(0, SHOW_LIMIT) : nodes;
  const more = isCut
    ? `<li role="treeitem" class="rtree-item rtree-more" data-show-all="${esc(parentKey)}" aria-level="${level}" tabindex="-1"><div class="rtree-row"><span class="rtree-mark" aria-hidden="true"></span><span class="ms rtree-icon" aria-hidden="true">expand_more</span><span class="rtree-main"><span class="rtree-name">Show all ${nodes.length}</span></span></div></li>`
    : '';
  return `<ul role="group" class="rtree-group">${shown.map((node) => nodeHtml(state, node, level)).join('')}${more}</ul>`;
}

/**
 * One section: a top tree item with its nodes, or a line that says it is empty.
 *
 * @param {TreeState} state
 * @param {TreeSection} section
 * @returns {string}
 */
function sectionHtml(state, section) {
  const key = `section:${section.key}`;
  const count = sectionCount(section);
  const isOpen = count > 0 && state.expanded.has(key);
  const body = !count ? `<p class="rtree-empty">${SECTION_EMPTY[section.key]}</p>` : isOpen ? groupHtml(state, section.nodes, 2, key) : '';
  return `<li role="treeitem" class="rtree-item rtree-section" data-key="${key}" aria-level="1" tabindex="-1"${count ? ` aria-expanded="${isOpen}"` : ''}>
    <div class="rtree-row">${markHtml(count > 0)}<span class="rtree-section-name">${section.label}</span><span class="rtree-section-count">${count}</span></div>${body}</li>`;
}

/**
 * The tree list of all sections.
 *
 * @param {TreeState} state
 * @param {TreeSection[]} sections
 * @param {string} label The accessible name of the tree.
 * @returns {string}
 */
export function treeListHtml(state, sections, label) {
  state.nodes.clear();
  return `<ul role="tree" class="rtree-list" aria-label="${esc(label)}">${sections.map((section) => sectionHtml(state, section)).join('')}</ul>`;
}
