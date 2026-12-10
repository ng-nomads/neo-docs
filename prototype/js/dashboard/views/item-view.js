// @ts-check
/*
 * The item view (#/dashboard/item/<id>): one entity or package class from its own point of view.
 * The head gives the name, the kind, the access (Public with the import line, or Internal), the
 * source and the summary. The main column has the relation tree; the side column the shape of
 * the entity (item-facts.js). A component or directive with a docs page links to it.
 */
import { libraryHref } from '../../core/site-scope.js';
import { esc } from '../../core/dom.js';
import { kindNames } from '../../core/entry-kinds.js';
import { nodeOf, usedByCount } from '../inventory/inventory-index.js';
import { kindIcon, kindWord } from '../inventory/relation-words.js';
import { accessHtml, relationTreeHtml } from '../tree/relation-tree-view.js';
import { inlineMarkdown } from '../../page/page-head.js';
import { entityFacts, factsHtml } from './item-facts.js';
import { crumbsHtml, dashboardHash, formatCount, headHtml, listHref, notFoundHtml } from './view-frame.js';

/** @typedef {import('../inventory/inventory-index.js').InventoryIndex} InventoryIndex */
/** @typedef {import('../inventory/inventory-index.js').GraphNode} GraphNode */

/** The meta line: kind, source and the used-by count. */
function metaHtml(index, node) {
  const used = usedByCount(index, node.id);
  const parts = [`<span class="dash-kind"><span class="ms" aria-hidden="true">${kindIcon(node.kind)}</span>${kindWord(node.kind)}</span>`];
  if (node.entity) parts.push(`<span class="dot dash-source">${esc(node.entity.path)}:${node.entity.line}</span>`);
  parts.push(`<span class="dot">Used by ${formatCount(used)} ${used === 1 ? 'entity' : 'entities'}</span>`);
  return parts.join('');
}

/** The lead: the JSDoc summary, or a hint when there is none. */
function leadOf(node) {
  if (node.isExternal) return `A class or token of <code>${esc(node.package)}</code>. The tree shows where the library uses it.`;
  if (node.entity && node.entity.summary) return inlineMarkdown(node.entity.summary);
  return `No description yet. Add a JSDoc comment above <code>${esc(node.name)}</code>.`;
}

/** The link to the docs page of a component or directive, the one action of the view. */
function pageLinkHtml(node) {
  const entryId = node.entity && node.entity.entryId;
  if (!entryId) return '';
  return `<a class="btn" href="${libraryHref(`#/${esc(entryId)}/overview`)}"><span class="ms" aria-hidden="true">description</span>Open docs page</a>`;
}

/** The facts under the relations: the access with the import line, and the shape. */
function sideHtml(node) {
  const facts = node.entity ? factsHtml(entityFacts(node.entity)) : '';
  const shape = facts ? `<section class="card item-card" aria-labelledby="item-shape-h"><h2 id="item-shape-h">Shape</h2>${facts}</section>` : '';
  return `<aside class="item-side"><section class="card item-card" aria-label="Access">${accessHtml(node, true)}</section>${shape}</aside>`;
}

/**
 * The item view page.
 *
 * @param {InventoryIndex} index
 * @param {string} id
 * @returns {string} HTML.
 */
export function itemHtml(index, id) {
  const node = index.nodes.get(id);
  const home = { label: 'Dashboard', href: dashboardHash() };
  if (!node) return notFoundHtml([home, { label: 'Not found' }], `“${id}”`);
  const shown = nodeOf(index, id);
  const kindCrumb = shown.isExternal ? { label: 'Package classes' } : { label: kindNames(shown.kind).many, href: listHref(shown.kind) };
  const crumbs = shown.isExternal ? [home, { label: shown.name }] : [home, kindCrumb, { label: shown.name }];
  const deprecated = shown.entity && shown.entity.deprecated ? '<p class="status-note"><span class="ms" aria-hidden="true">warning</span>Deprecated. Do not use it in new code.</p>' : '';
  return `${crumbsHtml(crumbs)}${headHtml({ title: shown.name, lead: leadOf(shown), action: pageLinkHtml(shown), meta: metaHtml(index, shown) })}${deprecated}
    <div class="item-layout"><section class="item-main card" aria-labelledby="item-tree-h">
      <div class="panel-head"><h2 id="item-tree-h">Relations</h2><span class="panel-unit">From the point of view of ${esc(shown.name)}</span></div>
      ${relationTreeHtml(index, id, { id: 'itemTree', hasRoot: false })}</section>${sideHtml(shown)}</div>`;
}
