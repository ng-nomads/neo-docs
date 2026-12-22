// @ts-check
/*
 * Loads the guides when a view needs them. Two kinds of file, both classic scripts from the same
 * site (`script-src 'self'`), never a <script> tag in index.html:
 * - the index (window.NEO_GUIDES: titles, groups, summaries, headings; about 70 kB for 44 guides):
 *   the Guides menu, a guide route and the search load it. Its URL is in
 *   `<meta name="neo-data-guides">` in a static build, else `data/guides.js` (dev);
 * - one page (window.NEO_GUIDE_PAGES[slug]: the HTML) when the reader opens it. The build index
 *   has the hashed page URLs (`pageUrls`); dev uses `data/guides/<slug>.js`.
 * `library.json` `stats.guides` says how many there are, so the header knows without a load.
 * More than one library (docs/MULTI-LIBRARY.md 3.3): the site pages show the workspace guides
 * (site.json `guides.file`), a library page the guides of its library (`files.guides`). Each source
 * keeps its own index and pages here, so two `readme` guides never mix.
 */
import { isMultiLibrary } from '../core/site-scope.js';
import { LOAD, addScript, indexUrl } from './loading/load-state.js';

export { guideCount } from './loading/load-state.js';

/** @typedef {{ depth: number, text: string, id: string }} GuideHeading */
/**
 * @typedef {{ slug: string, file: string, title: string, group: string[], summary: string, words: number,
 *   headings: GuideHeading[], hasMermaid: boolean }} Guide
 */
/** @typedef {{ count: number, groups: { path: string[], slugs: string[] }[], guides: Guide[], pageUrls?: Record<string, string> }} GuideIndex */

/**
 * The index when it is loaded, else null. It does not start a load.
 *
 * @returns {GuideIndex | null}
 */
export function loadedGuides() {
  const url = indexUrl();
  if (!LOAD.indexes.has(url) && !isMultiLibrary() && window.NEO_GUIDES) LOAD.indexes.set(url, window.NEO_GUIDES);
  return LOAD.indexes.get(url) || null;
}

/**
 * Loads the index. A second call gets the same promise; after an error the next call tries again.
 *
 * @returns {Promise<GuideIndex>}
 */
export function loadGuides() {
  const url = indexUrl();
  if (loadedGuides()) return Promise.resolve(/** @type {GuideIndex} */ (LOAD.indexes.get(url)));
  if (LOAD.loading.has(url)) return /** @type {Promise<GuideIndex>} */ (LOAD.loading.get(url));
  if (!url) return Promise.reject(new Error('This library has no guides.'));
  delete window.NEO_GUIDES;
  const loading = addScript(url).then(() => {
    if (!window.NEO_GUIDES) throw new Error('The guides file has no guides in it.');
    LOAD.indexes.set(url, window.NEO_GUIDES);
    return window.NEO_GUIDES;
  }).finally(() => { LOAD.loading.delete(url); });
  LOAD.loading.set(url, loading);
  return loading;
}

/**
 * The HTML of a page when it is loaded, else null.
 *
 * @param {string} slug
 * @returns {string | null}
 */
export function loadedPage(slug) {
  const key = `${indexUrl()}#${slug}`;
  const pages = window.NEO_GUIDE_PAGES || {};
  if (!LOAD.pages.has(key) && !isMultiLibrary() && Object.prototype.hasOwnProperty.call(pages, slug)) LOAD.pages.set(key, pages[slug].html);
  return LOAD.pages.has(key) ? /** @type {string} */ (LOAD.pages.get(key)) : null;
}

/**
 * Loads one page. The index must be loaded.
 *
 * @param {string} slug
 * @returns {Promise<string>} The HTML.
 */
export async function loadPage(slug) {
  const index = await loadGuides();
  const url = indexUrl();
  if (loadedPage(slug) === null) {
    if (window.NEO_GUIDE_PAGES) delete window.NEO_GUIDE_PAGES[slug];
    await addScript((index.pageUrls && index.pageUrls[slug]) || `${url.replace(/\.js(\?.*)?$/, '')}/${slug}.js`);
    const page = (window.NEO_GUIDE_PAGES || {})[slug];
    if (page) LOAD.pages.set(`${url}#${slug}`, page.html);
  }
  const html = loadedPage(slug);
  if (html === null) throw new Error(`The guide “${slug}” did not load.`);
  return html;
}

/**
 * Dev reload: forgets the loaded index and pages, so the next view loads the new files.
 *
 * @returns {void}
 */
export function forgetGuides() {
  LOAD.indexes.clear();
  LOAD.pages.clear();
  LOAD.version = Date.now();
  delete window.NEO_GUIDES;
  delete window.NEO_GUIDE_PAGES;
}
