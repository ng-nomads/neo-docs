// @ts-check
/*
 * The two search filters of docs/MULTI-LIBRARY.md 7.3:
 * - Library (first, only with more than one library): "All libraries", then each library. Default:
 *   the library on screen (search-scope.js). The index of another library loads when it is checked.
 * - Entry point: only when the results of a library come from more than one entry point
 *   (`@ng-nomads/ui-core`, `@ng-nomads/ui-core/icons`). Also on a site with one library (the trial `/icons`).
 * The search (search/search.js) asks `scopeEntries()` for what to search.
 */
import { isMultiLibrary, libraryTitle, loadedSlug, siteLibraries, siteSlugs } from '../../core/site-scope.js';
import { libraryEntries, loadedRecords, loadLibraryIndex } from './library-index.js';
import { ALL_LIBRARIES, entryPointOptions, scopeSlugs, shownValues, toggleLibrary } from './search-scope.js';

/** The entries of the last search, before the filters: the Entry point options come from them. */
const SCOPE = { entries: /** @type {Entry[]} */ ([]), chosen: /** @type {Set<string>} */ (new Set()) };

/**
 * The libraries the search covers now.
 *
 * @returns {string[]}
 */
export const searchSlugs = () => (isMultiLibrary() ? scopeSlugs(SCOPE.chosen, loadedSlug(), siteSlugs()) : []);

/**
 * The entries to search: the given entries of the library on screen, and the entries of every other
 * library whose index is loaded (the Library filter then keeps the libraries in scope, and counts
 * the others). Starts the load of an index in scope that is not there; `onLoaded` draws again.
 *
 * @param {Entry[]} ownEntries
 * @param {() => void} onLoaded
 * @returns {{ entries: Entry[], isLoading: boolean }}
 */
export function scopeEntries(ownEntries, onLoaded) {
  if (!isMultiLibrary()) return { entries: ownEntries, isLoading: false };
  const missing = searchSlugs().filter((slug) => slug !== loadedSlug() && !loadedRecords(slug));
  missing.forEach((slug) => loadLibraryIndex(slug).then(onLoaded, onLoaded));
  const own = ownEntries.map((entry) => (entry.library ? entry : { ...entry, library: loadedSlug() }));
  const others = siteSlugs().filter((slug) => slug !== loadedSlug()).flatMap(libraryEntries);
  return { entries: [...own, ...others], isLoading: missing.length > 0 };
}

/**
 * Keeps the entries of the last search (before the filters), for the Entry point options.
 *
 * @param {Entry[]} entries
 * @returns {void}
 */
export function keepSearchEntries(entries) {
  SCOPE.entries = entries;
}

/** The count of a library before its index is loaded: its docs entries (site.json); for "All libraries" the sum. */
function pendingLibraryCount(value) {
  if (value === ALL_LIBRARIES) return siteSlugs().reduce((sum, slug) => sum + pendingLibraryCount(slug), 0);
  if (loadedRecords(value) || value === loadedSlug()) return 0;
  const record = siteLibraries().find((library) => library.slug === value);
  return record ? record.stats.components + record.stats.directives : 0;
}

/**
 * The Library filter.
 *
 * @returns {import('../../search/facets/search-facets.js').Facet}
 */
export const libraryFacet = () => ({
  id: 'library', label: 'Library',
  options: () => (isMultiLibrary() ? [{ value: ALL_LIBRARIES, label: 'All libraries' }, ...siteSlugs().map((slug) => ({ value: slug, label: libraryTitle(slug) }))] : []),
  test: (entry, value) => value === ALL_LIBRARIES || (entry.library || loadedSlug()) === value,
  extraCount: pendingLibraryCount,
  isShown: () => isMultiLibrary(),
  shownValues: (chosen) => (isMultiLibrary() ? shownValues(chosen, loadedSlug()) : chosen),
  toggle: (chosen, value) => toggleLibrary(chosen, value, loadedSlug()),
  bindChosen: (chosen) => { SCOPE.chosen = chosen; },
});

/**
 * The Entry point filter.
 *
 * @returns {import('../../search/facets/search-facets.js').Facet}
 */
export const entryPointFacet = () => ({
  id: 'entry', label: 'Entry point',
  options: () => entryPointOptions(SCOPE.entries, loadedSlug()).map((path) => ({ value: path, label: path })),
  test: (entry, value) => entry.importFrom === value,
});
