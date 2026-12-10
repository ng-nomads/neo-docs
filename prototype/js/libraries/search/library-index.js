// @ts-check
/*
 * The small search index of each library (data/libraries/<slug>/search.js, docs/MULTI-LIBRARY.md 7.3).
 * The search of the library on screen uses its full data; the index of another library loads only
 * when the reader adds it in the Library filter, or when an old link must find its library.
 */
import { dataUrl, libraryRecord, otherLibraryHref } from '../../core/site-scope.js';
import { loadScript } from '../boot/load-script.js';

const ENTRIES = /** @type {Map<string, Entry[]>} */ (new Map());

/**
 * The search records of a library when its index is loaded, else null.
 *
 * @param {string} slug
 * @returns {SearchRecord[] | null}
 */
export const loadedRecords = (slug) => (window.NEO_SEARCH && window.NEO_SEARCH[slug]) || null;

/**
 * Loads the index of a library. Resolves with its records.
 *
 * @param {string} slug
 * @returns {Promise<SearchRecord[]>}
 */
export async function loadLibraryIndex(slug) {
  if (loadedRecords(slug)) return /** @type {SearchRecord[]} */ (loadedRecords(slug));
  const record = libraryRecord(slug);
  if (!record || !record.files.search) throw new Error(`The library “${slug}” has no search index.`);
  await loadScript(dataUrl(record.files.search));
  const records = loadedRecords(slug);
  if (!records) throw new Error(`The search index of “${slug}” is empty.`);
  return records;
}

/**
 * A search record as a search entry: a link to its page in its library.
 *
 * @param {SearchRecord} record
 * @param {string} slug
 * @returns {Entry}
 */
const toEntry = (record, slug) => ({
  ...record, name: record.title || record.className, inputs: [], outputs: [], slots: [],
  library: slug, href: otherLibraryHref(slug, `#/${record.id}/overview`),
});

/**
 * The search entries of another library: empty until its index is loaded.
 *
 * @param {string} slug
 * @returns {Entry[]}
 */
export function libraryEntries(slug) {
  const records = loadedRecords(slug);
  if (!records) return [];
  if (!ENTRIES.has(slug)) ENTRIES.set(slug, records.map((record) => toEntry(record, slug)));
  return /** @type {Entry[]} */ (ENTRIES.get(slug));
}
