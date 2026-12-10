// @ts-check
/*
 * The rank of a search hit: an exact name or selector first, then a start of a word, then a part
 * of a name, selector or class, then the letters in order. The "Present" command comes from the
 * word "present" (or its start, from 4 letters) and an optional entry name after it.
 */
import { esc } from '../core/dom.js';
import { BY_ID, displayName, state } from '../core/library-state.js';
import { SITE } from '../core/site-config.js';

/** The selector without the library prefix: "acme-button" -> "button". */
const shortSelector = (selector) => (selector.startsWith(SITE.selectorPrefix) ? selector.slice(SITE.selectorPrefix.length) : selector);

/**
 * The score of an entry for a query: 0 is best, -1 is no match.
 *
 * @param {Entry} entry
 * @param {string} query Lower case, trimmed.
 * @returns {number}
 */
export function scoreEntry(entry, query) {
  const name = displayName(entry).toLowerCase();
  const selector = entry.selector.toLowerCase();
  const className = entry.className.toLowerCase();
  if (name === query || selector === query || selector === SITE.selectorPrefix + query) return 0;
  if (name.startsWith(query) || shortSelector(selector).startsWith(query)) return 1;
  if (name.split(' ').some((word) => word.startsWith(query))) return 2;
  if (name.includes(query) || selector.includes(query) || className.includes(query)) return 3;
  if (query.includes(' ') && className.includes(query.replace(/\s+/g, ''))) return 3;
  let found = 0;
  for (const character of name.replace(/\s/g, '')) if (character === query[found]) found++;
  return found === query.length ? 5 : -1;
}

/**
 * The entries that match a query, best first. An empty query keeps every entry in its order.
 *
 * @param {Entry[]} entries
 * @param {string} query Lower case, trimmed.
 * @returns {Entry[]}
 */
export function rankEntries(entries, query) {
  if (!query) return entries;
  const nameOf = displayName;
  return entries.map((entry) => /** @type {[Entry, number]} */ ([entry, scoreEntry(entry, query)]))
    .filter(([, score]) => score >= 0)
    .sort((first, second) => first[1] - second[1] || nameOf(first[0]).length - nameOf(second[0]).length || nameOf(first[0]).localeCompare(nameOf(second[0])))
    .map(([entry]) => entry);
}

/**
 * The "Present" command hits: "present" alone presents the open page; "present button" the best matches.
 *
 * @param {Entry[]} entries
 * @param {string} query
 * @returns {Entry[]}
 */
export function presentTargets(entries, query) {
  const word = query.split(' ')[0];
  if (!(word === 'present' || (word.length >= 4 && 'present'.startsWith(word)))) return [];
  const rest = query.slice(word.length).trim();
  const targets = rest ? rankEntries(entries, rest).slice(0, 3) : [BY_ID.get(state.id)];
  return targets.filter(Boolean);
}

/**
 * The text with the first match of the query marked.
 *
 * @param {string} text
 * @param {string} query
 * @returns {string} HTML.
 */
export function highlight(text, query) {
  const start = query ? text.toLowerCase().indexOf(query) : -1;
  if (start < 0) return esc(text);
  const end = start + query.length;
  return `${esc(text.slice(0, start))}<mark>${esc(text.slice(start, end))}</mark>${esc(text.slice(end))}`;
}
