// @ts-check
/*
 * The filters of the search (facets): library (more than one library), kind, entry point (more than
 * one with results), group, access, status and quality. Values of one
 * facet are joined with OR, facets with AND. "Status" always shows, so a person can check that
 * nothing is deprecated. A new kind from the extractor shows in "Kind" with no change here. No DOM.
 */
import { LIB } from '../../core/library-state.js';
import { FACETS } from './facet-definitions.js';

/** @typedef {import('./facet-definitions.js').FacetOption} FacetOption */
/** @typedef {import('./facet-definitions.js').Facet} Facet */

/** The chosen values per facet id. */
export const chosen = new Map(FACETS.map((facet) => [facet.id, new Set()]));
FACETS.forEach((facet) => { if (facet.bindChosen) facet.bindChosen(chosen.get(facet.id)); });

/**
 * The values that apply for a facet: the chosen ones, or its default.
 *
 * @param {Facet} facet
 * @returns {Set<string>}
 */
export const appliedValues = (facet) => (facet.shownValues ? facet.shownValues(chosen.get(facet.id)) : chosen.get(facet.id));

/**
 * The facets to show: "Quality" only with quality data, "Kind" and "Group" only with two options or more.
 *
 * @returns {Facet[]}
 */
export function shownFacets() {
  return FACETS.filter((facet) => {
    if (facet.isShown) return facet.isShown();
    if (facet.id === 'quality') return LIB.entries.some((entry) => entry.quality);
    return facet.options().length > 1;
  });
}

/**
 * Tells if an entry passes every chosen facet, except one facet (for the counts of that facet).
 *
 * @param {Entry} entry
 * @param {string} [skipId]
 * @returns {boolean}
 */
export function passesFacets(entry, skipId = '') {
  return FACETS.every((facet) => {
    const values = appliedValues(facet);
    return facet.id === skipId || !values.size || [...values].some((value) => facet.test(entry, value));
  });
}

/**
 * The count of entries for each option of a facet, with the other facets applied.
 *
 * @param {Facet} facet
 * @param {Entry[]} entries The entries that match the query.
 * @returns {Map<string, number>}
 */
export function optionCounts(facet, entries) {
  const open = entries.filter((entry) => passesFacets(entry, facet.id));
  const countOf = (value) => open.filter((entry) => facet.test(entry, value)).length + (facet.extraCount ? facet.extraCount(value) : 0)
    || (facet.pendingCount ? facet.pendingCount(value) : 0);
  return new Map(facet.options().map((option) => [option.value, countOf(option.value)]));
}

/**
 * Adds or removes a value of a facet.
 *
 * @param {string} facetId
 * @param {string} value
 * @returns {void}
 */
export function toggleValue(facetId, value) {
  const values = chosen.get(facetId);
  const facet = FACETS.find((one) => one.id === facetId);
  if (facet && facet.toggle) facet.toggle(values, value);
  else if (values.has(value)) values.delete(value); else values.add(value);
}

/**
 * The number of chosen values over all facets.
 *
 * @returns {number}
 */
export const chosenCount = () => [...chosen.values()].reduce((sum, values) => sum + values.size, 0);

/**
 * Removes every chosen value, and sets new ones when given: { group: ['Input'] }.
 *
 * @param {Record<string, string[]>} [start]
 * @returns {void}
 */
export function resetFacets(start = {}) {
  chosen.forEach((values, facetId) => {
    values.clear();
    (start[facetId] || []).forEach((value) => values.add(value));
  });
}
