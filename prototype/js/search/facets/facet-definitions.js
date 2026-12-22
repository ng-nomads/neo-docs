// @ts-check
/*
 * The definitions of the search facets: the options of each facet and the test of an entry against
 * one value. The state of the chosen values is in search-facets.js. No DOM.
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
export const FACETS = [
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
