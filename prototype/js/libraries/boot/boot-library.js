// @ts-check
/*
 * The start of a site with more than one library (docs/MULTI-LIBRARY.md 7, 13). index.html loads
 * data/library.js; on such a site that file is the site index (window.NEO_SITE), not a library.
 * Before the shell starts, this module loads the one library that the address needs
 * (data/libraries/<slug>/library.js) and makes it the library on screen. The other libraries load
 * only when the reader opens one: a page of another library loads the page again with that library.
 * The site pages (libraries home, all-libraries dashboard, workspace guides) keep the last library
 * of this tab, else the default one (the first). With one library this module does nothing.
 */
import { LIB, BY_ID, useLibrary } from '../../core/library-state.js';
import { SITE } from '../../core/site-config.js';
import { dataUrl, libraryRecord, loadedSlug, siteRoute, siteSlugs } from '../../core/site-scope.js';
import { libraryForRoute, libraryHash } from '../site/site-routes.js';
import { loadScript } from './load-script.js';
import { chooserFor, keepOldLink, resolveOldLink } from './old-links.js';

const LAST_LIBRARY = 'neo-library';

/** Session storage can be off (privacy settings): then the default library is used. */
function lastLibrary() {
  try { return sessionStorage.getItem(LAST_LIBRARY) || ''; } catch { return ''; }
}

function keepLastLibrary(slug) {
  try { sessionStorage.setItem(LAST_LIBRARY, slug); } catch { /* not kept: the default library opens next time */ }
}

/** The library for the site pages: the last one of this tab, else the default one. */
const siteLibrary = () => libraryForRoute({ scope: 'site', page: 'home' }, lastLibrary(), siteSlugs());

/**
 * The library that the address needs. An old link with one library gets its new address here.
 *
 * @returns {Promise<string>}
 */
async function wantedSlug() {
  const route = siteRoute();
  const slug = route ? libraryForRoute(route, lastLibrary(), siteSlugs()) : siteLibrary();
  if (slug || !route || route.scope !== 'old') return slug || siteLibrary();
  const result = await resolveOldLink(route.local);
  if (result.slugs.length === 1) {
    history.replaceState(null, '', libraryHash(result.slugs[0], route.local));
    return result.slugs[0];
  }
  keepOldLink(result, location.hash);
  return siteLibrary();
}

/** The library values that site-config.js holds for one library: the selector prefix and the start page. */
function useLibraryValues(slug) {
  const record = libraryRecord(slug);
  SITE.selectorPrefix = record && record.selectorPrefix ? `${record.selectorPrefix.replace(/-$/, '')}-` : '';
  if (!BY_ID.has(SITE.defaultId) && LIB.entries.length) SITE.defaultId = LIB.entries[0].id;
}

/**
 * Loads one library and makes it the library on screen.
 *
 * @param {string} slug
 * @returns {Promise<void>}
 */
async function openLibrary(slug) {
  const record = libraryRecord(slug);
  if (!window.NEO_LIBRARY || !window.NEO_LIBRARY.library || window.NEO_LIBRARY.library.slug !== slug) {
    await loadScript(dataUrl(record.files.library));
  }
  useLibrary(window.NEO_LIBRARY);
  useLibraryValues(slug);
  keepLastLibrary(slug);
}

async function bootSite() {
  if (!window.NEO_SITE) await loadScript('data/site.js');
  if (siteSlugs().length < 2) { if (window.NEO_LIBRARY) useLibrary(window.NEO_LIBRARY); return; }
  await openLibrary(await wantedSlug());
}

/**
 * Starts the load of the library of the address. Null with one library: the shell starts at once.
 *
 * @returns {Promise<void> | null}
 */
export function bootLibrary() {
  const isSite = !!window.NEO_SITE || !!(window.NEO_LIBRARY && window.NEO_LIBRARY.library);
  return isSite ? bootSite().catch(showBootError) : null;
}

/** The library data did not load: one sentence on the page, and the shell does not start. */
function showBootError(error) {
  const page = document.getElementById('page');
  if (page) {
    page.innerHTML = '<div class="dash-error card" role="alert"><span class="ms" aria-hidden="true">error</span><div><p><strong>The library data did not load.</strong></p><p></p><p>Run <code>neo-docs dev</code> or <code>neo-docs build</code> again, then load the page again.</p></div></div>';
    page.querySelectorAll('p')[1].textContent = error.message;
  }
  throw error;
}

/**
 * Tells if the address needs another library than the one on screen (then the page loads again).
 *
 * @returns {boolean}
 */
export function needsOtherLibrary() {
  const route = siteRoute();
  if (!route || route.scope === 'site') return false;
  if (route.scope === 'old') return !chooserFor();
  return route.slug !== loadedSlug();
}
