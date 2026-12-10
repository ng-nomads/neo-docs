/**
 * The library of this frame, in a preview of more than one library (docs/MULTI-LIBRARY.md 6.2).
 * The shell opens `preview/index.html?lib=<slug>&entry=<class name or local id>`. With no `lib`, the
 * slug of a site id (`?entry=ui-core/acme-button`) is used, else the default library (the first one).
 * Only the generated files of a multi-library preview import this file (preview/tools/profiles/), so a
 * one-library preview does not change.
 */

/** The query values that can hold a site id `<slug>/<local id>`. */
const SITE_ID_KEYS = ['entry', 'example', 'variants'];

/** The slug in a site id, or '' when the value has no `/`. */
function slugOfSiteId(value: string | null): string {
  if (!value || !value.includes('/')) return '';
  return value.slice(0, value.indexOf('/'));
}

/**
 * @param slugs    the libraries of this preview build, the default library first
 * @param search   the query of the frame URL (default: location.search)
 * @returns the slug of the library that this frame shows
 */
export function currentLibrary(slugs: readonly string[], search: string = location.search): string {
  const params = new URLSearchParams(search);
  const named = params.get('lib') ?? SITE_ID_KEYS.map((key) => slugOfSiteId(params.get(key))).find(Boolean) ?? '';
  return slugs.includes(named) ? named : slugs[0];
}

/**
 * The value of the current library in a value-per-library record.
 * @param values   slug -> value
 * @param slug     the current library
 * @param fallback the value when the library has none
 */
export function valueOfLibrary<T>(values: Readonly<Record<string, T>>, slug: string, fallback: T): T {
  return Object.prototype.hasOwnProperty.call(values, slug) ? values[slug] : fallback;
}
