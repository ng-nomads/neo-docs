// @ts-check
/*
 * The relation tree as one reusable view: the root (name, kind, Public or Internal, the import
 * line), the inheritance diagram (heritage/), and the other relations as a composition diagram
 * (composition/) or as a tree list ("Diagram | Tree" switch). The item view
 * and the component page both use it. Each tree keeps its open nodes in a state by element id;
 * tree-keys.js redraws it after a key or a click.
 */
import { esc } from '../../core/dom.js';
import { sectionCount, treeSections } from './relation-tree.js';
import { treeListHtml } from './tree-html.js';
import { heritageHtml } from '../heritage/heritage-svg.js';
import { compositionHtml } from '../composition/composition-svg.js';
import { forgetDiagrams, keepViewSwitch, viewOf } from '../diagram/diagram-state.js';
import { rootHtml } from './tree-root.js';

export { accessHtml } from './tree-root.js';

/** @typedef {import('./tree-html.js').TreeState} TreeState */
/** @typedef {import('../inventory/inventory-index.js').InventoryIndex} InventoryIndex */
/** @typedef {{ state: TreeState, label: string }} TreeRecord */

/** The trees on the page, by element id. A redraw of the page makes new ones. */
const TREES = /** @type {Map<string, TreeRecord>} */ (new Map());

/**
 * The sections of the tree list. "Inherits" is not in it: the diagram shows it.
 *
 * @param {InventoryIndex} index
 * @param {string} rootId
 * @returns {import('./relation-tree.js').TreeSection[]}
 */
const listSections = (index, rootId) => treeSections(index, rootId).filter((section) => section.key !== 'inherits');

/**
 * The open nodes at the start: every section with nodes.
 *
 * @param {import('./relation-tree.js').TreeSection[]} sections
 * @returns {Set<string>}
 */
const startExpanded = (sections) => new Set(sections.filter((section) => sectionCount(section) > 0).map((section) => `section:${section.key}`));

/** The inheritance block: a heading and the diagram. */
const heritageBlockHtml = (index, rootId, treeId) => `<section class="rtree-heritage" aria-labelledby="${esc(treeId)}-heritage-h">
  <h3 class="rtree-block-title" id="${esc(treeId)}-heritage-h">Inheritance</h3>${heritageHtml(index, rootId, `${treeId}-heritage`)}</section>`;

/** The "Diagram | Tree" switch of the other relations. */
function switchHtml(treeId, view) {
  const button = (value, icon, word) => `<button type="button" class="seg-btn" aria-pressed="${view === value}" data-diagram-act="view" data-diagram="${esc(treeId)}" data-show-as="${value}">
    <span class="ms" aria-hidden="true">${icon}</span>${word}</button>`;
  return `<div class="seg" role="group" aria-label="Show relations as">${button('diagram', 'account_tree', 'Diagram')}${button('tree', 'format_list_bulleted', 'Tree')}</div>`;
}

/** The other relations: the heading, the switch and the diagram or the tree list. */
function relationsBlockHtml(record, treeId) {
  const { state, label } = record;
  const view = viewOf(treeId);
  const body = view === 'diagram'
    ? compositionHtml(state.index, state.rootId, `${treeId}-composition`)
    : treeListHtml(state, listSections(state.index, state.rootId), label).replace('tabindex="-1"', 'tabindex="0"');
  return `<section class="rtree-relations" aria-labelledby="${esc(treeId)}-relations-h"><div class="rtree-block-head">
    <h3 class="rtree-block-title" id="${esc(treeId)}-relations-h">Uses and used by</h3>${switchHtml(treeId, view)}</div>
    <div class="rtree-body is-${view}">${body}</div></section>`;
}

/**
 * The relation tree of an entity.
 *
 * @param {InventoryIndex} index
 * @param {string} rootId
 * @param {{ id: string, hasRoot?: boolean, hasImport?: boolean }} options `id`: the element id of the tree.
 * @returns {string} HTML.
 */
export function relationTreeHtml(index, rootId, options) {
  const node = index.nodes.get(rootId);
  if (!node) return '<p class="rtree-empty">This entity is not in the inventory.</p>';
  const sections = listSections(index, rootId);
  /** @type {TreeState} */
  const state = { index, rootId, expanded: startExpanded(sections), showAll: new Set(), nodes: new Map() };
  const label = `Relations of ${node.name}`;
  const record = { state, label };
  TREES.set(options.id, record);
  forgetDiagrams([`${options.id}-heritage`, `${options.id}-composition`]);
  keepViewSwitch(options.id, () => {
    const block = document.getElementById(options.id)?.querySelector('.rtree-relations');
    if (!block) return;
    block.outerHTML = relationsBlockHtml(record, options.id);
    const pressed = /** @type {HTMLElement | null} */ (document.getElementById(options.id).querySelector('.seg-btn[aria-pressed=true]'));
    if (pressed) pressed.focus();
  });
  const root = options.hasRoot === false ? '' : rootHtml(node, options.hasImport !== false);
  return `<div class="rtree" id="${esc(options.id)}">${root}${heritageBlockHtml(index, rootId, options.id)}${relationsBlockHtml(record, options.id)}</div>`;
}

/**
 * Draws the tree list again (after a node opens or closes) and puts the focus on a node.
 *
 * @param {HTMLElement} treeElement The `.rtree` element.
 * @param {string} focusKey
 * @returns {void}
 */
export function redrawTree(treeElement, focusKey) {
  const record = TREES.get(treeElement.id);
  if (!record) return;
  const body = treeElement.querySelector('.rtree-body.is-tree');
  if (!body) return;
  body.innerHTML = treeListHtml(record.state, listSections(record.state.index, record.state.rootId), record.label);
  const items = /** @type {HTMLElement[]} */ ([...body.querySelectorAll('[role=treeitem]')]);
  const target = items.find((item) => item.dataset.key === focusKey || item.dataset.showAll === focusKey) || items[0];
  if (!target) return;
  target.tabIndex = 0;
  target.focus();
}

/**
 * The state of a tree element.
 *
 * @param {HTMLElement} treeElement
 * @returns {TreeState | null}
 */
export const treeStateOf = (treeElement) => (TREES.get(treeElement.id) || { state: null }).state;
