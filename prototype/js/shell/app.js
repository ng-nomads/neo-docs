// @ts-check
/*
 * Start-up of the shell. Routing is in app-route.js and page drawing in page-render.js; both are
 * exported again here so that other modules keep one entry. More than one library: the same addresses
 * after `#/<slug>` (core/site-scope.js); an address of another library loads the page again with it.
 */
import { $ } from '../core/dom.js';
import { BY_ID, LIB, state } from '../core/library-state.js';
import { eventsListHtml } from '../playground/playground.js';
import { bindSearch, openSearch } from '../search/search.js';
import { bindAiDialog } from './ai-dialog.js';
import { startTheme } from './theme/theme-menu.js';
import { onKey, onPageClick, onPageInput } from './page-events.js';
import { startPopups } from '../core/popup/popup.js';
import { bindDashboard } from '../dashboard/dashboard-page.js';
import { keepWindowStill } from '../core/main-scroll.js';
import { hideDashboardLinks } from '../dashboard/dashboard-option.js';
import { isOtherView } from './page-routes.js';
import { bindGuides } from '../guides/guide-route.js';
import { bindGuideMenu } from '../guides/menu/guide-menu.js';
import { bindRelationTrees } from '../dashboard/tree/tree-keys.js';
import { bindDiagrams } from '../dashboard/diagram/diagram-state.js';
import { bindCrumbs } from '../navigation/crumbs/crumb-switcher.js';
import { libraryHref } from '../core/site-scope.js';
import { startSwitcher } from '../libraries/switcher/library-switcher.js';
import { bindSitePages } from '../libraries/home/site-pages.js';
import { bindNavMenu, openNavMenu } from '../navigation/menu/nav-menu.js';
import { bindBundle } from '../bundle/bundle-page.js';
import { addBundleLink } from '../bundle/bundle-header.js';
import { route } from './app-route.js';

export { route } from './app-route.js';
export { bindAllInputs, render } from './page-render.js';

/**
 * Opens the page of a component, by setting the hash of the address.
 *
 * @param {string} id
 * @param {string} [view] The view to open. The open view by default.
 * @returns {void}
 */
export function go(id, view = isOtherView(state.view) ? 'overview' : state.view) { location.hash = libraryHref(`#/${id}/${view}`); }

function onEventLogged() {
  const entry = BY_ID.get(state.id);
  const count = state.events.filter((event) => event.id === entry.id).length;
  if ($('#evCount')) $('#evCount').textContent = count || '';
  if ($('#evList')) $('#evList').innerHTML = eventsListHtml(entry);
}

/**
 * Starts the shell: the header menus, the search, the theme and the page.
 *
 * @returns {void}
 */
export function startApp() {
  startSwitcher(() => openNavMenu());
  bindSitePages($('#page'));
  $('#libName').textContent = LIB.name;
  $('#libVer').textContent = 'v' + LIB.version;
  keepWindowStill();
  startPopups();
  startTheme();
  bindNavMenu(go, (key) => openSearch({ group: [key] }));
  bindGuideMenu();
  bindCrumbs({ go, openGroup: openNavMenu });
  bindSearch(go);
  bindAiDialog();
  hideDashboardLinks();
  addBundleLink();
  bindDashboard($('#page'));
  bindBundle($('#page'));
  bindGuides($('#page'));
  bindRelationTrees($('#page'));
  bindDiagrams($('#page'));
  $('#page').addEventListener('click', onPageClick);
  $('#page').addEventListener('input', onPageInput);
  document.addEventListener('keydown', onKey);
  window.addEventListener('neo-event', onEventLogged);
  window.addEventListener('hashchange', route);
  route();
}
