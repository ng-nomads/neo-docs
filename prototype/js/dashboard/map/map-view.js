// @ts-check
/*
 * The library map (#/dashboard/map): every base class and interface of the library with the
 * entities that extend or implement it. One section per base (map-section.js), biggest first,
 * a chain nested under its top base. An index of all bases on the left (a list to open on narrow
 * screens) jumps to a section. The Kind and Access filters (map-filters.js) keep the children
 * that match. Nothing scrolls sideways: the children wrap in a grid.
 */
import { closest, esc } from '../../core/dom.js';
import { kindIcon } from '../inventory/relation-words.js';
import { crumbsHtml, dashboardHash, headHtml } from '../views/view-frame.js';
import { filterSections, flattenSections, mapSections } from './map-model.js';
import { filterClick, filtersHtml } from './map-filters.js';
import { sectionHtml } from './map-section.js';

/** @typedef {import('../inventory/inventory-index.js').InventoryIndex} InventoryIndex */
/** @typedef {import('./map-model.js').MapSection} MapSection */

/** The list key of the map in the address. */
export const MAP_KEY = 'map';

/** The state of the map while the page is open: the filter and the sections with "Show all" on. */
const STATE = { filter: { kind: 'all', access: 'all' }, open: /** @type {Set<string>} */ (new Set()) };

/** The index of the bases: name, child count, indented by depth. */
function indexHtml(shown) {
  const rows = flattenSections(shown).map(({ section, depth }) => `<li><button type="button" class="map-index-link" data-map-jump="${esc(section.id)}" data-depth="${Math.min(depth, 3)}">
    <span class="ms" aria-hidden="true">${kindIcon(section.node.isExternal ? 'external' : section.node.kind)}</span><span class="map-index-name">${esc(section.node.name)}</span>
    <span class="map-index-count">${section.children.length}</span></button></li>`).join('');
  const isWide = window.matchMedia('(min-width: 1000px)').matches;
  return `<details class="map-index"${isWide ? ' open' : ''}><summary class="map-index-head">Bases <span class="map-index-count">${flattenSections(shown).length}</span></summary>
    <ul class="map-index-list">${rows}</ul></details>`;
}

/** The body: the count line and the sections, or a note when the filter leaves nothing. */
function bodyHtml(index) {
  const all = mapSections(index);
  const shown = filterSections(all, STATE.filter);
  const baseIds = new Set(flattenSections(all).map(({ section }) => section.id));
  const children = new Set(flattenSections(shown).flatMap(({ section }) => section.children.map((child) => child.id)));
  const count = `<p class="map-count" role="status">${flattenSections(shown).length} bases · ${children.size} entities extend or implement them</p>`;
  const sections = shown.length
    ? shown.map((section) => sectionHtml(section, { depth: 0, open: STATE.open, baseIds })).join('')
    : '<p class="diagram-empty">No entity matches the filter. Clear the filters to see all bases.</p>';
  return `<div class="map-tools">${filtersHtml(all, STATE.filter)}</div>${count}
    <div class="map-layout">${shown.length ? indexHtml(shown) : ''}<div class="map-sections">${sections}</div></div>`;
}

/**
 * The library map page.
 *
 * @param {InventoryIndex} index
 * @returns {string} HTML.
 */
export function mapHtml(index) {
  const lead = 'Every base class and interface of the library, with the entities that extend or implement it. Select a name to open its item view.';
  return `${crumbsHtml([{ label: 'Dashboard', href: dashboardHash() }, { label: 'Library map' }])}${headHtml({ title: 'Library map', lead })}
    <div class="map-body" id="mapBody">${bodyHtml(index)}</div>`;
}

/** Draws the body again and puts the focus back on the control with this selector. */
function redraw(index, pageElement, focusSelector) {
  const body = pageElement.querySelector('#mapBody');
  if (!body) return;
  body.innerHTML = bodyHtml(index);
  const target = /** @type {HTMLElement | null} */ (focusSelector ? body.querySelector(focusSelector) : null);
  if (target) target.focus();
}

/**
 * Handles a click on the map page: the filters, "Show all" and the jumps to a section.
 *
 * @param {InventoryIndex} index
 * @param {Event} event
 * @param {HTMLElement} pageElement
 * @returns {boolean} True when the click was for the map.
 */
export function onMapClick(index, event, pageElement) {
  if (!pageElement.querySelector('#mapBody')) return false;
  const jump = closest(event.target, '[data-map-jump]');
  if (jump) {
    const section = /** @type {HTMLElement | null} */ (pageElement.querySelector(`.map-section[data-base-id="${CSS.escape(jump.dataset.mapJump)}"]`));
    if (section) { section.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); section.focus({ preventScroll: true }); }
    return true;
  }
  const more = closest(event.target, '[data-map-more]');
  if (more) {
    STATE.open.add(more.dataset.mapMore);
    const shownBefore = more.closest('.map-children')?.querySelectorAll('.map-child').length || 0;
    redraw(index, pageElement, `.map-section[data-base-id="${CSS.escape(more.dataset.mapMore)}"] .map-grid li:nth-child(${shownBefore + 1}) a`);
    return true;
  }
  const change = filterClick(event);
  if (!change) return !!closest(event.target, '.map-filters');
  Object.assign(STATE.filter, change);
  redraw(index, pageElement, `#mapFilter-${Object.keys(change).length > 1 ? 'kind' : Object.keys(change)[0]}`);
  return true;
}
