/*
 * Stable entity ids: `<kind>:<slug>` (docs/PLAN.md 3.2). The slug is the name in kebab case without
 * the kind suffix (`FieldHistoryService` -> `service:field-history`). A component or directive that
 * has a docs entry uses the entry id as its slug (`component:acme-button`), so the shell links the two.
 * When two declarations give the same id, the one with the first path keeps it and the next one gets
 * its file name added; a counter is the last way out. Sorted by path first, so ids do not move.
 * A declaration of the primary entry point comes before one of a secondary entry point, and the
 * secondary one gets its sub-path first (`interface:acme-svg-icon-icons`, docs/MULTI-LIBRARY.md 4.2).
 */

const KIND_SUFFIXES = {
  component: 'Component',
  directive: 'Directive',
  pipe: 'Pipe',
  service: 'Service',
  guard: 'Guard',
  resolver: 'Resolver',
  interceptor: 'Interceptor',
  module: 'Module',
};

/** `ACMEButtonNav` -> `acme-button-nav`, `DATE_PICKER_SIZE` -> `date-picker-size`. */
function kebabCase(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
}

function slugOf(found) {
  if (found.entryId) return found.entryId;
  const suffix = KIND_SUFFIXES[found.kind];
  const name = suffix && found.name.length > suffix.length && found.name.endsWith(suffix) ? found.name.slice(0, -suffix.length) : found.name;
  return kebabCase(name) || kebabCase(found.name) || 'unnamed';
}

function fileSlugOf(found) {
  const fileName = found.path.split('/').pop().replace(/\.ts$/, '');
  return kebabCase(fileName);
}

/** Sets `found.id` on every found declaration. */
/** The first id to try after the base id is taken: the entry point sub-path, else the file name. */
function secondIdOf(found, base, used) {
  const bySubPath = found.subPath ? `${base}-${kebabCase(found.subPath)}` : null;
  return bySubPath && !used.has(bySubPath) ? bySubPath : `${base}-${fileSlugOf(found)}`;
}

function assignIds(foundList) {
  const used = new Set();
  const isSecondary = (found) => (found.subPath ? 1 : 0);
  const ordered = [...foundList].sort((first, second) => isSecondary(first) - isSecondary(second) || first.path.localeCompare(second.path) || first.line - second.line);
  for (const found of ordered) {
    const base = `${found.kind}:${slugOf(found)}`;
    let id = used.has(base) ? secondIdOf(found, base, used) : base;
    for (let counter = 2; used.has(id); counter += 1) id = `${base}-${counter}`;
    used.add(id);
    found.id = id;
  }
}

module.exports = { assignIds, kebabCase };
