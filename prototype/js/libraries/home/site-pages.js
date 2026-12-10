// @ts-check
/*
 * The pages of the whole site, on a site with more than one library (docs/MULTI-LIBRARY.md 4.3):
 *   #/            the libraries home (libraries-home.js)
 *   #/dashboard   the all-libraries dashboard (libraries-dashboard.js)
 *   an old link that more than one library (or no library) has: a short chooser.
 * The workspace guides (#/guides...) are drawn by the guide route, with the workspace guides.
 * Each page draws at once and again when its small file (workspace guides, relations) is loaded.
 */
import { copyText } from '../../core/copy-text.js';
import { $, closest, esc } from '../../core/dom.js';
import { libraryTitle, otherLibraryHref, siteLibraries, siteRoute } from '../../core/site-scope.js';
import { isDashboardOn } from '../../dashboard/dashboard-option.js';
import { crumbsHtml, headHtml, sizeShareBars } from '../../dashboard/views/view-frame.js';
import { loadedGuides, loadGuides } from '../../guides/guide-load.js';
import { chooserFor } from '../boot/old-links.js';
import { loadedRelations, loadRelations } from '../relations/site-relations.js';
import { librariesDashboardHtml } from './libraries-dashboard.js';
import { librariesHomeHtml } from './libraries-home.js';

const SHOWN = { lastHash: '' };

/** Draws a page; the scroll goes to the top only for a new address. */
function draw(html, title) {
  const page = $('#page');
  page.classList.remove('is-play');
  page.innerHTML = html;
  sizeShareBars(page);
  document.title = `${title} · neo-docs`;
  if (SHOWN.lastHash !== location.hash) $('#main').scrollTop = 0;
  SHOWN.lastHash = location.hash;
}

/** Draws again when a load ends, if the address did not change in the meantime. */
function drawAfter(promise, render) {
  const hash = location.hash;
  promise.then(() => { if (location.hash === hash) render(); }).catch(() => undefined);
}

function renderHome() {
  draw(librariesHomeHtml(loadedGuides()), 'Libraries');
  if (!loadedGuides()) drawAfter(loadGuides(), renderHome);
}

function renderSiteDashboard() {
  draw(librariesDashboardHtml(loadedRelations()), 'Dashboard');
  if (!loadedRelations()) drawAfter(loadRelations(), renderSiteDashboard);
}

/** The chooser of an old link: one link per library that has the id, or every library when none has it. */
function renderChooser(result) {
  const found = result.slugs;
  const name = `<code>${esc(result.entryId || '')}</code>`;
  const slugs = found.length ? found : siteLibraries().map((library) => library.slug);
  const links = slugs.map((slug) => `<li><a class="lib-guide" href="${otherLibraryHref(slug, found.length ? result.local : '#/')}"><span class="ms" aria-hidden="true">package_2</span>
    <span class="lib-guide-main"><span class="lib-guide-title">${esc(libraryTitle(slug))}</span></span></a></li>`);
  const lead = found.length ? `${name} is in ${found.length} libraries. Choose one.` : `No library has ${name}. Choose a library to look in.`;
  draw(`${crumbsHtml([{ label: 'All libraries', href: '#/' }, { label: found.length ? 'Choose a library' : 'Not found' }])}
    ${headHtml({ title: found.length ? 'Choose a library' : 'Not found', lead })}<ul class="lib-guides card lib-chooser">${links.join('')}</ul>`, 'Choose a library');
}

/**
 * Draws a page of the whole site when the address names one.
 *
 * @param {(view: string) => void} enterPage Sets the state of a page that is not a component page.
 * @returns {boolean} True when it drew a page.
 */
export function routeSitePage(enterPage) {
  const route = siteRoute();
  if (!route) return false;
  const chooser = chooserFor();
  if (chooser) { enterPage('libraries'); renderChooser(chooser); return true; }
  if (route.scope !== 'site' || route.page === 'guides') return false;
  if (route.page === 'dashboard' && isDashboardOn()) { enterPage('dashboard'); renderSiteDashboard(); return true; }
  enterPage('libraries');
  renderHome();
  return true;
}

/**
 * Makes the copy buttons of the site pages work. Call it one time.
 *
 * @param {HTMLElement} pageElement
 * @returns {void}
 */
export function bindSitePages(pageElement) {
  pageElement.addEventListener('click', (event) => {
    const button = closest(event.target, '[data-copy]');
    if (button) copyText(button.dataset.copy, button);
  });
}
