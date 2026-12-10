// @ts-check
/*
 * The site and the library on screen (docs/MULTI-LIBRARY.md 4.3, 7). A site with more than one
 * library has `window.NEO_SITE` (data/site.js); the shell loads one library at a time
 * (libraries/boot/boot-library.js), and its pages have the address prefix `#/<slug>`. With one
 * library there is no NEO_SITE: every function here gives today's values (no prefix).
 * Each value is read when it is asked for: the dev modules can load before the library is there.
 * No DOM; `location` only in the functions that read the address.
 */
import { libraryHash, readSiteHash, stripLibrary } from '../libraries/site/site-routes.js';

const root = /** @type {any} */ (globalThis);

/**
 * The site index, or null for a site with one library.
 *
 * @returns {SiteIndex | null}
 */
export const siteIndex = () => (root.NEO_SITE && root.NEO_SITE.libraries && root.NEO_SITE.libraries.length > 1 ? root.NEO_SITE : null);

/**
 * Tells if the site has more than one library.
 *
 * @returns {boolean}
 */
export const isMultiLibrary = () => siteIndex() !== null;

/**
 * The libraries of the site, in site order (the first is the default one). Empty with one library.
 *
 * @returns {SiteLibrary[]}
 */
export const siteLibraries = () => (siteIndex() ? siteIndex().libraries : []);

/**
 * The slugs of the site, in site order.
 *
 * @returns {string[]}
 */
export const siteSlugs = () => siteLibraries().map((library) => library.slug);

/**
 * The record of a library in the site index, or undefined.
 *
 * @param {string} slug
 * @returns {SiteLibrary | undefined}
 */
export const libraryRecord = (slug) => siteLibraries().find((library) => library.slug === slug);

/**
 * The slug of the library on screen ('' with one library).
 *
 * @returns {string}
 */
export const loadedSlug = () => (isMultiLibrary() && root.NEO_LIBRARY && root.NEO_LIBRARY.library ? root.NEO_LIBRARY.library.slug : '');

/**
 * The `&lib=<slug>` part of a preview frame address on a site with more than one library, else ''.
 * The preview app uses it to load the components of that library (preview/src/libraries).
 *
 * @returns {string}
 */
export const libraryQuery = () => (loadedSlug() ? `&lib=${encodeURIComponent(loadedSlug())}` : '');

/**
 * The title of a library: the config title, else the package name.
 *
 * @param {string} slug
 * @returns {string}
 */
export const libraryTitle = (slug) => { const record = libraryRecord(slug); return record ? record.title || record.name : slug; };

/**
 * The URL of a data file of the site index (`libraries/ui-core/library.js`). A build may give a
 * path under `assets/` (hashed); any other path is in the data folder.
 *
 * @param {string} file
 * @returns {string}
 */
export const dataUrl = (file) => (/^(assets\/|\/|https?:)/.test(file) ? file : `data/${file}`);

/**
 * The route of the address on a site with more than one library, else null.
 *
 * @param {string} [hash]
 * @returns {import('../libraries/site/site-routes.js').SiteRoute | null}
 */
export const siteRoute = (hash = location.hash) => (isMultiLibrary() ? readSiteHash(hash, siteSlugs()) : null);

/**
 * Tells if the address is a page of the whole site: the libraries home, the all-libraries
 * dashboard or a workspace guide. Never with one library.
 *
 * @param {string} [hash]
 * @returns {boolean}
 */
export function isSitePage(hash = location.hash) {
  const route = siteRoute(hash);
  return !!route && route.scope === 'site';
}

/**
 * The address with the library prefix removed: what the views of one library read.
 * With one library, and on a site page, it is the address itself.
 *
 * @param {string} [hash]
 * @returns {string}
 */
export const localHash = (hash = location.hash) => (loadedSlug() ? stripLibrary(hash, loadedSlug()) : hash);

/**
 * The address of a page of the library on screen: `#/acme-button/overview` -> `#/ui-core/acme-button/overview`.
 * With one library it is the local address itself.
 *
 * @param {string} local
 * @returns {string}
 */
export const libraryHref = (local) => (loadedSlug() ? libraryHash(loadedSlug(), local) : local);

/**
 * The address of a page of another library (or of this one).
 *
 * @param {string} slug
 * @param {string} local
 * @returns {string}
 */
export const otherLibraryHref = (slug, local) => (isMultiLibrary() && slug ? libraryHash(slug, local) : local);

/**
 * The data script of the library on screen: `data/library.js` on a site with one library, else the
 * library file of the site index (dev reload, docs/MULTI-LIBRARY.md 7).
 *
 * @returns {string}
 */
export const libraryDataUrl = () => {
  const record = libraryRecord(loadedSlug());
  return record ? dataUrl(record.files.library) : 'data/library.js';
};
