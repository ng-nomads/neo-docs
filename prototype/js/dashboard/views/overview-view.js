// @ts-check
/*
 * The dashboard overview (#/dashboard): the count tiles per kind group with the public and
 * internal split, the health figures, the most used entities and the packages. Numbers first; the
 * only chart is a thin bar per tile for the public share. Before the inventory loads, the tiles
 * show the totals of library.json and grey splits.
 */
import { guidesHash } from '../../guides/guide-model.js';
import { esc } from '../../core/dom.js';
import { LIB } from '../../core/library-state.js';
import { kindNames } from '../../core/entry-kinds.js';
import { mostUsed } from '../inventory/inventory-index.js';
import { dashboardGroups, HEALTH_LISTS } from '../inventory/inventory-lists.js';
import { kindIcon, kindWord } from '../inventory/relation-words.js';
import { itemHref } from '../tree/tree-html.js';
import { hiddenNoteHtml } from './hidden-note.js';
import { crumbsHtml, formatCount, headHtml, listHref } from './view-frame.js';
import { guideCount } from '../../guides/guide-load.js';

/** @typedef {import('../inventory/inventory-index.js').InventoryIndex} InventoryIndex */

const TOP_COUNT = 8;

/**
 * The stats before the inventory loads: the totals per kind of library.json, no split.
 *
 * @returns {Inventory['stats']}
 */
function libraryStats() {
  const kinds = (LIB.stats && LIB.stats.kinds) || {};
  const byKind = Object.fromEntries(Object.entries(kinds).map(([kind, total]) => [kind, { total, public: null, internal: null, deprecated: 0, undocumented: 0 }]));
  return /** @type {any} */ ({ byKind, totals: null, unreferenced: [], packages: {} });
}

/** The split under a count: a thin bar and "124 public · 19 internal", or grey while loading. */
function splitHtml(count) {
  if (count.public === null) return '<span class="share-bar is-loading" aria-hidden="true"></span><span class="tile-split">Loading the split</span>';
  const bar = `<span class="share-bar" aria-hidden="true"><span class="share-public" data-share="${count.public}"></span><span class="share-internal" data-share="${count.internal}"></span></span>`;
  return `${bar}<span class="tile-split">${formatCount(count.public)} public · ${formatCount(count.internal)} internal</span>`;
}

function tileHtml({ kind, count }) {
  return `<li><a class="dash-tile" href="${listHref(kind)}" data-kind="${esc(kind)}">
    <span class="tile-label"><span class="ms" aria-hidden="true">${kindIcon(kind)}</span>${esc(kindNames(kind).many)}</span>
    <span class="tile-value">${formatCount(count.total)}</span>${splitHtml(count)}</a></li>`;
}

function groupsHtml(stats) {
  return dashboardGroups(stats).map((group) => `<section class="dash-group" aria-labelledby="dg-${esc(group.name.replace(/\W+/g, '-'))}">
    <h2 id="dg-${esc(group.name.replace(/\W+/g, '-'))}">${esc(group.name)}</h2>
    <ul class="dash-tiles">${group.kinds.map(tileHtml).join('')}</ul></section>`).join('');
}

/** The health figures: undocumented (with the share), deprecated, unreferenced internals. */
function healthHtml(stats) {
  if (!stats.totals) return '';
  const values = { undocumented: stats.totals.undocumented, deprecated: stats.totals.deprecated, unreferenced: stats.unreferenced.length };
  const share = (key) => (key === 'undocumented' && stats.totals.total ? `<span class="figure-share">${Math.round((100 * values[key]) / stats.totals.total)} % of all</span>` : '');
  const figures = HEALTH_LISTS.map((list) => `<li><a class="dash-figure" href="${listHref(list.key)}" data-health="${list.key}">
    <span class="figure-label">${esc(list.label)}</span><span class="figure-value">${formatCount(values[list.key])}</span>${share(list.key)}<span class="figure-hint">${esc(list.hint)}</span></a></li>`);
  return `<ul class="dash-health" aria-label="Health">${figures.join('')}</ul>`;
}

/** The summary card: the total declarations as the one hero figure, then the health figures. */
function summaryHtml(stats) {
  const total = stats.totals ? stats.totals.total : Object.values(stats.byKind).reduce((sum, count) => sum + count.total, 0);
  const split = stats.totals ? `${formatCount(stats.totals.public)} public · ${formatCount(stats.totals.internal)} internal` : 'Loading the split';
  const graph = stats.totals ? `${formatCount(stats.totals.edges)} relations · ${formatCount(stats.totals.externals)} package classes` : '';
  return `<section class="dash-summary card" aria-label="Summary">
    <div class="dash-total"><span class="figure-label">Declarations</span><span class="hero-value">${formatCount(total)}</span>
      <span class="figure-share">${split}</span><span class="figure-hint">${graph}</span>${hiddenNoteHtml(stats)}</div>${healthHtml(stats)}</section>`;
}

