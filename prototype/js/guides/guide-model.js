// @ts-check
/*
 * The guides as the views see them: addresses, the top groups of the menu, the guides of a group
 * and the neighbours of a guide. The extract sorts the guides and their groups (config `order`,
 * README first, then A to Z), so here the order of the index is the order of the site. No DOM.
 */

/** @typedef {import('./guide-load.js').Guide} Guide */
/** @typedef {import('./guide-load.js').GuideIndex} GuideIndex */
/** @typedef {{ path: string[], slugs: string[] }} GuideGroup */
/** @typedef {{ label: string, count: number, groups: GuideGroup[] }} TopGroup */

import { isMultiLibrary, isSitePage, libraryHref } from '../core/site-scope.js';

/** The route of the guides index; a guide is `#/guides/<slug>` (the local address, docs/MULTI-LIBRARY.md 4.3). */
export const GUIDES_HASH = '#/guides';

/**
 * The address of the guides index on screen: the workspace guides on a site page, else the guides
 * of the library on screen (`#/ui-core/guides`). With one library it is `#/guides`.
 *
 * @returns {string}
 */
export const guidesHash = () => (isMultiLibrary() && !isSitePage() ? libraryHref(GUIDES_HASH) : GUIDES_HASH);

/**
 * The address of a guide, and of a heading in it.
 *
 * @param {string} slug
 * @param {string} [headingId]
 * @returns {string}
 */
export const guideHref = (slug, headingId) => `${guidesHash()}/${slug}${headingId ? `?at=${encodeURIComponent(headingId)}` : ''}`;

/**
 * The address of a group on the guides index.
 *
 * @param {string[]} path
 * @returns {string}
 */
export const groupHref = (path) => `${guidesHash()}?group=${encodeURIComponent(path.join('/'))}`;

/**
 * The id of the section of a group on the guides index.
 *
 * @param {string[]} path
 * @returns {string}
 */
export const groupSectionId = (path) => `guide-group-${path.join('-').toLowerCase().replace(/[^a-z0-9-]+/g, '-')}`;

/**
 * The group path as one line: "Docs / ADR".
 *
 * @param {string[]} path
 * @returns {string}
 */
export const groupLine = (path) => path.join(' / ');

const SLUG_MAPS = new WeakMap();

/**
 * The guide of a slug, or undefined.
 *
 * @param {GuideIndex} index
 * @param {string} slug
 * @returns {Guide | undefined}
 */
export function guideOf(index, slug) {
  if (!SLUG_MAPS.has(index)) SLUG_MAPS.set(index, new Map(index.guides.map((guide) => [guide.slug, guide])));
  return SLUG_MAPS.get(index).get(slug);
}

/**
 * The top groups in site order, each with its groups (its own guides first, then its sub-groups).
 *
 * @param {GuideIndex} index
 * @returns {TopGroup[]}
 */
export function topGroups(index) {
  /** @type {TopGroup[]} */
  const tops = [];
  index.groups.forEach((group) => {
    let top = tops.find((candidate) => candidate.label === group.path[0]);
    if (!top) {
      top = { label: group.path[0], count: 0, groups: [] };
      tops.push(top);
    }
    top.groups.push(group);
    top.count += group.slugs.length;
  });
  return tops;
}

/**
 * The guides of the same group as a guide, in site order (the guide itself is in the list).
 *
 * @param {GuideIndex} index
 * @param {Guide} guide
 * @returns {Guide[]}
 */
export function siblingsOf(index, guide) {
  const key = guide.group.join('/');
  const group = index.groups.find((candidate) => candidate.path.join('/') === key);
  return group ? /** @type {Guide[]} */ (group.slugs.map((slug) => guideOf(index, slug)).filter(Boolean)) : [guide];
}

/**
 * The previous and the next guide in the group of a guide (null at the ends).
 *
 * @param {GuideIndex} index
 * @param {Guide} guide
 * @returns {{ previous: Guide | null, next: Guide | null }}
 */
export function neighboursOf(index, guide) {
  const siblings = siblingsOf(index, guide);
  const position = siblings.indexOf(guide);
  return { previous: siblings[position - 1] || null, next: siblings[position + 1] || null };
}

/**
 * Minutes to read, at 220 words a minute, at least 1.
 *
 * @param {Guide} guide
 * @returns {number}
 */
export const readingMinutes = (guide) => Math.max(1, Math.round(guide.words / 220));

/**
 * The route of the address: the index, a guide (with an optional heading), or not a guides route.
 *
 * @param {string} hash
 * @returns {{ view: 'index' | 'page', slug: string, headingId: string, group: string } | null}
 */
export function readGuideHash(hash) {
  if (hash !== GUIDES_HASH && !hash.startsWith(`${GUIDES_HASH}/`) && !hash.startsWith(`${GUIDES_HASH}?`)) return null;
  const [route, query = ''] = hash.slice(GUIDES_HASH.length).split('?');
  const slug = decodeURIComponent(route.replace(/^\/+|\/+$/g, ''));
  const params = new URLSearchParams(query);
  return { view: slug ? 'page' : 'index', slug, headingId: params.get('at') || '', group: params.get('group') || '' };
}
