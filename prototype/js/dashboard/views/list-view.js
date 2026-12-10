// @ts-check
/*
 * The drill-down list (#/dashboard/<kind> or #/dashboard/<health list>): one row per entity with
 * its name and summary, kind (for a health list), access, used-by count and source path. A text
 * filter, an access switch (All, Public, Internal) and the sort (Name, Used by) sit above it.
 */
import { esc } from '../../core/dom.js';
import { kindNames } from '../../core/entry-kinds.js';
import { accessCounts, filterRows, HEALTH_LISTS, listRows, listTitle } from '../inventory/inventory-lists.js';
import { kindIcon, kindWord } from '../inventory/relation-words.js';
import { inlineMarkdown } from '../../page/page-head.js';
import { itemHref } from '../tree/tree-html.js';
import { crumbsHtml, dashboardHash, formatCount, headHtml } from './view-frame.js';

/** @typedef {import('../inventory/inventory-index.js').InventoryIndex} InventoryIndex */
/** @typedef {import('../inventory/inventory-lists.js').ListFilter} ListFilter */
/** @typedef {import('../inventory/inventory-lists.js').ListRow} ListRow */

/** The filter of the open list. A new list starts with no filter. */
const LIST = { key: '', filter: /** @type {ListFilter} */ ({ query: '', access: 'all', sort: 'name' }) };

const isHealthKey = (key) => HEALTH_LISTS.some((list) => list.key === key);

/** One switch button of a group: the access or the sort. */
function switchHtml(name, value, label, current, count) {
  const countHtml = count === undefined ? '' : `<span class="count">${formatCount(count)}</span>`;
  return `<button type="button" data-list-${name}="${value}" aria-pressed="${value === current}">${label}${countHtml}</button>`;
}

function toolsHtml(rows) {
  const counts = accessCounts(rows);
  const { query, access, sort } = LIST.filter;
  return `<div class="list-tools">
    <label class="field-sm list-filter"><span class="ms" aria-hidden="true">filter_list</span>
      <input id="listFilter" type="text" placeholder="Filter by name, path or summary" aria-label="Filter the list" value="${esc(query)}" autocomplete="off" spellcheck="false"></label>
    <div class="seg" role="group" aria-label="Access">${switchHtml('access', 'all', 'All', access, counts.all)}${switchHtml('access', 'public', 'Public', access, counts.public)}${switchHtml('access', 'internal', 'Internal', access, counts.internal)}</div>
    <div class="seg" role="group" aria-label="Sort">${switchHtml('sort', 'name', 'Name', sort)}${switchHtml('sort', 'used-by', 'Used by', sort)}</div></div>`;
}

function rowHtml(row, isMixed) {
  const { entity } = row;
  const summary = entity.summary ? `<span class="list-summary">${inlineMarkdown(entity.summary)}</span>` : '<span class="list-summary is-missing">No summary</span>';
  const kind = isMixed ? `<td class="list-kind" data-label="Kind"><span class="ms" aria-hidden="true">${kindIcon(entity.kind)}</span>${kindWord(entity.kind)}</td>` : '';
  const access = entity.isPublic ? 'Public' : '<span class="ms" aria-hidden="true">lock</span>Internal';
  return `<tr><td class="list-name" data-label="Name"><a href="${itemHref(entity.id)}">${esc(entity.name)}</a>${entity.deprecated ? '<span class="list-flag">Deprecated</span>' : ''}${summary}</td>${kind}
    <td class="list-access" data-label="Access">${access}</td><td class="list-used" data-label="Used by">${formatCount(row.usedBy)}</td>
    <td class="list-path" data-label="Source">${esc(entity.path)}<span class="list-line">:${entity.line}</span></td></tr>`;
}

/**
 * The table of the rows that pass the filter.
 *
 * @param {ListRow[]} rows
 * @returns {string}
 */
function tableHtml(rows) {
  const shown = filterRows(rows, LIST.filter);
  const isMixed = isHealthKey(LIST.key);
  if (!shown.length) {
    return `<div class="list-empty"><p>Nothing matches the filter.</p><button type="button" class="btn" data-list-act="clear">Clear filter</button></div>`;
  }
  const sortMark = (column) => (LIST.filter.sort === column ? ' aria-sort="descending"' : '');
  const nameSort = LIST.filter.sort === 'name' ? ' aria-sort="ascending"' : '';
  return `<p class="list-count" aria-live="polite">${formatCount(shown.length)} of ${formatCount(rows.length)}</p>
    <table class="list-table${isMixed ? ' is-mixed' : ''}"><thead><tr><th scope="col"${nameSort}>Name</th>${isMixed ? '<th scope="col">Kind</th>' : ''}<th scope="col">Access</th>
    <th scope="col" class="list-used"${sortMark('used-by')}>Used by</th><th scope="col">Source</th></tr></thead>
    <tbody>${shown.map((row) => rowHtml(row, isMixed)).join('')}</tbody></table>`;
}

/**
 * The lead text: "94 interfaces in the library." or the hint of a health list.
 *
 * @param {string} key
 * @param {number} total
 * @returns {string}
 */
function leadText(key, total) {
  const health = HEALTH_LISTS.find((list) => list.key === key);
  if (health) return `${formatCount(total)} ${total === 1 ? 'entity' : 'entities'}. ${esc(health.hint)}.`;
  const names = kindNames(key);
  return `${formatCount(total)} ${(total === 1 ? names.one : names.many).toLowerCase()} in the library. Select a name to see its relations.`;
}

/**
 * The list page.
 *
 * @param {InventoryIndex} index
 * @param {string} key A kind or a health list.
 * @returns {string} HTML.
 */
export function listHtml(index, key) {
  if (LIST.key !== key) LIST.filter = { query: '', access: 'all', sort: 'name' };
  LIST.key = key;
  const rows = listRows(index, key);
  return `${crumbsHtml([{ label: 'Dashboard', href: dashboardHash() }, { label: listTitle(key) }])}
    ${headHtml({ title: listTitle(key), lead: leadText(key, rows.length) })}
    <div class="dash-list" data-list-key="${esc(key)}">${toolsHtml(rows)}<div class="card list-card" id="listTable">${tableHtml(rows)}</div></div>`;
}

/**
 * Applies a change of the filter, and draws the tools and the table again. The focus stays.
 *
 * @param {InventoryIndex} index
 * @param {Partial<ListFilter>} change
 * @param {HTMLElement} listElement The `.dash-list` element.
 * @returns {void}
 */
export function updateList(index, change, listElement) {
  LIST.filter = { ...LIST.filter, ...change };
  const rows = listRows(index, LIST.key);
  listElement.querySelector('#listTable').innerHTML = tableHtml(rows);
  if (change.query !== undefined && Object.keys(change).length === 1) return;
  const focusSelector = change.access ? `[data-list-access="${change.access}"]` : change.sort ? `[data-list-sort="${change.sort}"]` : '#listFilter';
  listElement.querySelector('.list-tools').outerHTML = toolsHtml(rows);
  /** @type {HTMLElement} */ (listElement.querySelector(focusSelector)).focus();
}
