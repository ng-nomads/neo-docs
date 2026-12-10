// @ts-check
/*
 * The addresses of a site with more than one library (docs/MULTI-LIBRARY.md 4.3). No DOM, no window.
 *   #/                         the libraries home            (site page)
 *   #/dashboard                the all-libraries dashboard    (site page)
 *   #/guides, #/guides/<slug>  the workspace guides           (site page)
 *   #/bundle                   the Bundle page               (site page; a library slug `bundle` wins)
 *   #/<slug>                   the home of one library
 *   #/<slug>/<local address>   a page of one library: <id>/overview, examples/<id>, guides/..., dashboard/...
 * Any other address is an old link from the time of one library (`#/<id>/overview`): the shell finds
 * the library that has the id. With one library the shell uses no prefix and none of this runs.
 */

/** @typedef {{ scope: 'site', page: 'home' | 'dashboard' | 'guides' | 'bundle' }} SitePage */
/** @typedef {{ scope: 'library', slug: string, local: string }} LibraryPage */
/** @typedef {{ scope: 'old', local: string }} OldLink */
/** @typedef {SitePage | LibraryPage | OldLink} SiteRoute */

/** The first part of the path, the rest of the path and the query: "#/a/b?x=1" -> ['a', '/b', '?x=1']. */
function partsOf(hash) {
  const text = hash.replace(/^#/, '');
  const [path, ...query] = text.split('?');
  const [, first = '', rest = ''] = path.match(/^\/?([^/]*)(.*)$/) || [];
  return { first: decodeURIComponent(first), rest, query: query.length ? `?${query.join('?')}` : '' };
}

/**
 * The route of an address.
 *
 * @param {string} hash `location.hash`.
 * @param {string[]} slugs The library slugs of the site.
 * @returns {SiteRoute}
 */
export function readSiteHash(hash, slugs) {
  const { first, rest, query } = partsOf(hash);
  if (!first) return { scope: 'site', page: 'home' };
  if (first === 'dashboard' && !rest.replace(/\/$/, '')) return { scope: 'site', page: 'dashboard' };
  if (first === 'guides') return { scope: 'site', page: 'guides' };
  if (first === 'bundle' && !slugs.includes('bundle')) return { scope: 'site', page: 'bundle' };
  if (slugs.includes(first)) return { scope: 'library', slug: first, local: `#${rest || '/'}${query}` };
  return { scope: 'old', local: hash.startsWith('#') ? hash : `#${hash}` };
}

/**
 * The address of a page of one library: the slug before the local address.
 *
 * @param {string} slug
 * @param {string} local A local address such as `#/nn-button/overview`, or '' for the library home.
 * @returns {string}
 */
export function libraryHash(slug, local) {
  const path = local.replace(/^#/, '');
  return path && path !== '/' ? `#/${slug}${path.startsWith('/') ? '' : '/'}${path}` : `#/${slug}`;
}

/**
 * The local address of a library address: `#/ui-core/nn-button/overview` -> `#/nn-button/overview`.
 * An address of another library or of the site is given back as it is.
 *
 * @param {string} hash
 * @param {string} slug The library on screen.
 * @returns {string}
 */
export function stripLibrary(hash, slug) {
  const base = `#/${slug}`;
  if (hash === base || hash === `${base}/`) return '#/';
  if (hash.startsWith(`${base}/`) || hash.startsWith(`${base}?`)) return `#${hash.slice(base.length)}`;
  return hash;
}

/**
 * What an old link names: a docs entry (by id), or a page that every library has (the dashboard,
 * a pattern page): then the default library opens.
 *
 * @param {string} local An address with no library: `#/nn-button/overview`, `#/dashboard/item/component:nn-button`.
 * @returns {{ entryId: string } | { entryId: null }}
 */
export function oldLinkTarget(local) {
  const { first, rest } = partsOf(local);
  if (first === 'examples') return { entryId: null };
  if (first === 'dashboard') {
    const itemMatch = rest.match(/^\/item\/([^/?]+)/);
    return { entryId: itemMatch ? decodeURIComponent(itemMatch[1]).split(':').pop() || null : null };
  }
  return { entryId: first || null };
}

/**
 * The libraries that have an entry: the slugs, in site order.
 *
 * @param {string} entryId
 * @param {Record<string, { id: string }[]>} recordsBySlug The search records of each library.
 * @param {string[]} slugs In site order.
 * @returns {string[]}
 */
export function librariesWith(entryId, recordsBySlug, slugs) {
  return slugs.filter((slug) => (recordsBySlug[slug] || []).some((record) => record.id === entryId));
}

/**
 * The slug of a site id (`ui-core/component:nn-button`), or '' for a local id or a package node.
 *
 * @param {string} id
 * @param {string[]} slugs
 * @returns {string}
 */
export function slugOfSiteId(id, slugs) {
  const at = id.indexOf('/');
  if (at < 1 || id.startsWith('external:')) return '';
  const slug = id.slice(0, at);
  return slugs.includes(slug) ? slug : '';
}

/**
 * The library to load for a route: the library of a library page; for a site page the last library
 * of the tab, else the default one (the first). Null for an old link: the search indexes decide.
 *
 * @param {SiteRoute} route
 * @param {string} last The last library of the tab, or ''.
 * @param {string[]} slugs In site order; the first is the default library.
 * @returns {string | null}
 */
export function libraryForRoute(route, last, slugs) {
  if (route.scope === 'library') return route.slug;
  if (route.scope === 'old') return null;
  return slugs.includes(last) ? last : slugs[0];
}
