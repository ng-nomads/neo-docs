// @ts-check
/*
 * Old links: an address with no library (`#/acme-label/overview`) from the time the site had one
 * library (docs/MULTI-LIBRARY.md 4.3). When one library has the id, the shell replaces the address
 * with the address in that library. When more than one has it, the page shows a short chooser
 * (libraries/home/chooser-view.js). When none has it, the chooser says so and links the libraries.
 */
import { siteSlugs } from '../../core/site-scope.js';
import { librariesWith, oldLinkTarget } from '../site/site-routes.js';
import { loadedRecords, loadLibraryIndex } from '../search/library-index.js';

/** @typedef {{ local: string, entryId: string | null, slugs: string[] }} OldLinkResult */

/** The old link on screen when it needs the chooser (set at boot), else null. */
export const OLD_LINK = { result: /** @type {OldLinkResult | null} */ (null), hash: '' };

/**
 * Finds the libraries of an old link. A page that every library has (dashboard list, pattern page)
 * goes to the default library. Loads the small search index of each library.
 *
 * @param {string} local
 * @returns {Promise<OldLinkResult>}
 */
export async function resolveOldLink(local) {
  const slugs = siteSlugs();
  const { entryId } = oldLinkTarget(local);
  if (!entryId) return { local, entryId, slugs: [slugs[0]] };
  await Promise.all(slugs.map((slug) => loadLibraryIndex(slug).catch(() => null)));
  const records = Object.fromEntries(slugs.map((slug) => [slug, loadedRecords(slug) || []]));
  const found = librariesWith(entryId, records, slugs);
  const isDashboardItem = local.startsWith('#/dashboard/item/');
  return { local, entryId, slugs: found.length || !isDashboardItem ? found : [slugs[0]] };
}

/**
 * Keeps an old link that needs the chooser, for the route of the shell.
 *
 * @param {OldLinkResult} result
 * @param {string} hash
 * @returns {void}
 */
export function keepOldLink(result, hash) {
  OLD_LINK.result = result;
  OLD_LINK.hash = hash;
}

/**
 * The old link of the address when the chooser must show, else null.
 *
 * @returns {OldLinkResult | null}
 */
export const chooserFor = () => (OLD_LINK.result && OLD_LINK.hash === location.hash ? OLD_LINK.result : null);
