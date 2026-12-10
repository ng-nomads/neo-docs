// @ts-check
/*
 * The Bundle page (#/bundle): the production bundle of the app, from `neo-docs analyze`
 * (tools/analyze/). Summary, budgets, treemap, chunks, packages and the biggest source files.
 * It is a page of the whole site (no library prefix). The analysis loads when the page opens
 * (bundle-load.js). Without `analyze.enabled` there is no route and no header link.
 */
import { $, closest, esc } from '../core/dom.js';
import { crumbsHtml, headHtml, loadingHtml } from '../dashboard/views/view-frame.js';
import { isBundleOn, loadBundle, loadedBundle } from './bundle-load.js';
import { toggleSort } from './model/table-sort.js';
import { budgetsHtml, summaryHtml } from './views/summary-view.js';
import { chunkTableHtml, inputTableHtml, packageTableHtml } from './views/bundle-tables.js';
import { pathOfButton, placeTiles, setZoom, treemapHtml } from './treemap/treemap-view.js';

export const BUNDLE_HASH = '#/bundle';
const PAGE = { lastHash: '', resizeTimer: 0 };

/**
 * Tells if the address names the Bundle page (and the site has it).
 *
 * @returns {boolean}
 */
export const isBundleHash = () => isBundleOn() && (location.hash === BUNDLE_HASH || location.hash.startsWith(`${BUNDLE_HASH}?`) || location.hash.startsWith(`${BUNDLE_HASH}/`));

/** The lead text under the title. */
function leadText(report) {
  const angular = report.angular ? `, Angular ${esc(report.angular)}` : '';
  return `The production build of <strong>${esc(report.project)}</strong> (${esc(report.configuration)}${angular}). File sizes are measured: raw, gzip and brotli. Package and file sizes are shares of the raw size.`;
}

/** One section with a title and a short note. */
const sectionHtml = (id, title, note, body) => `<section class="bundle-section" aria-labelledby="${id}"><h2 id="${id}">${title}</h2>${note ? `<p class="bundle-note">${note}</p>` : ''}${body}</section>`;

/** The whole page of a loaded analysis. */
function pageHtml(report) {
  const shareNote = 'esbuild counts the bytes of each input before the Angular optimizer runs. neo-docs scales them to the real raw size of the chunk. Compressed sizes are not known per package.';
  return `${crumbsHtml([{ label: 'Bundle' }])}${headHtml({ title: 'Bundle', lead: leadText(report) })}
    <div class="bundle-page">${summaryHtml(report)}${budgetsHtml(report)}
    ${sectionHtml('bundleMap', 'Treemap', '', `<div class="tm" id="bundleTreemap">${treemapHtml(report)}</div>`)}
    ${sectionHtml('bundleChunks', 'Chunks', 'Initial files load at start. Lazy files load when a route or a feature needs them.', chunkTableHtml(report))}
    ${sectionHtml('bundlePackages', 'Packages', shareNote, packageTableHtml(report))}
    ${sectionHtml('bundleInputs', 'Biggest source files', 'The 20 biggest inputs in all chunks.', inputTableHtml(report))}</div>`;
}

/** The error of a failed load, with "Try again". */
function errorPageHtml(error) {
  return `${crumbsHtml([{ label: 'Bundle' }])}${headHtml({ title: 'Bundle', lead: '' })}
    <div class="dash-error card" role="alert"><span class="ms" aria-hidden="true">error</span>
      <div><p><strong>The bundle analysis did not load.</strong> ${esc(error.message)}</p>
      <p>Run <code>neo-docs analyze</code>, then load the page again.</p>
      <button type="button" class="btn" data-bundle-act="retry"><span class="ms" aria-hidden="true">refresh</span>Try again</button></div></div>`;
}

/** Draws the treemap again (after a zoom or a resize). Keeps the focus on the map. */
function redrawTreemap(report, focusSelector = '') {
  const map = $('#bundleTreemap');
  if (!map) return;
  map.innerHTML = treemapHtml(report);
  placeTiles(report, map);
  const target = (focusSelector && map.querySelector(focusSelector)) || map.querySelector('.tm-frame button, .tm-trail button');
  if (focusSelector && target) target.focus();
}

/**
 * Draws the Bundle page of the address.
 *
 * @returns {void}
 */
export function renderBundle() {
  const page = $('#page');
  const report = loadedBundle();
  page.classList.remove('is-play');
  if (PAGE.lastHash !== location.hash) setZoom([]);
  page.innerHTML = report ? pageHtml(report) : loadingHtml([{ label: 'Bundle' }], 'Bundle');
  if (report) placeTiles(report, page);
  document.title = 'Bundle · neo-docs';
  if (PAGE.lastHash !== location.hash) $('#main').scrollTop = 0;
  PAGE.lastHash = location.hash;
  if (report) return;
  const hash = location.hash;
  loadBundle().then(() => { if (location.hash === hash) renderBundle(); })
    .catch((error) => { if (location.hash === hash) page.innerHTML = errorPageHtml(error); });
}

/** Clicks: "Try again", a sort button, a treemap tile or trail button. */
function onBundleClick(event) {
  if (!isBundleHash()) return;
  if (closest(event.target, '[data-bundle-act="retry"]')) { renderBundle(); return; }
  const report = loadedBundle();
  const sort = closest(event.target, '.sort-btn');
  if (sort && report) {
    toggleSort(sort.dataset.sortTable, sort.dataset.sortKey, sort.dataset.sortNumber === '1');
    renderBundle();
    $(`.sort-btn[data-sort-table="${sort.dataset.sortTable}"][data-sort-key="${sort.dataset.sortKey}"]`)?.focus();
    return;
  }
  const path = pathOfButton(closest(event.target, '[data-tm-path]'));
  if (path && report) {
    setZoom(path);
    redrawTreemap(report, '.tm-frame button');
  }
}

/**
 * Makes the page controls work. Call it one time: it listens on the page element and the window.
 *
 * @param {HTMLElement} pageElement
 * @returns {void}
 */
export function bindBundle(pageElement) {
  pageElement.addEventListener('click', onBundleClick);
  window.addEventListener('resize', () => {
    clearTimeout(PAGE.resizeTimer);
    PAGE.resizeTimer = window.setTimeout(() => { if (isBundleHash() && loadedBundle()) placeTiles(loadedBundle(), pageElement); }, 120);
  });
}
