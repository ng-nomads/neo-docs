/*
 * Last steps over all entries: stable ids, sort order, links from content queries to entries, and
 * the parents of each entry with the host template that shows it inside one (render-needs/).
 */
const { linkParents } = require('./render-needs/link-parents.cjs');
const { dropCommonRoot } = require('./groups/common-root.cjs');

const idFromSelector = (selector) => selector.split(',')[0].trim().replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '');

/**
 * Ids come from the selector. Entries are first sorted by file path, so when two selectors give
 * the same id, the same entry always gets the class name added.
 */
function assignIds(entries) {
  const used = new Set();
  // A file outside the source folder (a secondary entry point, `../../icons/...`) comes after the others.
  const rank = (entry) => (entry.path.startsWith('..') ? 1 : 0);
  [...entries].sort((first, second) => rank(first) - rank(second) || first.path.localeCompare(second.path)).forEach((entry) => {
    const id = idFromSelector(entry.selector);
    entry.id = used.has(id) ? `${id}-${entry.className}` : id;
    used.add(entry.id);
  });
}

/** A query whose predicate is a library class gets the selector and id of that class (E5). */
function linkContentQueries(entries) {
  const byClass = new Map(entries.map((entry) => [entry.className, entry]));
  entries.forEach((entry) => entry.contentQueries.forEach((query) => {
    const target = byClass.get(query.predicateClass);
    if (!target) return;
    query.entityId = target.id;
    query.selector = target.selector;
  }));
}

/** Puts `id` first so the JSON reads well, and sorts by category, then name. */
function finishEntries(entries) {
  assignIds(entries);
  linkContentQueries(entries);
  linkParents(entries);
  dropCommonRoot(entries);
  const ordered = entries.map(({ id, ...rest }) => ({ id, ...rest }));
  return ordered.sort((first, second) => first.category.localeCompare(second.category) || first.name.localeCompare(second.name));
}

module.exports = { finishEntries };
