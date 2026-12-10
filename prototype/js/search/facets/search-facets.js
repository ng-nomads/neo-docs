// @ts-check
/*
 * The filters of the search (facets): library (more than one library), kind, entry point (more than
 * one with results), group, access, status and quality. Values of one
 * facet are joined with OR, facets with AND. "Status" always shows, so a person can check that
 * nothing is deprecated. A new kind from the extractor shows in "Kind" with no change here. No DOM.
 */
import { kindNames, sortKinds } from '../../core/entry-kinds.js';
import { LIB } from '../../core/library-state.js';
import { groupPathOf } from '../../navigation/model/group-path.js';
import { entryGroups } from '../../navigation/model/nav-model.js';
import { inventoryEntries, pendingKindCount, pendingKinds } from '../inventory-search.js';
import { guideEntries } from '../guide-search.js';
import { entryPointFacet, libraryFacet } from '../../libraries/search/library-facets.js';

/** @typedef {{ value: string, label: string }} FacetOption */
/**
 * `pendingCount`: the count of an option before the inventory loads (Kind only). The Library facet
 * (libraries/search/library-facets.js) has a default value: `shownValues` gives the values that
 * apply when none is chosen, `toggle` checks a value, `extraCount` adds the entries of an index that
 * is not loaded yet, `isShown` hides it on a site with one library.
 * @typedef {{ id: string, label: string, options: () => FacetOption[], test: (entry: Entry, value: string) => boolean,
 *   pendingCount?: (value: string) => number, extraCount?: (value: string) => number, isShown?: () => boolean,
 *   shownValues?: (chosen: Set<string>) => Set<string>, toggle?: (chosen: Set<string>, value: string) => void,
 *   bindChosen?: (chosen: Set<string>) => void }} Facet
 */

const LOW_COVERAGE = 80;

const lintErrors = (entry) => (entry.quality && entry.quality.lint ? entry.quality.lint.errors : 0);
const failedTests = (entry) => (entry.quality && entry.quality.tests ? entry.quality.tests.failed : 0);
const lineCoverage = (entry) => (entry.quality && entry.quality.coverage ? entry.quality.coverage.lines : null);

/** The quality states that an entry has. */
const QUALITY_TESTS = {
  'lint-errors': (entry) => lintErrors(entry) > 0,
  'failed-tests': (entry) => failedTests(entry) > 0,
  'low-coverage': (entry) => lineCoverage(entry) !== null && lineCoverage(entry) < LOW_COVERAGE,
  'no-problems': (entry) => !!entry.quality && !lintErrors(entry) && !failedTests(entry),
};

/** @type {Facet[]} */
const FACETS = [
  libraryFacet(),
  {
    id: 'kind', label: 'Kind',
    options: () => sortKinds([...new Set([...LIB.entries, ...inventoryEntries(), ...guideEntries('')].map((entry) => entry.kind).concat(pendingKinds()))])
      .map((kind) => ({ value: kind, label: kindNames(kind).one })),
    test: (entry, value) => entry.kind === value,
    pendingCount: pendingKindCount,
  },
  entryPointFacet(),
  {
    id: 'group', label: 'Group',
    options: () => entryGroups().map((group) => ({ value: group.key, label: group.label })),
    test: (entry, value) => groupPathOf(entry)[0] === value,
  },
  {
    id: 'access', label: 'Access',
    options: () => [{ value: 'public', label: 'Public' }, { value: 'internal', label: 'Internal' }],
    test: (entry, value) => (value === 'public') === !!entry.isPublic,
  },
  {
    id: 'status', label: 'Status',
    options: () => [{ value: 'current', label: 'Current' }, { value: 'deprecated', label: 'Deprecated' }],
    test: (entry, value) => (value === 'deprecated') === !!entry.deprecated,
  },
  {
    id: 'quality', label: 'Quality',
    options: () => [
      { value: 'lint-errors', label: 'Lint errors' },
      { value: 'failed-tests', label: 'Failed tests' },
      { value: 'low-coverage', label: `Line coverage under ${LOW_COVERAGE} %` },
      { value: 'no-problems', label: 'No problems' },
    ],
    test: (entry, value) => QUALITY_TESTS[value](entry),
  },
];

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
