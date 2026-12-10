// @ts-check
/*
 * The Dashboard pages for the library team. Routes:
 *   #/dashboard                 the overview: counts per kind, health, most used, packages;
 *   #/dashboard/<kind or list>  a drill-down list (views/list-view.js);
 *   #/dashboard/map             the library map: the inheritance forest (map/map-view.js);
 *   #/dashboard/item/<id>       the item view with the relation tree (views/item-view.js).
 * The inventory loads when a dashboard page opens (inventory/inventory-load.js). The overview
 * shows the totals of library.json at once; the other views show a skeleton until it is loaded.
 * `site.dashboard: false` turns all of it off (dashboard-option.js).
 */
import { $, closest } from '../core/dom.js';
import { isDashboardOn } from './dashboard-option.js';
import { loadedIndex, loadInventory } from './inventory/inventory-load.js';
import { isListKey, listTitle } from './inventory/inventory-lists.js';
import { itemHtml } from './views/item-view.js';
import { listHtml, updateList } from './views/list-view.js';
import { overviewHtml } from './views/overview-view.js';
import { MAP_KEY, mapHtml, onMapClick } from './map/map-view.js';
import { dashboardHash, errorHtml, loadingHtml, notFoundHtml, sizeShareBars } from './views/view-frame.js';

/** @typedef {{ view: 'overview' | 'list' | 'item', key: string }} DashboardRoute */

/** The last route that was drawn: a redraw of the same route keeps the scroll position. */
const PAGE = { lastHash: '' };

/**
 * Tells if the address names a Dashboard page (and the dashboard is on).
 *
 * @returns {boolean}
 */
export const isDashboardHash = () => isDashboardOn() && (location.hash === dashboardHash() || location.hash.startsWith(`${dashboardHash()}/`));

/**
 * The route of the address.
 *
 * @returns {DashboardRoute}
 */
function readRoute() {
  const rest = location.hash.slice(dashboardHash().length + 1).split('?')[0];
  if (!rest) return { view: 'overview', key: '' };
  if (rest.startsWith('item/')) return { view: 'item', key: decodeURIComponent(rest.slice(5)) };
  return { view: 'list', key: decodeURIComponent(rest) };
}

/** The crumbs and the title of the skeleton and the error of a route. */
function frameOf(route) {
  const home = { label: 'Dashboard', href: dashboardHash() };
  if (route.view === 'overview') return { crumbs: [{ label: 'Dashboard' }], title: 'Dashboard' };
  const title = route.key === MAP_KEY ? 'Library map' : route.view === 'list' ? listTitle(route.key) : route.key.split(':').pop();
  return { crumbs: [home, { label: title }], title };
}

/** The page of a route when the inventory is loaded. */
function viewHtml(index, route) {
  if (route.view === 'overview') return overviewHtml(index);
  if (route.view === 'item') return itemHtml(index, route.key);
  if (route.key === MAP_KEY) return mapHtml(index);
  if (isListKey(index, route.key)) return listHtml(index, route.key);
  return notFoundHtml(frameOf(route).crumbs, `The list “${route.key}”`);
}

/** Starts the load, and draws the page again when it ends (only if the address did not change). */
function loadAndDraw(route) {
  const hash = location.hash;
  loadInventory().then(() => {
    if (location.hash === hash) renderDashboard();
  }).catch((error) => {
    if (location.hash !== hash) return;
    const frame = frameOf(route);
    $('#page').innerHTML = errorHtml(frame.crumbs, frame.title, error);
  });
}

/**
 * Draws the Dashboard page of the address.
 *
 * @returns {void}
 */
export function renderDashboard() {
  const route = readRoute();
  const page = $('#page');
  const index = loadedIndex();
  page.classList.remove('is-play');
  if (index) page.innerHTML = viewHtml(index, route);
  else if (route.view === 'overview') page.innerHTML = overviewHtml(null);
  else page.innerHTML = loadingHtml(frameOf(route).crumbs, frameOf(route).title);
  sizeShareBars(page);
  const heading = page.querySelector('h1');
  document.title = `${heading ? heading.textContent : 'Dashboard'} · neo-docs`;
  if (PAGE.lastHash !== location.hash) $('#main').scrollTop = 0;
  PAGE.lastHash = location.hash;
  if (!index) loadAndDraw(route);
}

/** Clicks of the list switches, "Clear filter" and "Try again". */
function onDashboardClick(event) {
  if (closest(event.target, '[data-dash-act="retry"]')) { renderDashboard(); return; }
  if (loadedIndex() && onMapClick(loadedIndex(), event, $('#page'))) return;
  const list = closest(event.target, '.dash-list');
  const index = loadedIndex();
  if (!list || !index) return;
  const button = closest(event.target, 'button');
  if (!button) return;
  if (button.dataset.listAccess) updateList(index, { access: button.dataset.listAccess }, list);
  else if (button.dataset.listSort) updateList(index, { sort: button.dataset.listSort }, list);
  else if (button.dataset.listAct === 'clear') updateList(index, { query: '', access: 'all' }, list);
}

/**
 * Makes the dashboard controls work. Call it one time: it listens on the page element.
 *
 * @param {HTMLElement} pageElement
 * @returns {void}
 */
export function bindDashboard(pageElement) {
  pageElement.addEventListener('click', onDashboardClick);
  pageElement.addEventListener('input', (event) => {
    const input = closest(event.target, '#listFilter');
    const index = loadedIndex();
    if (input && index) updateList(index, { query: input.value }, input.closest('.dash-list'));
  });
}
