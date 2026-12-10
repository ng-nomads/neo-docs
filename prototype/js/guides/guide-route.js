// @ts-check
/*
 * The guide routes:
 *   #/guides                      the index of every guide by group (views/guide-index-view.js);
 *   #/guides?group=Docs/ADR       the index, moved to that group;
 *   #/guides/<slug>               a guide (views/guide-page-view.js);
 *   #/guides/<slug>?at=<heading>  a guide, moved to a heading (links, the search, "On this page").
 * The index file loads on the first guide route, a page file when its guide opens (guide-load.js).
 * A heading link inside the open guide only moves the page area: it does not draw the page again.
 */
import { isSitePage, loadedSlug, localHash, siteSlugs } from '../core/site-scope.js';
import { $, esc } from '../core/dom.js';
import { scrollMainTo } from '../core/main-scroll.js';
import { crumbsHtml, headHtml } from '../dashboard/views/view-frame.js';
import { decorateMarkdown } from '../page/docs-section.js';
import { guideCount, loadedGuides, loadedPage, loadGuides, loadPage } from './guide-load.js';
import { groupSectionId, guidesHash, guideOf, readGuideHash } from './guide-model.js';
import { guideIndexHtml, guideStatusHtml } from './views/guide-index-view.js';
import { guidePageHtml } from './views/guide-page-view.js';
import { followHeadings } from './views/guide-toc.js';

/** The page on screen: the open guide and its HTML, and the last address (a redraw keeps the scroll). */
const SHOWN = { slug: '', html: /** @type {string | null} */ (null), lastHash: '' };

/**
 * Tells if the site has guides (library.json `stats.guides`).
 *
 * @returns {boolean}
 */
export const hasGuides = () => guideCount() > 0;

/**
 * Tells if the address names a guide route (and the site has guides).
 *
 * @returns {boolean}
 */
export const isGuidesHash = () => hasGuides() && readGuideHash(localHash()) !== null;

/** Moves the page area to an element: the heading of `?at=`, or the top. */
function moveTo(element) {
  if (element) requestAnimationFrame(() => scrollMainTo(element));
  else $('#main').scrollTop = 0;
}

/** Draws again when a load ends, if the address did not change in the meantime. */
function drawAfter(promise) {
  const hash = location.hash;
  promise.then(() => { if (location.hash === hash) renderGuides(); }).catch((error) => {
    if (location.hash !== hash) return;
    $('#page').innerHTML = guideStatusHtml(`${error.message} Check the connection and try again.`, true);
  });
}

function drawIndex(index, route) {
  const isNew = SHOWN.lastHash !== location.hash || SHOWN.slug !== '';
  $('#page').innerHTML = guideIndexHtml(index);
  document.title = 'Guides · neo-docs';
  SHOWN.slug = '';
  if (route.group) moveTo(document.getElementById(groupSectionId(route.group.split('/'))));
  else if (isNew) moveTo(null);
}

function drawMissing(slug) {
  SHOWN.slug = '';
  $('#page').innerHTML = `${crumbsHtml([{ label: 'Guides', href: guidesHash() }, { label: 'Not found' }])}
    ${headHtml({ title: 'Guide not found', lead: `There is no guide “${esc(slug)}”. <a href="${guidesHash()}">See all guides</a>.` })}`;
}

/**
 * A guide of one library on a site with more than one library: its local links (`#/guides/faq`,
 * `#/acme-button/overview`) get the library prefix. A link to another library keeps its own.
 */
function withLibraryLinks(html) {
  if (html === null || !loadedSlug() || isSitePage()) return html;
  return html.replace(/href="#\/([^"/?]*)/g, (link, first) => (siteSlugs().includes(first) ? link : `href="#/${loadedSlug()}/${first}`));
}

function drawGuide(index, guide, headingId) {
  const html = withLibraryLinks(loadedPage(guide.slug));
  const heading = () => (headingId ? document.getElementById(headingId) : null);
  if (SHOWN.slug === guide.slug && SHOWN.html === html && html !== null && $('#guideBody')) {
    if (headingId) moveTo(heading());
    return;
  }
  const isNewGuide = SHOWN.slug !== guide.slug;
  $('#page').innerHTML = guidePageHtml(index, guide, html);
  document.title = `${guide.title} · Guides · neo-docs`;
  SHOWN.slug = guide.slug;
  SHOWN.html = html;
  if (html === null) { drawAfter(loadPage(guide.slug)); moveTo(null); return; }
  decorateMarkdown($('#guideBody'));
  followHeadings();
  if (headingId) moveTo(heading());
  else if (isNewGuide) moveTo(null);
}

/**
 * Draws the guide page of the address.
 *
 * @returns {void}
 */
export function renderGuides() {
  const route = readGuideHash(localHash());
  if (!route) return;
  $('#page').classList.remove('is-play');
  const index = loadedGuides();
  if (!index) {
    SHOWN.slug = '';
    $('#page').innerHTML = guideStatusHtml('Loading the guides.', false);
    drawAfter(loadGuides());
  } else if (route.view === 'index') drawIndex(index, route);
  else {
    const guide = guideOf(index, route.slug);
    if (guide) drawGuide(index, guide, route.headingId);
    else drawMissing(route.slug);
  }
  SHOWN.lastHash = location.hash;
}

/**
 * Makes "Try again" work. Call it one time: it listens on the page element.
 *
 * @param {HTMLElement} pageElement
 * @returns {void}
 */
export function bindGuides(pageElement) {
  pageElement.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('[data-guide-act="retry"]')) renderGuides();
  });
}

/**
 * Dev reload: loads the new index and the open page before the route draws again, so the page
 * changes in place with no loading state.
 *
 * @returns {Promise<void>}
 */
export async function preloadOpenGuide() {
  const route = readGuideHash(localHash());
  if (!route || !hasGuides()) return;
  const index = await loadGuides();
  if (route.view === 'page' && guideOf(index, route.slug)) await loadPage(route.slug);
}
