// @ts-check
/*
 * The filter row of the library map: two menu buttons, "Kind" and "Access", in the look of the
 * search filters (css/search/facets.css). Each menu has one choice ("All kinds", "Component", ...)
 * with the number of matching children. Enter, Space or a click picks; Esc closes.
 */
import { $, closest, esc } from '../../core/dom.js';
import { kindNames, sortKinds } from '../../core/entry-kinds.js';
import { closePopup, isPopupOpen, showPopup } from '../../core/popup/popup.js';
import { flattenSections, matchesFilter } from './map-model.js';

/** @typedef {import('./map-model.js').MapSection} MapSection */
/** @typedef {import('./map-model.js').MapFilter} MapFilter */

const ACCESS = [{ value: 'all', label: 'All' }, { value: 'public', label: 'Public' }, { value: 'internal', label: 'Internal' }];

/** The distinct children of all sections, by id. */
function allChildren(sections) {
  const children = new Map();
  flattenSections(sections).forEach(({ section }) => section.children.forEach((child) => children.set(child.id, child.node)));
  return [...children.values()];
}

/** The options of a menu with their counts under the other filter. */
function optionsOf(name, sections, filter) {
  const nodes = allChildren(sections);
  const count = (change) => nodes.filter((node) => matchesFilter(node, { ...filter, ...change })).length;
  if (name === 'access') return ACCESS.map((option) => ({ ...option, count: count({ access: option.value }) }));
  const kinds = sortKinds([...new Set(nodes.map((node) => node.kind))]);
  return [{ value: 'all', label: 'All kinds', count: count({ kind: 'all' }) }, ...kinds.map((kind) => ({ value: kind, label: kindNames(kind).one, count: count({ kind }) }))];
}

/** One menu button and its menu. */
function menuHtml(name, label, sections, filter) {
  const options = optionsOf(name, sections, filter);
  const current = options.find((option) => option.value === filter[name]) || options[0];
  const isActive = current.value !== 'all';
  const rows = options.map((option) => `<button type="button" role="menuitemradio" class="facet-option" data-option data-map-filter="${name}" data-value="${esc(option.value)}"
    aria-checked="${option.value === current.value}" tabindex="-1"><span class="ms facet-check" aria-hidden="true">${option.value === current.value ? 'radio_button_checked' : 'radio_button_unchecked'}</span>
    <span class="facet-label">${esc(option.label)}</span><span class="facet-count">${option.count}</span></button>`).join('');
  return `<span class="facet"><button type="button" class="facet-btn${isActive ? ' is-active' : ''}" id="mapFilter-${name}" data-map-menu="${name}"
      aria-haspopup="menu" aria-expanded="false" aria-controls="mapMenu-${name}">${esc(label)}${isActive ? `: <b>${esc(current.label)}</b>` : ''}<span class="ms" aria-hidden="true">expand_more</span></button>
    <div class="facet-menu" id="mapMenu-${name}" role="menu" aria-label="${esc(label)}" hidden>${rows}</div></span>`;
}

/**
 * The filter row.
 *
 * @param {MapSection[]} sections All sections, before the filter.
 * @param {MapFilter} filter
 * @returns {string}
 */
export function filtersHtml(sections, filter) {
  const clear = filter.kind !== 'all' || filter.access !== 'all' ? '<button type="button" class="text-btn facet-clear" data-map-clear>Clear filters</button>' : '';
  return `<div class="map-filters" role="group" aria-label="Filters">${menuHtml('kind', 'Kind', sections, filter)}${menuHtml('access', 'Access', sections, filter)}${clear}</div>`;
}

/**
 * Handles a click in the filter row. Returns the filter change, or null.
 *
 * @param {Event} event
 * @returns {Partial<MapFilter> | null}
 */
export function filterClick(event) {
  const opener = closest(event.target, '[data-map-menu]');
  if (opener) {
    if (isPopupOpen(opener)) closePopup();
    else showPopup({ trigger: opener, panel: $(`#mapMenu-${opener.dataset.mapMenu}`) }, 'current');
    return null;
  }
  if (closest(event.target, '[data-map-clear]')) return { kind: 'all', access: 'all' };
  const option = closest(event.target, '[data-map-filter]');
  if (!option) return null;
  closePopup();
  return { [option.dataset.mapFilter]: option.dataset.value };
}
