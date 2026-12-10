// @ts-check
/*
 * The guides in the search: kind "guide" ("Guides" in the Kind filter). Each guide is an entry, and
 * with a query each heading (H2, H3) of a guide is one too, so "release" finds the heading
 * "Release steps" and opens the guide at it. The search loads the guide index (about 70 kB, no
 * page HTML) when it opens, so the guides are there by the first key press (guide-load.js).
 */
import { guideCount, loadedGuides, loadGuides } from '../guides/guide-load.js';
import { guideHref } from '../guides/guide-model.js';

/** @typedef {import('../guides/guide-load.js').Guide} Guide */

const CACHE = { index: /** @type {object | null} */ (null), guides: /** @type {Entry[]} */ ([]), headings: /** @type {Entry[]} */ ([]) };

/**
 * A search entry with no component fields.
 *
 * @param {string} id
 * @param {string} title
 * @param {string[]} groupPath
 * @param {string} href
 * @returns {Entry}
 */
function searchEntry(id, title, groupPath, href) {
  return {
    id, name: title, className: '', title, kind: 'guide', isPublic: true, deprecated: false, selector: '',
    category: '', groupPath, href, inputs: [], outputs: [], slots: [],
  };
}

/**
 * The entry of a guide, and one per heading.
 *
 * @param {Guide} guide
 * @returns {{ guide: Entry, headings: Entry[] }}
 */
function entriesOf(guide) {
  return {
    guide: searchEntry(`guide:${guide.slug}`, guide.title, ['Guides', ...guide.group], guideHref(guide.slug)),
    headings: guide.headings.filter((heading) => heading.depth <= 3)
      .map((heading) => searchEntry(`guide:${guide.slug}#${heading.id}`, heading.text, [guide.title], guideHref(guide.slug, heading.id))),
  };
}

/**
 * The guide entries of the search. With a query, the headings too. Empty until the index loads.
 *
 * @param {string} query
 * @returns {Entry[]}
 */
export function guideEntries(query) {
  const index = loadedGuides();
  if (!index) return [];
  if (CACHE.index !== index) {
    const all = index.guides.map(entriesOf);
    CACHE.index = index;
    CACHE.guides = all.map((entries) => entries.guide);
    CACHE.headings = all.flatMap((entries) => entries.headings);
  }
  return query ? [...CACHE.guides, ...CACHE.headings] : CACHE.guides;
}

/**
 * Loads the guide index for the search when the site has guides, then calls `onLoaded`.
 *
 * @param {() => void} onLoaded
 * @returns {boolean} True when a load started.
 */
export function loadGuidesForSearch(onLoaded) {
  if (!guideCount() || loadedGuides()) return false;
  loadGuides().then(onLoaded).catch(() => undefined);
  return true;
}
