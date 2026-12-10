// @ts-check
/*
 * "Technical implementation details" on a component page, under the API section: the relation
 * tree of the component (what it inherits, what it encompasses, what uses it, which package
 * classes it names), with its Public or Internal mark and the import line. The inventory loads
 * when the section comes near the viewport, so the first paint of the page does not wait for it.
 * Not shown when `site.dashboard` is false.
 */
import { $, esc } from '../core/dom.js';
import { isDashboardOn } from '../dashboard/dashboard-option.js';
import { loadedIndex, loadInventory } from '../dashboard/inventory/inventory-load.js';
import { relationTreeHtml } from '../dashboard/tree/relation-tree-view.js';
import { itemHref } from '../dashboard/tree/tree-html.js';

/** @typedef {import('../dashboard/inventory/inventory-index.js').InventoryIndex} InventoryIndex */

/** Start the load this far before the section comes into view. */
const NEAR_MARGIN = '600px 0px';

const SECTION = { observer: /** @type {IntersectionObserver | null} */ (null) };

/** The inventory id of a docs entry: `component:<id>` or `directive:<id>`. */
const entityIdOf = (entry) => `${entry.kind === 'directive' ? 'directive' : 'component'}:${entry.id}`;

/**
 * The body of the section when the inventory is loaded.
 *
 * @param {InventoryIndex} index
 * @param {Entry} entry
 * @returns {string}
 */
function bodyHtml(index, entry) {
  const entity = index.byEntryId.get(entry.id) || index.inventory.entities.find((candidate) => candidate.id === entityIdOf(entry));
  if (!entity) return '<p class="tech-note">This component is not in the inventory. Run the extract again.</p>';
  return relationTreeHtml(index, entity.id, { id: 'pageTree', hasRoot: true, hasImport: true });
}

const skeletonHtml = () => `<div class="dash-skeleton" aria-busy="true" aria-label="Loading the relations">${'<div class="skeleton-row"></div>'.repeat(3)}</div>`;

/**
 * The section, with the tree when the inventory is loaded, else a skeleton.
 *
 * @param {Entry} entry
 * @returns {string} HTML ('' when the dashboard option is off).
 */
export function technicalSectionHtml(entry) {
  if (!isDashboardOn()) return '';
  const index = loadedIndex();
  return `<section class="section" id="tech" aria-labelledby="tech-h" data-entry="${esc(entry.id)}">
    <div class="section-head"><h2 id="tech-h">Technical implementation details</h2><span class="sub">Relations read from the source</span>
      <span class="grow"></span><a class="text-btn" href="${itemHref(entityIdOf(entry))}"><span class="ms" aria-hidden="true">account_tree</span>Open in dashboard</a></div>
    <div class="card tech-card" id="techBody">${index ? bodyHtml(index, entry) : skeletonHtml()}</div></section>`;
}

/** Loads the inventory and fills the section, if the page still shows the same entry. */
function fillSection(entry) {
  loadInventory().then((index) => {
    const section = $('#tech');
    if (section && section.dataset.entry === entry.id) $('#techBody').innerHTML = bodyHtml(index, entry);
  }).catch((error) => {
    const body = $('#techBody');
    if (body) body.innerHTML = `<p class="tech-note" role="alert">The relations did not load. ${esc(error.message)}</p>`;
  });
}

/**
 * Starts the load when the section comes near the viewport. Call it after each draw of the page.
 *
 * @param {Entry} entry
 * @returns {void}
 */
export function watchTechnicalSection(entry) {
  if (SECTION.observer) SECTION.observer.disconnect();
  SECTION.observer = null;
  const section = $('#tech');
  if (!section || loadedIndex()) return;
  SECTION.observer = new IntersectionObserver((records) => {
    if (!records.some((record) => record.isIntersecting)) return;
    SECTION.observer.disconnect();
    SECTION.observer = null;
    fillSection(entry);
  }, { root: $('#main'), rootMargin: NEAR_MARGIN });
  SECTION.observer.observe(section);
}
