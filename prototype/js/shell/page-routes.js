// @ts-check
/*
 * The routes of the pages that are not a component page: the Dashboard (#/dashboard...), the
 * guides (#/guides...) and the Bundle page (#/bundle, only with the analysis). They keep the component state (values, content, event log) as it is.
 * More than one library: the site pages first (libraries home, all-libraries dashboard, old-link
 * chooser; libraries/home/site-pages.js); a library page reads its local address (core/site-scope.js).
 * The header marks the menu of the open page (aria-current). app.js asks here first, then routes a
 * pattern page or a component page.
 */
import { $ } from '../core/dom.js';
import { state } from '../core/library-state.js';
import { isDashboardHash, renderDashboard } from '../dashboard/dashboard-page.js';
import { isDashboardOn } from '../dashboard/dashboard-option.js';
import { isGuidesHash, renderGuides } from '../guides/guide-route.js';
import { removePresent } from '../present/present-mode.js';
import { isMultiLibrary, isSitePage, libraryHref, localHash } from '../core/site-scope.js';
import { routeSitePage } from '../libraries/home/site-pages.js';
import { refreshSwitcher } from '../libraries/switcher/library-switcher.js';
import { isBundleHash, renderBundle } from '../bundle/bundle-page.js';

/** The views that are not a component page. */
const OTHER_VIEWS = ['pattern', 'dashboard', 'guides', 'libraries', 'bundle'];

/**
 * Tells if a view is not a component page (a pattern page, the Dashboard, a guide).
 *
 * @param {string} view
 * @returns {boolean}
 */
export const isOtherView = (view) => OTHER_VIEWS.includes(view);

/** The home address (no hash, `#` or `#/`; `#/<slug>` for a library) opens the dashboard when the site has one. */
function openHomeAsDashboard() {
  const hash = localHash();
  const isHome = hash === '' || hash === '#' || hash === '#/';
  if (isHome && isDashboardOn()) history.replaceState(null, '', libraryHref('#/dashboard'));
}

/** Sets the state of a page that is not a component page. */
function enterOtherPage(view) {
  removePresent();
  state.patternId = null;
  state.view = view;
}

/**
 * Draws the Dashboard or a guide page when the address names one.
 *
 * @returns {boolean} True when it drew a page.
 */
export function routeOtherPage() {
  if (isBundleHash()) { enterOtherPage('bundle'); renderBundle(); return true; }
  if (routeSitePage(enterOtherPage)) return true;
  openHomeAsDashboard();
  if (isDashboardHash()) { enterOtherPage('dashboard'); renderDashboard(); return true; }
  if (isGuidesHash()) { enterOtherPage('guides'); renderGuides(); return true; }
  return false;
}

/**
 * The header link or menu button of the open page gets aria-current.
 *
 * @returns {void}
 */
export function markHeaderLinks() {
  if (isMultiLibrary()) {
    $('#dashboardLink')?.setAttribute('href', isSitePage() ? '#/dashboard' : libraryHref('#/dashboard'));
    $('a.brand')?.setAttribute('href', '#/');
    refreshSwitcher();
  }
  [['#dashboardLink', 'dashboard'], ['#guidesOpen', 'guides'], ['#bundleLink', 'bundle']].forEach(([selector, view]) => {
    const link = $(selector);
    if (!link) return;
    if (state.view === view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}
