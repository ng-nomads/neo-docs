// @ts-check
/*
 * The load state of the guides and the low-level steps: the URL of the index, the guide count and
 * the classic script add. The loaders are in guide-load.js.
 */
import { LIB } from '../../core/library-state.js';
import { dataUrl, isMultiLibrary, isSitePage, libraryRecord, loadedSlug, siteIndex } from '../../core/site-scope.js';

/** @typedef {import('../guide-load.js').GuideIndex} GuideIndex */

const DEFAULT_URL = 'data/guides.js';

/**
 * `version`: dev reload adds it to the URLs, so a new file is not taken from the cache.
 * `indexes` and `pages`: per source (the URL of its index file).
 */
export const LOAD = {
  indexes: /** @type {Map<string, GuideIndex>} */ (new Map()),
  pages: /** @type {Map<string, string>} */ (new Map()),
  loading: /** @type {Map<string, Promise<GuideIndex>>} */ (new Map()),
  version: 0,
};

/**
 * The URL of the guide index of the page on screen: the workspace guides on a site page, else the
 * guides of the library on screen.
 *
 * @returns {string}
 */
export function indexUrl() {
  if (isMultiLibrary()) {
    const file = isSitePage() ? siteIndex().guides.file : (libraryRecord(loadedSlug()) || { files: {} }).files.guides;
    return file ? dataUrl(file) : '';
  }
  const meta = /** @type {HTMLMetaElement | null} */ (document.querySelector('meta[name="neo-data-guides"]'));
  return (meta && meta.content) || DEFAULT_URL;
}

/**
 * The number of guides of the page on screen (library.json, or site.json for the workspace), with no load.
 *
 * @returns {number}
 */
export const guideCount = () => (isMultiLibrary() && isSitePage() ? siteIndex().guides.count || 0 : (LIB.stats && LIB.stats.guides) || 0);

/**
 * Adds a classic script and waits for it.
 *
 * @param {string} url
 * @returns {Promise<void>}
 */
export function addScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = LOAD.version ? `${url}${url.includes('?') ? '&' : '?'}v=${LOAD.version}` : url;
    script.async = true;
    script.onload = () => { script.remove(); resolve(); };
    script.onerror = () => { script.remove(); reject(new Error(`The guides file did not load (${url}).`)); };
    document.head.append(script);
  });
}