/** The guides of the library (README, CONTRIBUTING, docs/): one count tile that opens #/guides. */
function guidesHtml() {
  const count = guideCount();
  if (!count) return '';
  return `<section class="dash-group" aria-labelledby="dg-guides"><h2 id="dg-guides">Documentation</h2>
    <ul class="dash-tiles"><li><a class="dash-tile" href="${guidesHash()}" data-kind="guides">
      <span class="tile-label"><span class="ms" aria-hidden="true">menu_book</span>Guides</span>
      <span class="tile-value">${formatCount(count)}</span><span class="tile-split">Markdown pages of the library</span></a></li></ul></section>`;
}

/** The most used entities: name, kind and the number of entities that use it. */
function mostUsedHtml(index) {
  const rows = mostUsed(index, TOP_COUNT).map(({ entity, usedBy }) => `<li class="top-row">
    <span class="ms top-icon" aria-hidden="true">${kindIcon(entity.kind)}</span>
    <span class="top-main"><a href="${itemHref(entity.id)}">${esc(entity.name)}</a><span class="top-meta">${kindWord(entity.kind)}${entity.isPublic ? '' : ' · Internal'}</span></span>
    <span class="top-value">${formatCount(usedBy)}</span></li>`);
  return `<section class="dash-panel card" aria-labelledby="dash-top-h"><div class="panel-head"><h2 id="dash-top-h">Most used</h2><span class="panel-unit">Used by</span></div>
    <ol class="top-list">${rows.join('')}</ol></section>`;
}

/** The packages the library uses most, by the number of their classes and tokens it names. */
function packagesHtml(stats) {
  const byRoot = new Map();
  Object.entries(stats.packages).forEach(([module, count]) => {
    const root = module.startsWith('@') ? module.split('/').slice(0, 2).join('/') : module.split('/')[0];
    byRoot.set(root, (byRoot.get(root) || 0) + count);
  });
  const rows = [...byRoot.entries()].sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0])).slice(0, TOP_COUNT)
    .map(([name, count]) => `<li class="top-row"><span class="ms top-icon" aria-hidden="true">deployed_code</span><span class="top-main"><code>${esc(name)}</code></span><span class="top-value">${formatCount(count)}</span></li>`);
  return `<section class="dash-panel card" aria-labelledby="dash-pkg-h"><div class="panel-head"><h2 id="dash-pkg-h">Packages</h2><span class="panel-unit">Classes and tokens used</span></div>
    <ol class="top-list">${rows.join('')}</ol></section>`;
}

/** The link to the library map, with the number of families. */
function mapLinkHtml(index) {
  const bases = new Set(index.inventory.edges.filter((edge) => edge.type === 'extends' || edge.type === 'implements').map((edge) => edge.to));
  return `<a class="dash-map-link card" href="${listHref('map')}"><span class="ms" aria-hidden="true">account_tree</span>
    <span class="map-link-main"><span class="map-link-title">Library map</span><span class="map-link-hint">${formatCount(bases.size)} base classes and interfaces, with every entity that extends or implements them</span></span>
    <span class="ms map-link-go" aria-hidden="true">chevron_right</span></a>`;
}

/**
 * The overview page.
 *
 * @param {InventoryIndex | null} index Null while the inventory loads.
 * @returns {string} HTML.
 */
export function overviewHtml(index) {
  const stats = index ? index.inventory.stats : libraryStats();
  const lead = `Every declaration of ${esc(LIB.name)} ${esc(LIB.version)}, read from the source. Select a number to see the list.`;
  const panels = index ? `${mapLinkHtml(index)}<div class="dash-panels">${mostUsedHtml(index)}${packagesHtml(stats)}</div>` : '';
  return `${crumbsHtml([{ label: 'Dashboard' }])}${headHtml({ title: 'Dashboard', lead })}
    <div class="dash-overview"${index ? '' : ' aria-busy="true"'}>${summaryHtml(stats)}
      <p class="dash-legend" aria-hidden="true"><span class="legend-swatch share-public"></span>Public<span class="legend-swatch share-internal"></span>Internal</p>
      ${groupsHtml(stats)}${guidesHtml()}${panels}</div>`;
}
