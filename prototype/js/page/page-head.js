// @ts-check
/* The page header: breadcrumbs, title, Overview / Playground switch, Present, selector and description. */
import { esc } from '../core/dom.js';
import { displayName, state } from '../core/library-state.js';
import { crumbsHtml } from '../navigation/crumbs/crumb-switcher.js';
import { isMultiLibrary } from '../core/site-scope.js';

/**
 * Where to import the entry from, when it is worth a line (docs/MULTI-LIBRARY.md 7.1): a secondary
 * entry point (`@ng-nomads/ui-core/icons`), every entry on a site with more than one library, and the
 * other entry points or libraries that export it too ("Also exported from").
 *
 * @param {Entry} entry
 * @returns {{ meta: string, also: string }} HTML.
 */
export function importPlaceHtml(entry) {
  const isShown = entry.importFrom && (entry.entryPoint || isMultiLibrary());
  const meta = isShown ? `<span class="dot"><code class="import-path">${esc(entry.importFrom)}</code></span>` : '';
  const others = (entry.alsoExportedFrom || []).map((path) => `<code>${esc(path)}</code>`);
  const also = others.length ? `<p class="page-also">Also exported from ${others.join(', ')}.</p>` : '';
  return { meta, also };
}

/**
 * Changes a short markdown text to HTML: code, links and line breaks only.
 *
 * @param {string} text
 * @returns {string} HTML.
 */
export function inlineMarkdown(text) {
  return esc(text).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\n/g, ' ');
}

function viewTabHtml(view, icon, label, key) {
  return `<button role="tab" id="tab-${view}" aria-selected="${state.view === view}" aria-controls="view" data-view="${view}" title="${label} (${key})"><span class="ms" aria-hidden="true">${icon}</span>${label}</button>`;
}

/**
 * Draws the page header of a component.
 *
 * @param {Entry} entry
 * @returns {string} HTML.
 */
export function headHtml(entry) {
  const place = importPlaceHtml(entry);
  const lead = entry.doc
    ? `<p class="page-lead">${inlineMarkdown(entry.doc.split(/\n\s*\n/)[0])}</p>`
    : `<p class="page-lead is-missing">No description yet. Add a JSDoc comment above <code>${esc(entry.className)}</code>.</p>`;
  return `${crumbsHtml(entry)}
  <div class="page-head">
    <h1>${esc(displayName(entry))}</h1>
    <div class="view-tools"><div class="seg" role="tablist" aria-label="Page view">${viewTabHtml('overview', 'article', 'Overview', 'O')}${viewTabHtml('playground', 'tune', 'Playground', 'G')}</div>
      <button class="present-btn" type="button" data-act="present" title="Present the anatomy (P)" aria-label="Present"><span class="ms" aria-hidden="true">slideshow</span><span class="present-btn-text">Present</span></button></div>
    <div class="page-meta">
      <span class="sel-name">${esc(entry.selector)}</span>
      <span class="dot">${esc(entry.className)}</span>${place.meta}
      ${entry.deprecated ? '<span class="dot status-note"><span class="ms" aria-hidden="true">warning</span>Deprecated</span>' : ''}
      ${entry.isPublic ? '' : '<span class="dot status-note"><span class="ms" aria-hidden="true">lock</span>Not in the public API</span>'}
    </div>
    ${lead}${place.also}
  </div>`;
}
