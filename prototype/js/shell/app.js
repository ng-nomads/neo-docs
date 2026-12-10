// @ts-check
/*
 * Routing (#/id/view, view: overview, playground or present; #/examples/<pattern id>; #/dashboard and
 * #/guides in page-routes.js), rendering and start-up. More than one library: the same addresses
 * after `#/<slug>` (core/site-scope.js); an address of another library loads the page again with it.
 */
import { codeSectionHtml } from '../code-viewer/code-section.js';
import { $ } from '../core/dom.js';
import { BY_ID, displayName, LIB, LIBRARY_PATTERNS, state, valuesOf } from '../core/library-state.js';
import { SITE } from '../core/site-config.js';
import { exampleSectionsHtml } from '../examples/example-sections.js';
import { renderPattern } from '../examples/pattern-page.js';
import { apiSectionHtml } from '../page/api-section.js';
import { decorateMarkdown, docsSectionHtml } from '../page/docs-section.js';
import { headHtml } from '../page/page-head.js';
import { eventsListHtml, playgroundHtml } from '../playground/playground.js';
import { removePresent, renderPresent } from '../present/present-mode.js';
import { bindSearch, openSearch } from '../search/search.js';
import { bindAiDialog } from './ai-dialog.js';
import { startTheme } from './theme/theme-menu.js';
import { onKey, onPageClick, onPageInput, onValues } from './page-events.js';
import { bindControls } from '../stage/notes/note-controls.js';
import { bindStage, refreshMock, stageHtml } from '../stage/stage.js';
import { fillQualityDetails, qualityHtml } from '../quality/quality-line.js';
import { startPopups } from '../core/popup/popup.js';
import { bindDashboard } from '../dashboard/dashboard-page.js';
import { keepWindowStill, scrollMainTo } from '../core/main-scroll.js';
import { hideDashboardLinks } from '../dashboard/dashboard-option.js';
import { isOtherView, markHeaderLinks, routeOtherPage } from './page-routes.js';
import { bindGuides } from '../guides/guide-route.js';
import { bindGuideMenu } from '../guides/menu/guide-menu.js';
import { bindRelationTrees } from '../dashboard/tree/tree-keys.js';
import { bindDiagrams } from '../dashboard/diagram/diagram-state.js';
import { technicalSectionHtml, watchTechnicalSection } from '../page/technical-section.js';
import { bindCrumbs } from '../navigation/crumbs/crumb-switcher.js';
import { libraryHref, localHash } from '../core/site-scope.js';
import { needsOtherLibrary } from '../libraries/boot/boot-library.js';
import { startSwitcher } from '../libraries/switcher/library-switcher.js';
import { bindSitePages } from '../libraries/home/site-pages.js';
import { bindNavMenu, openNavMenu } from '../navigation/menu/nav-menu.js';
import { bindBundle } from '../bundle/bundle-page.js';
import { addBundleLink } from '../bundle/bundle-header.js';

/**
 * Opens the page of a component, by setting the hash of the address.
 *
 * @param {string} id
 * @param {string} [view] The view to open. The open view by default.
 * @returns {void}
 */
export function go(id, view = isOtherView(state.view) ? 'overview' : state.view) { location.hash = libraryHref(`#/${id}/${view}`); }

/** `#/examples/<id>` -> the pattern, or null. */
function readPatternHash() {
  const [, id] = localHash().match(/^#\/examples\/([^/]+)/) || [];
  return id && LIBRARY_PATTERNS.has(id) ? LIBRARY_PATTERNS.get(id) : null;
}

function readHash() {
  const [, id, view] = localHash().match(/^#\/([^/]+)\/?(overview|playground|present)?/) || [];
  const startId = BY_ID.has(SITE.defaultId) || !LIB.entries.length ? SITE.defaultId : LIB.entries[0].id;
  return { id: BY_ID.has(id) ? id : startId, view: view || 'overview' };
}

/**
 * Draws the page of the open component.
 *
 * @param {boolean} [shouldScrollTop] True to scroll to the top. True by default.
 * @returns {void}
 */
export function render(shouldScrollTop = true) {
  const entry = BY_ID.get(state.id);
  if (state.view === 'present') { renderPresent(entry); return; }
  removePresent();
  const page = $('#page');
  page.classList.toggle('is-play', state.view === 'playground');
  const body = state.view === 'playground'
    ? playgroundHtml(entry)
    : stageHtml(entry, 'over') + exampleSectionsHtml(entry) + codeSectionHtml(entry) + apiSectionHtml(entry) + technicalSectionHtml(entry) + docsSectionHtml(entry);
  page.innerHTML = headHtml(entry) + qualityHtml(entry) + `<div id="view" role="tabpanel" aria-labelledby="tab-${state.view}">${body}</div>`;
  fillQualityDetails();
  document.title = `${displayName(entry)} · neo-docs`;
  bindStage($('.stage', page), entry, () => onValues(entry));
  if (state.view === 'playground' && state.sideTab === 'inputs') bindAllInputs(entry);
  const markdown = $('#mdBody');
  if (markdown) decorateMarkdown(markdown);
  watchTechnicalSection(entry);
  if (shouldScrollTop) $('#main').scrollTop = 0;
}

/**
 * Makes the controls of the Inputs tab change the values of the component.
 *
 * @param {Entry} entry
 * @returns {void}
 */
export function bindAllInputs(entry) {
  bindControls($('#allInputs'), entry, (name, value) => {
    valuesOf(entry)[name] = value;
    refreshMock($('.stage'), entry);
    onValues(entry, $('#allInputs'));
  });
}

function onEventLogged() {
  const entry = BY_ID.get(state.id);
  const count = state.events.filter((event) => event.id === entry.id).length;
  if ($('#evCount')) $('#evCount').textContent = count || '';
  if ($('#evList')) $('#evList').innerHTML = eventsListHtml(entry);
}

function routePattern(pattern) {
  removePresent();
  const isNew = state.patternId !== pattern.id;
  state.patternId = pattern.id;
  state.view = 'pattern';
  renderPattern(pattern);
  if (isNew) $('#main').scrollTop = 0;
  scrollToPendingAnchor();
}

/** A "Used in examples" link opens the page of the example and scrolls to its card. */
function scrollToPendingAnchor() {
  const id = state.pendingAnchor;
  state.pendingAnchor = null;
  if (id) requestAnimationFrame(() => scrollMainTo(document.getElementById(id)));
}

/**
 * Reads the hash of the address and shows the page that it names.
 *
 * @returns {void}
 */
export function route() {
  if (needsOtherLibrary()) { location.reload(); return; }
  routePage();
  markHeaderLinks();
}

function routePage() {
  if (routeOtherPage()) return;
  const pattern = readPatternHash();
  if (pattern) { routePattern(pattern); return; }
  state.patternId = null;
  if (isOtherView(state.view)) state.view = 'overview';
  const { id, view } = readHash();
  const wasOnSwitch = !!document.activeElement?.closest('.seg');
  const isNewEntry = id !== state.id;
  if (isNewEntry) { state.docIndex = 0; state.apiFilter = ''; state.apiTab = 'inputs'; }
  const isMoved = isNewEntry || view !== state.view;
  state.id = id;
  state.view = view;
  render(isMoved);
  scrollToPendingAnchor();
  const isFocusLost = !document.activeElement || document.activeElement === document.body;
  if (isMoved && !isNewEntry && (isFocusLost || wasOnSwitch)) $(`#tab-${view}`)?.focus();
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
