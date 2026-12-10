// @ts-check
/*
 * Keys and clicks of the relation tree (WAI-ARIA tree pattern). One focusable treeItem at a time
 * (roving tabindex). Up and Down move over the visible items; Right opens a node or moves into it;
 * Left closes it or moves to its parent; Home and End go to the first and the last treeItem; Enter
 * opens the treeItem view of a node, opens or closes a section, and shows all nodes of a long group.
 * A click on a row opens or closes it; a click on the name follows its link.
 */
import { copyText } from '../../core/copy-text.js';
import { closest } from '../../core/dom.js';
import { SHOW_LIMIT } from './tree-html.js';
import { redrawTree, treeStateOf } from './relation-tree-view.js';

/** @param {HTMLElement} tree */
const visibleItems = (tree) => /** @type {HTMLElement[]} */ ([...tree.querySelectorAll('[role=treeitem]')]);

/** @param {HTMLElement} treeItem */
const isOpenable = (treeItem) => treeItem.hasAttribute('aria-expanded');
/** @param {HTMLElement} treeItem */
const isOpen = (treeItem) => treeItem.getAttribute('aria-expanded') === 'true';
/** @param {HTMLElement} treeItem */
const parentItem = (treeItem) => /** @type {HTMLElement | null} */ (treeItem.parentElement && treeItem.parentElement.closest('[role=treeitem]'));

/**
 * Moves the focus to an treeItem and makes it the one focusable treeItem.
 *
 * @param {HTMLElement} tree
 * @param {HTMLElement | null | undefined} treeItem
 */
function focusItem(tree, treeItem) {
  if (!treeItem) return;
  visibleItems(tree).forEach((other) => { other.tabIndex = -1; });
  treeItem.tabIndex = 0;
  treeItem.focus();
}

/**
 * Opens or closes a node, and draws the tree again with the focus on it.
 *
 * @param {HTMLElement} treeElement
 * @param {HTMLElement} treeItem
 * @param {boolean} shouldOpen
 */
function setOpen(treeElement, treeItem, shouldOpen) {
  const state = treeStateOf(treeElement);
  const key = treeItem.dataset.key;
  if (!state || !key) return;
  if (shouldOpen) state.expanded.add(key); else state.expanded.delete(key);
  redrawTree(treeElement, key);
}

/**
 * Shows every node of a long group, and puts the focus on the first node that was hidden.
 *
 * @param {HTMLElement} treeElement
 * @param {HTMLElement} treeItem The "Show all" treeItem.
 */
function showAll(treeElement, treeItem) {
  const state = treeStateOf(treeElement);
  const parentKey = treeItem.dataset.showAll;
  if (!state || !parentKey) return;
  state.showAll.add(parentKey);
  redrawTree(treeElement, parentKey);
  const group = [...treeElement.querySelectorAll('[role=treeitem]')].find((other) => /** @type {HTMLElement} */ (other).dataset.key === parentKey);
  focusItem(treeElement, group && group.querySelector(`:scope > ul > li:nth-child(${SHOW_LIMIT + 1})`));
}

/**
 * Enter on an treeItem: show all, open the treeItem view of a node, or open or close a section.
 *
 * @param {HTMLElement} treeElement
 * @param {HTMLElement} treeItem
 */
function activate(treeElement, treeItem) {
  if (treeItem.dataset.showAll) { showAll(treeElement, treeItem); return; }
  const link = /** @type {HTMLAnchorElement | null} */ (treeItem.querySelector(':scope > .rtree-row a.rtree-name'));
  if (link) { location.hash = link.getAttribute('href'); return; }
  if (isOpenable(treeItem)) setOpen(treeElement, treeItem, !isOpen(treeItem));
}

/** The treeItem that a key moves to, or null. Right and Left can open or close instead. */
function onTreeKey(event, treeElement, treeItem) {
  const tree = /** @type {HTMLElement} */ (treeItem.closest('[role=tree]'));
  const items = visibleItems(tree);
  const position = items.indexOf(treeItem);
  const moves = {
    ArrowDown: () => focusItem(tree, items[position + 1]),
    ArrowUp: () => focusItem(tree, items[position - 1]),
    Home: () => focusItem(tree, items[0]),
    End: () => focusItem(tree, items[items.length - 1]),
    ArrowRight: () => {
      if (isOpenable(treeItem) && !isOpen(treeItem)) setOpen(treeElement, treeItem, true);
      else if (isOpen(treeItem)) focusItem(tree, treeItem.querySelector('[role=treeitem]'));
    },
    ArrowLeft: () => (isOpen(treeItem) ? setOpen(treeElement, treeItem, false) : focusItem(tree, parentItem(treeItem))),
    Enter: () => activate(treeElement, treeItem),
    ' ': () => (treeItem.dataset.showAll ? showAll(treeElement, treeItem) : isOpenable(treeItem) && setOpen(treeElement, treeItem, !isOpen(treeItem))),
  };
  const move = moves[event.key];
  if (!move) return;
  event.preventDefault();
  event.stopPropagation();
  move();
}

/** A click on a row opens or closes it; a click on a name follows the link. */
function onTreeClick(event) {
  const copy = closest(event.target, '[data-copy-import]');
  if (copy) { copyText(copy.dataset.copyImport, copy, 'Import copied'); return; }
  const treeItem = closest(event.target, '.rtree [role=treeitem]');
  if (!treeItem || closest(event.target, 'a')) return;
  const row = closest(event.target, '.rtree-row');
  if (!row || row.parentElement !== treeItem) return;
  const treeElement = treeItem.closest('.rtree');
  if (treeItem.dataset.showAll) { showAll(treeElement, treeItem); return; }
  if (isOpenable(treeItem)) setOpen(treeElement, treeItem, !isOpen(treeItem)); else focusItem(treeItem.closest('[role=tree]'), treeItem);
}

/**
 * Makes every relation tree on the page work. Call it one time: it listens on the page element.
 *
 * @param {HTMLElement} pageElement
 * @returns {void}
 */
export function bindRelationTrees(pageElement) {
  pageElement.addEventListener('click', onTreeClick);
  pageElement.addEventListener('keydown', (event) => {
    const treeItem = closest(event.target, '.rtree [role=treeitem]');
    if (treeItem && event.target === treeItem) onTreeKey(event, treeItem.closest('.rtree'), treeItem);
  });
}
