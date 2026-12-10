// @ts-check
/*
 * The HTML of the header menu "Guides" (also the Guides part of the phone sheet). It uses the
 * panel classes of the "Components" menu (css/navigation/nav-panel.css). Left: the group tree
 * (guide-tree.js) as a vertical tab list with counts; a sub-group is indented under its group.
 * Right: one column of guide rows for the selected node. A row is the title on one line and a
 * quiet second line (folder, summary or file). Long groups show the first rows and "Show all".
 * CSS: css/guides/guide-menu.css.
 */
import { esc } from '../../core/dom.js';
import { groupHref, guideHref } from '../guide-model.js';
import { firstSlugs, guideTree, guidesOf, nodeOf, rowNote } from '../guide-tree.js';
import { guideWord } from '../views/guide-index-view.js';

/** @typedef {import('../guide-load.js').Guide} Guide */
/** @typedef {import('../guide-load.js').GuideIndex} GuideIndex */
/** @typedef {import('../guide-tree.js').GuideNode} GuideNode */

/** The most rows the menu shows for a node; the guides index has all of them. */
export const MENU_ROWS = 10;

/** One tab of the tree. A sub-group tab names its group for screen readers ("Docs, ADR"). */
function tabHtml(node, position, selectedKey, ids) {
  const isSelected = node.key === selectedKey;
  const parent = node.depth ? `<span class="visually-hidden">${esc(node.path[0])}, </span>` : '';
  return `<button type="button" role="tab" class="nav-tab${node.depth ? ' is-sub' : ''}" id="${ids.tab}-${position}" data-option
    data-guide-group="${esc(node.key)}" aria-selected="${isSelected}" aria-controls="${ids.items}" tabindex="${isSelected ? 0 : -1}">
    <span class="nav-tab-label">${parent}${esc(node.label)}</span><span class="nav-count" aria-label="${guideWord(node.slugs.length)}">${node.slugs.length}</span></button>`;
}

/** One guide row: the title is the name of the link, the second line its description. */
function rowHtml(node, guide, position, openSlug, ids) {
  const id = `${ids.items}-row-${position}`;
  const current = guide.slug === openSlug ? ' aria-current="page"' : '';
  return `<li><a class="nav-link guide-menu-row" href="${guideHref(guide.slug)}" data-option data-guide="${esc(guide.slug)}"${current}
    aria-labelledby="${id}-title" aria-describedby="${id}-note">
    <span class="guide-menu-title" id="${id}-title">${esc(guide.title)}</span>
    <span class="guide-menu-note" id="${id}-note">${esc(rowNote(node, guide))}</span></a></li>`;
}

/**
 * The right side: the head of the selected node, its first guides and a link to all of them.
 *
 * @param {GuideIndex} index
 * @param {string} key The selected node ("Docs" or "Docs/ADR").
 * @param {string} openSlug The guide on screen, or ''.
 * @param {{ tab: string, items: string }} [ids]
 * @returns {string}
 */
export function guideItemsHtml(index, key, openSlug, ids = { tab: 'guide-tab', items: 'guideItems' }) {
  const node = nodeOf(index, key);
  if (!node) return '';
  const total = node.slugs.length;
  const rows = guidesOf(index, firstSlugs(node, MENU_ROWS, openSlug)).map((guide, at) => rowHtml(node, guide, at, openSlug, ids));
  const label = total > MENU_ROWS ? `Show all ${total} in ${esc(node.label)}` : 'Open the list';
  return `<div class="nav-items-head">
      <button type="button" class="nav-back" data-act="guide-back"><span class="ms" aria-hidden="true">arrow_back</span>All groups</button>
      <h2 class="nav-items-title">${esc(node.path.join(' › '))}</h2><span class="nav-items-count">${guideWord(total)}</span></div>
    <ul class="guide-menu-rows">${rows.join('')}</ul>
    <div class="guide-menu-foot"><a class="text-btn guide-menu-all" href="${groupHref(node.path)}" data-option>${label}<span class="ms" aria-hidden="true">arrow_forward</span></a></div>`;
}

/**
 * The whole panel for a selected node.
 *
 * @param {GuideIndex} index
 * @param {string} key
 * @param {string} openSlug
 * @param {{ tab: string, items: string }} [ids] The id start of the tabs and the id of the items
 *   (the phone sheet shows the guides too, with its own ids).
 * @returns {string}
 */
export function guidePanelHtml(index, key, openSlug, ids = { tab: 'guide-tab', items: 'guideItems' }) {
  const nodes = guideTree(index);
  const position = Math.max(0, nodes.findIndex((node) => node.key === key));
  return `<div class="nav-panel-inner guide-panel">
    <div class="nav-groups" role="tablist" aria-orientation="vertical" aria-label="Guide groups">${nodes.map((node, at) => tabHtml(node, at, key, ids)).join('')}</div>
    <div class="nav-items" id="${ids.items}" role="tabpanel" aria-labelledby="${ids.tab}-${position}">${guideItemsHtml(index, key, openSlug, ids)}</div>
  </div>`;
}

/**
 * The panel while the guides load, or when they did not load.
 *
 * @param {string} text
 * @returns {string}
 */
export const guidePanelStatusHtml = (text) => `<div class="nav-panel-inner guide-panel-status"><p role="status">${esc(text)}</p></div>`;
