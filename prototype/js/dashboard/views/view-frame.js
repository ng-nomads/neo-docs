// @ts-check
/*
 * The parts that every dashboard view shares: the breadcrumbs, the page head, the loading
 * skeleton and the error with "Try again". The routes are #/dashboard, #/dashboard/<list key> and
 * #/dashboard/item/<id>.
 */
import { esc } from '../../core/dom.js';
import { libraryHref } from '../../core/site-scope.js';
import { libraryCrumbHtml } from '../../libraries/switcher/library-switcher.js';

/** @typedef {{ label: string, href?: string }} Crumb */

/**
 * The route of the dashboard of the library on screen: `#/dashboard`, or `#/ui-core/dashboard` on a
 * site with more than one library (docs/MULTI-LIBRARY.md 4.3).
 *
 * @returns {string}
 */
export const dashboardHash = () => libraryHref('#/dashboard');

/**
 * The address of a drill-down list: a kind or a health list.
 *
 * @param {string} key
 * @returns {string}
 */
export const listHref = (key) => `${dashboardHash()}/${encodeURIComponent(key)}`;

/**
 * The breadcrumbs: links, and the last crumb as the current page.
 *
 * @param {Crumb[]} crumbs
 * @returns {string}
 */
export function crumbsHtml(crumbs) {
  const parts = crumbs.map((crumb, index) => (index === crumbs.length - 1
    ? `<span class="crumb-here" aria-current="page">${esc(crumb.label)}</span>`
    : `<a class="crumb" href="${crumb.href}">${esc(crumb.label)}</a><span class="ms" aria-hidden="true">chevron_right</span>`));
  return `<nav class="crumbs" aria-label="Breadcrumb">${libraryCrumbHtml()}${parts.join('')}</nav>`;
}

/**
 * The head of a dashboard view: the title, an optional action on the right and the lead text.
 *
 * @param {{ title: string, lead: string, action?: string, meta?: string }} head
 * @returns {string}
 */
export function headHtml(head) {
  const action = head.action ? `<div class="view-tools">${head.action}</div>` : '';
  const meta = head.meta ? `<div class="page-meta">${head.meta}</div>` : '';
  return `<div class="page-head dash-head"><h1>${esc(head.title)}</h1>${action}${meta}<p class="page-lead">${head.lead}</p></div>`;
}

/**
 * The loading skeleton: the layout of the view in grey, never an empty page.
 *
 * @param {Crumb[]} crumbs
 * @param {string} title
 * @returns {string}
 */
export function loadingHtml(crumbs, title) {
  const rows = '<div class="skeleton-row"></div>'.repeat(3);
  return `${crumbsHtml(crumbs)}${headHtml({ title, lead: 'Loading the library inventory.' })}
    <div class="dash-skeleton" aria-busy="true" aria-label="Loading">${rows}</div>`;
}

/**
 * The error of a failed load: the message, the cause and one "Try again" button.
 *
 * @param {Crumb[]} crumbs
 * @param {string} title
 * @param {Error} error
 * @returns {string}
 */
export function errorHtml(crumbs, title, error) {
  return `${crumbsHtml(crumbs)}${headHtml({ title, lead: '' })}
    <div class="dash-error card" role="alert"><span class="ms" aria-hidden="true">error</span>
      <div><p><strong>The inventory did not load.</strong> ${esc(error.message)}</p>
      <p>Run <code>neo-docs dev</code> or <code>neo-docs build</code> again to write it.</p>
      <button type="button" class="btn" data-dash-act="retry"><span class="ms" aria-hidden="true">refresh</span>Try again</button></div></div>`;
}

/**
 * The text for a missing page: the list or the entity is not in the inventory.
 *
 * @param {Crumb[]} crumbs
 * @param {string} what
 * @returns {string}
 */
export function notFoundHtml(crumbs, what) {
  return `${crumbsHtml(crumbs)}${headHtml({ title: 'Not found', lead: `${esc(what)} is not in the inventory of this library.` })}
    <p><a class="text-btn" href="${dashboardHash()}"><span class="ms" aria-hidden="true">arrow_back</span>Back to the dashboard</a></p>`;
}

/**
 * A number with thousands marks: 2186 -> "2,186".
 *
 * @param {number} value
 * @returns {string}
 */
export const formatCount = (value) => value.toLocaleString('en-US');

/**
 * Sets the widths of the share bars (public and internal) from their data. The page sets no
 * style attribute in HTML; the CSS object model is safe under the site policy.
 *
 * @param {ParentNode} root
 * @returns {void}
 */
export function sizeShareBars(root) {
  root.querySelectorAll('[data-share]').forEach((part) => {
    /** @type {HTMLElement} */ (part).style.flexGrow = /** @type {HTMLElement} */ (part).dataset.share;
  });
}
