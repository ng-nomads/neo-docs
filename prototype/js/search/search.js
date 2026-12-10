// @ts-check
/*
 * The search: a modal dialog with the query field, the filter row and the results grouped by kind.
 * "/" or Ctrl/Cmd+K opens it from anywhere. With no query, the filters make a browse list of every
 * entry that matches them. Up and Down move over the results, Enter opens one, Esc closes.
 * More than one library: the search covers the library on screen; the Library filter adds others
 * (libraries/search/library-facets.js), and their small index loads only then.
 */
import { $, $$, closest, isMac } from '../core/dom.js';
import { BY_ID, LIB } from '../core/library-state.js';
import { orderedEntries } from '../navigation/model/nav-model.js';
import { enterPresent } from '../present/present-mode.js';
import { bindFacetBar, facetBarHtml } from './facets/facet-bar.js';
import { chosen, chosenCount, passesFacets, resetFacets } from './facets/search-facets.js';
import { includeRowHtml, inventoryEntries, inventoryHref, loadForKinds, loadForSearch } from './inventory-search.js';
import { guideEntries, loadGuidesForSearch } from './guide-search.js';
import { presentTargets, rankEntries } from './search-rank.js';
import { countText, emptyHtml, groupHits, resultsHtml } from './search-results.js';
import { keepSearchEntries, scopeEntries } from '../libraries/search/library-facets.js';

/** @typedef {import('./search-results.js').SearchHit} SearchHit */

const SEARCH = { hits: /** @type {SearchHit[]} */ ([]), active: -1, isLoading: false, go: /** @type {(id: string) => void} */ (() => {}) };

const dialog = () => $('#searchDialog');
const input = () => $('#searchInput');
const queryOf = () => input().value.trim().toLowerCase();

/** Draws the filter row and the results for the query and the filters. */
function renderSearch() {
  const query = queryOf();
  const scope = scopeEntries([...orderedEntries(), ...inventoryEntries(), ...guideEntries(query)], () => { if (dialog().open) renderSearch(); });
  const searchable = scope.entries;
  const ranked = rankEntries(searchable, query);
  keepSearchEntries(ranked);
  $('#searchFacets').innerHTML = facetBarHtml(ranked);
  const entries = ranked.filter((entry) => passesFacets(entry));
  const groups = groupHits(query ? presentTargets(LIB.entries, query) : [], entries);
  SEARCH.hits = groups.flatMap((group) => group.hits);
  SEARCH.active = SEARCH.hits.length ? 0 : -1;
  if (!SEARCH.isLoading && loadForKinds([...chosen.get('kind')], afterInventoryLoad)) SEARCH.isLoading = true;
  const include = (query || SEARCH.isLoading ? includeRowHtml(SEARCH.isLoading) : '') + (scope.isLoading ? '<li class="r-empty" role="presentation">Loading the other libraries.</li>' : '');
  $('#searchList').innerHTML = (SEARCH.hits.length ? resultsHtml(groups, query, SEARCH.active) : SEARCH.isLoading ? '' : emptyHtml(input().value.trim(), chosenCount() > 0)) + include;
  $('#searchCount').textContent = countText(entries.length, searchable.length);
  input().setAttribute('aria-activedescendant', SEARCH.active >= 0 ? 'sr-0' : '');
  $('#searchList').scrollTop = 0;
}

/** After the inventory loads: the search covers it; draw again if the dialog is open. */
function afterInventoryLoad() {
  SEARCH.isLoading = false;
  if (dialog().open) renderSearch();
}

function setActive(index, shouldScroll = true) {
  if (!SEARCH.hits.length) return;
  SEARCH.active = (index + SEARCH.hits.length) % SEARCH.hits.length;
  $$('#searchList [role=option]').forEach((row) => row.setAttribute('aria-selected', String(Number(row.dataset.index) === SEARCH.active)));
  input().setAttribute('aria-activedescendant', `sr-${SEARCH.active}`);
  if (shouldScroll) $(`#sr-${SEARCH.active}`).scrollIntoView({ block: 'nearest' });
}

/**
 * Opens the search. With a start filter it opens as a browse list: { group: ['Input'] }.
 *
 * @param {Record<string, string[]>} [filters]
 * @returns {void}
 */
export function openSearch(filters) {
  if (filters) { resetFacets(filters); input().value = ''; }
  if (!dialog().open) dialog().showModal();
  loadGuidesForSearch(() => { if (dialog().open) renderSearch(); });
  renderSearch();
  input().focus();
  input().select();
}

function closeSearch() {
  if (dialog().open) dialog().close();
}

function pick(hit) {
  closeSearch();
  input().value = '';
  const href = inventoryHref(hit.entry) || hit.entry.href;
  if (href) location.hash = href;
  else if (hit.isPresent) enterPresent(hit.entry.id); else SEARCH.go(hit.entry.id);
}

function onInputKey(event) {
  const key = event.key;
  if (key === 'ArrowDown' || key === 'ArrowUp') { event.preventDefault(); setActive(SEARCH.active + (key === 'ArrowDown' ? 1 : -1)); return; }
  if ((key === 'PageDown' || key === 'PageUp') && SEARCH.hits.length) { event.preventDefault(); setActive(Math.max(0, Math.min(SEARCH.hits.length - 1, SEARCH.active + (key === 'PageDown' ? 8 : -8)))); return; }
  if (key === 'Enter' && SEARCH.hits[SEARCH.active]) { event.preventDefault(); pick(SEARCH.hits[SEARCH.active]); }
}

/**
 * Makes the search work: the header button, the shortcuts, the dialog and its filters.
 *
 * @param {(id: string) => void} go Opens a component page.
 * @returns {void}
 */
export function bindSearch(go) {
  SEARCH.go = go;
  $('#searchKbd').textContent = isMac ? '⌘ K' : 'Ctrl K';
  $('#searchOpen').addEventListener('click', () => openSearch());
  input().addEventListener('input', renderSearch);
  input().addEventListener('keydown', onInputKey);
  bindFacetBar($('#searchFacets'), () => renderSearch());
  $('#searchList').addEventListener('click', (event) => {
    if (closest(event.target, '[data-act="include-inventory"]') && !SEARCH.isLoading) { SEARCH.isLoading = true; loadForSearch(afterInventoryLoad); renderSearch(); input().focus(); return; }
    const row = closest(event.target, '[role=option]');
    if (row) pick(SEARCH.hits[Number(row.dataset.index)] || { entry: BY_ID.get(row.dataset.id), isPresent: false });
  });
  $('#searchList').addEventListener('pointermove', (event) => {
    const row = closest(event.target, '[role=option]');
    if (row && Number(row.dataset.index) !== SEARCH.active) setActive(Number(row.dataset.index), false);
  });
  dialog().addEventListener('click', (event) => { if (event.target === dialog()) closeSearch(); });
  $('[data-act="close-search"]', dialog()).addEventListener('click', closeSearch);
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openSearch(); }
  });
}
