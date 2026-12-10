// @ts-check
/*
 * The result list of the search, grouped by kind: "Components 12", "Directives 3". The "Present"
 * command comes first in its own group. Each row: the name with the match marked, the group path,
 * the selector as plain code text, and quiet flags (Internal, Deprecated, quality marker).
 */
import { esc } from '../core/dom.js';
import { displayName } from '../core/library-state.js';
import { kindNames, kindRank } from '../core/entry-kinds.js';
import { groupLine } from '../navigation/model/group-path.js';
import { qualityMarkHtml } from '../quality/quality-mark.js';
import { highlight } from './search-rank.js';
import { isMultiLibrary, libraryTitle } from '../core/site-scope.js';

/** @typedef {{ entry: Entry, isPresent: boolean }} SearchHit */
/** @typedef {{ id: string, label: string, hits: SearchHit[] }} HitGroup */

/**
 * Groups the hits: the commands first, then one group per kind, in kind order. Each group keeps the rank order.
 *
 * @param {Entry[]} presentTargets
 * @param {Entry[]} entries
 * @returns {HitGroup[]}
 */
export function groupHits(presentTargets, entries) {
  const groups = presentTargets.length ? [{ id: 'commands', label: 'Commands', hits: presentTargets.map((entry) => ({ entry, isPresent: true })) }] : [];
  const kinds = [...new Set(entries.map((entry) => entry.kind))].sort((first, second) => kindRank(first) - kindRank(second) || first.localeCompare(second));
  kinds.forEach((kind) => groups.push({
    id: kind, label: kindNames(kind).many,
    hits: entries.filter((entry) => entry.kind === kind).map((entry) => ({ entry, isPresent: false })),
  }));
  return groups;
}

function flagsHtml(entry) {
  const flags = [!entry.isPublic && 'Internal', entry.deprecated && 'Deprecated'].filter(Boolean);
  return flags.length ? `<span class="r-flag">${flags.join(', ')}</span>` : '';
}

/** The group path; on a site with more than one library the library title first; a secondary entry point last. */
function placeLine(entry) {
  const group = groupLine(entry);
  const isNamed = !entry.entryPoint || group.split(/ › | \/ /).includes(entry.entryPoint);
  const parts = [isMultiLibrary() && entry.library ? libraryTitle(entry.library) : '', group, isNamed ? '' : `/${entry.entryPoint}`];
  return parts.filter(Boolean).join(' · ');
}

function hitHtml(hit, index, query, activeIndex) {
  const { entry, isPresent } = hit;
  const name = isPresent
    ? `<span class="ms" aria-hidden="true">slideshow</span>Present ${esc(displayName(entry))}`
    : highlight(displayName(entry), query);
  return `<li role="option" class="r-row" id="sr-${index}" data-index="${index}" data-id="${esc(entry.id)}"${isPresent ? ' data-present-hit' : ''} aria-selected="${index === activeIndex}">
    <span class="r-name"><span class="r-text">${name}</span>${isPresent ? '' : qualityMarkHtml(entry) + flagsHtml(entry)}</span>
    <span class="r-cat">${isPresent ? 'Command' : esc(placeLine(entry))}</span>
    <span class="r-sel">${esc(entry.selector)}</span></li>`;
}

/**
 * Draws the grouped result list.
 *
 * @param {HitGroup[]} groups
 * @param {string} query
 * @param {number} activeIndex
 * @returns {string} HTML.
 */
export function resultsHtml(groups, query, activeIndex) {
  let index = 0;
  return groups.map((group) => {
    const rows = group.hits.map((hit) => hitHtml(hit, index++, query, activeIndex)).join('');
    return `<li role="presentation" class="r-group"><div class="r-head" id="rg-${esc(group.id)}" aria-hidden="true">${esc(group.label)}<span class="r-count">${group.hits.length}</span></div>
      <ul role="group" aria-labelledby="rg-${esc(group.id)}" class="r-rows">${rows}</ul></li>`;
  }).join('');
}

/**
 * The text when nothing matches, with the way out.
 *
 * @param {string} query
 * @param {boolean} hasFilters
 * @returns {string} HTML.
 */
export function emptyHtml(query, hasFilters) {
  const what = query ? `No entry matches “${esc(query)}”` : 'No entry matches';
  const help = hasFilters ? ' with these filters. Remove a filter or clear them.' : '. Check the spelling or type part of a selector.';
  return `<li class="r-empty" role="presentation">${what}${help}</li>`;
}

/**
 * The count line under the results.
 *
 * @param {number} count
 * @param {number} total
 * @returns {string}
 */
export const countText = (count, total) => (count === total ? `${total} entries` : `${count} of ${total} entries`);
