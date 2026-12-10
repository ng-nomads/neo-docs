// @ts-check
/*
 * Which libraries the search covers (owner decision, docs/MULTI-LIBRARY.md 12.1). By default only
 * the library on screen. The Library filter adds other libraries, or "All libraries" (value `*`).
 * An empty filter means the library on screen, so "Clear filters" goes back to the default.
 * No DOM, no window: the rules here have unit tests (search-scope.test.mjs).
 */

/** The value of "All libraries" in the Library filter. */
export const ALL_LIBRARIES = '*';

/**
 * The libraries that the search covers.
 *
 * @param {Set<string>} chosen The chosen values of the Library filter.
 * @param {string} current The library on screen.
 * @param {string[]} slugs Every library, in site order.
 * @returns {string[]}
 */
export function scopeSlugs(chosen, current, slugs) {
  if (!chosen.size) return [current];
  if (chosen.has(ALL_LIBRARIES)) return [...slugs];
  return slugs.filter((slug) => chosen.has(slug));
}

/**
 * The values that show as checked: the chosen ones, or the library on screen when none is chosen.
 *
 * @param {Set<string>} chosen
 * @param {string} current
 * @returns {Set<string>}
 */
export const shownValues = (chosen, current) => (chosen.size ? chosen : new Set([current]));

/**
 * Checks or unchecks one value. "All libraries" and a named library exclude each other. When the
 * result is the library on screen alone, the filter is empty again (the default).
 *
 * @param {Set<string>} chosen Changed in place.
 * @param {string} value
 * @param {string} current
 * @returns {void}
 */
export function toggleLibrary(chosen, value, current) {
  const next = new Set(shownValues(chosen, current));
  if (next.has(value)) next.delete(value);
  else if (value === ALL_LIBRARIES) { next.clear(); next.add(value); } else { next.delete(ALL_LIBRARIES); next.add(value); }
  chosen.clear();
  const isDefault = next.size === 1 && next.has(current);
  if (!isDefault) next.forEach((one) => chosen.add(one));
}

/**
 * The entry points that the results of one library come from, when a library has more than one.
 * The Entry point filter shows only then.
 *
 * @param {{ library?: string, importFrom?: string, [field: string]: any }[]} entries
 * @param {string} current The library of an entry with no `library` field.
 * @returns {string[]} Import paths, A to Z.
 */
export function entryPointOptions(entries, current) {
  const byLibrary = new Map();
  entries.forEach((entry) => {
    if (!entry.importFrom) return;
    const slug = entry.library || current;
    byLibrary.set(slug, (byLibrary.get(slug) || new Set()).add(entry.importFrom));
  });
  const isNeeded = [...byLibrary.values()].some((paths) => paths.size > 1);
  return isNeeded ? [...new Set(entries.map((entry) => entry.importFrom).filter(Boolean))].sort() : [];
}
