/*
 * What connects the libraries of one site (docs/MULTI-LIBRARY.md 5.3 to 5.5):
 *   - the declarations of every library by node, so an edge to another library gets its site id
 *     (`ui-core/component:acme-button`); the relation step reads them as `foreignByNode`;
 *   - `crossRefs` of an inventory: { id, name, kind, library, importFrom } of each such target, so the
 *     relation tree draws the node with no second file;
 *   - `reexports` of a library: a name it exports that another library declares (no second entity);
 *   - the cross-library edges of the site (relations.json) and the selector collision warnings.
 * A site id is `<library slug>/<local id>`; a local id never holds "/".
 */

/** declaration node -> { siteId, found, library } for every inventory declaration of every library. */
function indexDeclarations(stages) {
  const byNode = new Map();
  stages.forEach(({ library, stage }) => stage.foundList.forEach((found) => {
    byNode.set(found.node, { siteId: `${library.slug}/${found.id}`, found, library });
  }));
  return byNode;
}

/** The view of the index for one library: only the declarations of the other libraries. */
function foreignView(byNode, library) {
  return {
    get: (node) => {
      const hit = byNode.get(node);
      return hit && hit.library !== library ? hit : undefined;
    },
  };
}

/** The targets in other libraries that the edges of one inventory name. */
function crossRefsOf(inventory, byNode) {
  const bySiteId = new Map([...byNode.values()].map((hit) => [hit.siteId, hit]));
  const ids = [...new Set(inventory.edges.map((edge) => edge.to).filter((id) => id.includes('/')))].sort();
  return ids.filter((id) => bySiteId.has(id)).map((id) => {
    const { found, library } = bySiteId.get(id);
    return { id, name: found.name, kind: found.kind, library: library.slug, importFrom: found.record.importFrom || null };
  });
}

/** The site id of a declaration: the docs entry id of a component or directive, else the inventory id. */
function siteIdOf(hit) {
  return `${hit.library.slug}/${hit.found.entryId || hit.found.id}`;
}

/** Names that the entry points of `library` export, but another library declares. */
function reexportsOf(library, publicApi, byNode) {
  const found = [];
  library.entryPoints.forEach((entryPoint) => publicApi.exportsOf(entryPoint.importPath).forEach(({ name, declaration }) => {
    const hit = declaration && byNode.get(declaration);
    if (hit && hit.library !== library) found.push({ name, target: siteIdOf(hit), importFrom: entryPoint.importPath });
  }));
  return found;
}

/** Every edge whose target is in another library, with qualified ids at both ends. */
function siteRelations(results) {
  const edges = results.flatMap(({ library, inventory }) => inventory.edges.filter((edge) => edge.to.includes('/'))
    .map((edge) => ({ ...edge, from: `${library.slug}/${edge.from}` })));
  const keyOf = (edge) => `${edge.from} ${edge.type} ${edge.to} ${edge.via || ''}`;
  return edges.sort((first, second) => (keyOf(first) < keyOf(second) ? -1 : keyOf(first) > keyOf(second) ? 1 : 0));
}

/**
 * One warning for each selector that two libraries declare: two such components in one app template
 * fail with NG0300. Inside one library there is no ambiguity (docs/MULTI-LIBRARY.md 5.5).
 */
function selectorCollisions(results) {
  const owners = new Map();
  results.forEach(({ library, entries }) => entries.forEach((entry) => String(entry.selector || '').split(',').map((part) => part.trim()).filter(Boolean).forEach((selector) => {
    const list = owners.get(selector) || [];
    if (!list.some((owner) => owner.library === library)) list.push({ library, className: entry.className });
    owners.set(selector, list);
  })));
  return [...owners.entries()].filter(([, list]) => list.length > 1).map(([selector, list]) => ({
    level: 'warning',
    code: 'selector-collision',
    message: `selector ${selector} is declared by ${list.map((owner) => `${owner.library.name} (${owner.className})`).join(' and ')}`,
  }));
}

module.exports = { indexDeclarations, foreignView, crossRefsOf, reexportsOf, siteRelations, selectorCollisions, siteIdOf };
