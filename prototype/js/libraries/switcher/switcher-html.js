// @ts-check
/*
 * The HTML of the library switcher (docs/MULTI-LIBRARY.md 7.1, 7.2): the header button after the
 * brand (the library title and version, or "All libraries" on a site page), its list ("All
 * libraries" first, then each library with its version, import path and component count), the
 * library row at the top of the phone menu sheet, and the "Also:" line under the Components menu.
 * Plain text and code text only: no pills (owner UI rules).
 */
import { esc } from '../../core/dom.js';
import { isSitePage, libraryRecord, libraryTitle, loadedSlug, localHash, otherLibraryHref, siteLibraries, siteSlugs } from '../../core/site-scope.js';

/**
 * The docs pages of a library as text: "3 components", or "12 entries" when it has directives too.
 *
 * @param {SiteLibrary} record
 * @returns {string}
 */
export function entriesText(record) {
  const count = record.stats.components + record.stats.directives;
  if (record.stats.directives) return `${count} ${count === 1 ? 'entry' : 'entries'}`;
  return `${count} ${count === 1 ? 'component' : 'components'}`;
}

/**
 * Where a switch goes: the same kind of page in the other library (dashboard, guides), else its home.
 *
 * @param {string} slug '' for "All libraries".
 * @returns {string}
 */
export function switchHref(slug) {
  const local = isSitePage() ? location.hash : localHash();
  const isDashboard = /^#\/dashboard(\/|$|\?)/.test(local);
  const isGuides = /^#\/guides(\/|$|\?)/.test(local);
  if (!slug) return isDashboard ? '#/dashboard' : '#/';
  if (isDashboard) return otherLibraryHref(slug, '#/dashboard');
  const record = libraryRecord(slug);
  if (isGuides && record && record.stats.guides) return otherLibraryHref(slug, '#/guides');
  return otherLibraryHref(slug, '#/');
}

/** The scope on screen: '' on a site page ("All libraries"), else the slug of the library. */
export const shownScope = () => (isSitePage() ? '' : loadedSlug());

/**
 * The text of the switcher button.
 *
 * @returns {string} HTML.
 */
export function switcherLabelHtml() {
  const scope = shownScope();
  if (!scope) return '<span class="lib-switch-title">All libraries</span>';
  const record = libraryRecord(scope);
  return `<span class="lib-switch-title">${esc(libraryTitle(scope))}</span><span class="lib-switch-ver">v${esc(record ? record.version : '')}</span>`;
}

/** One option of the list: a link with the title, the version, the counts, and the import path when the title is not the package name. */
function optionHtml(record) {
  const isCurrent = shownScope() === record.slug;
  return `<li><a class="lib-option" href="${switchHref(record.slug)}" data-option data-library="${esc(record.slug)}"${isCurrent ? ' aria-current="true"' : ''}>
    <span class="lib-option-head"><span class="lib-option-title">${esc(record.title || record.name)}</span><span class="lib-option-ver">v${esc(record.version)}</span></span>
    <span class="lib-option-meta">${record.title && record.title !== record.name ? `<code>${esc(record.name)}</code>` : ''}<span>${countsText(record)}</span></span></a></li>`;
}

/** "3 components · 3 entry points": the import path is not repeated when the title is the package name. */
function countsText(record) {
  const points = record.entryPoints.length;
  return `${entriesText(record)} · ${points} ${points === 1 ? 'entry point' : 'entry points'}`;
}

/**
 * The list of the switcher: "All libraries" first.
 *
 * @param {string} id The id of the list element.
 * @returns {string} HTML.
 */
export function switcherListHtml(id) {
  const all = `<li><a class="lib-option is-all" href="${switchHref('')}" data-option data-library=""${shownScope() ? '' : ' aria-current="true"'}>
    <span class="lib-option-head"><span class="lib-option-title">All libraries</span></span>
    <span class="lib-option-meta"><span>Every library, the workspace guides and the site dashboard</span></span></a></li>`;
  return `<ul class="lib-list" id="${id}" aria-label="Libraries" hidden>${all}${siteLibraries().map(optionHtml).join('')}</ul>`;
}

/**
 * The library row at the top of the phone menu sheet: a disclosure with the same list.
 *
 * @returns {string} HTML ('' with one library).
 */
export function sheetLibraryHtml() {
  if (!siteSlugs().length) return '';
  return `<div class="lib-sheet"><button type="button" class="lib-sheet-btn" id="libSheetOpen" aria-expanded="false" aria-controls="libSheetList">
    <span class="lib-sheet-label">Library</span>${switcherLabelHtml()}<span class="ms" aria-hidden="true">expand_more</span></button>${switcherListHtml('libSheetList')}</div>`;
}

/**
 * The line under the Components menu: the other libraries with their component counts.
 *
 * @returns {string} HTML ('' with one library).
 */
export function otherLibrariesHtml() {
  const others = siteLibraries().filter((record) => record.slug !== loadedSlug());
  if (!others.length) return '';
  const links = others.map((record) => `<a href="${switchHref(record.slug)}" data-option data-library="${esc(record.slug)}">${esc(record.title || record.name)}<span class="lib-also-count">${record.stats.components + record.stats.directives}</span></a>`);
  return `<p class="lib-also"><span class="lib-also-label">Other libraries:</span>${links.join('')}<a href="#/" data-option>All libraries</a></p>`;
}
