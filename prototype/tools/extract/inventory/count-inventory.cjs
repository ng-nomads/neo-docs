/*
 * The numbers for the library dashboard (inventory.json `stats`):
 *   byKind        per kind: total, public, internal, deprecated, undocumented (no doc summary);
 *   totals        the same over all kinds, plus edges and external nodes;
 *   edgesByType   how many edges of each type;
 *   packages      how many external nodes each package gives;
 *   unreferenced  internal entities that no other entity names (candidates for removal).
 * KIND_GROUPS puts the kinds in the groups that the dashboard shows.
 */

const KIND_ORDER = [
  'component', 'directive', 'pipe', 'module',
  'service', 'token',
  'guard', 'resolver', 'interceptor',
  'interface', 'type', 'enum', 'class',
  'function', 'constant',
];

const KIND_GROUPS = [
  { name: 'Angular declarations', kinds: ['component', 'directive', 'pipe', 'module'] },
  { name: 'Dependency injection', kinds: ['service', 'token'] },
  { name: 'Routing and HTTP', kinds: ['guard', 'resolver', 'interceptor'] },
  { name: 'Models', kinds: ['interface', 'type', 'enum', 'class'] },
  { name: 'Functions and constants', kinds: ['function', 'constant'] },
];

function emptyCount() {
  return { total: 0, public: 0, internal: 0, deprecated: 0, undocumented: 0 };
}

function addTo(count, entity) {
  count.total += 1;
  count[entity.isPublic ? 'public' : 'internal'] += 1;
  if (entity.deprecated) count.deprecated += 1;
  if (!entity.summary) count.undocumented += 1;
}

function countBy(list, keyOf) {
  const counts = {};
  list.forEach((value) => {
    const key = keyOf(value);
    counts[key] = (counts[key] || 0) + 1;
  });
  return Object.fromEntries(Object.entries(counts).sort(([first], [second]) => first.localeCompare(second)));
}

/** Ids of internal entities with no incoming edge from another entity. */
function findUnreferenced(entities, edges) {
  const targets = new Set(edges.map((edge) => edge.to));
  return entities.filter((entity) => !entity.isPublic && !targets.has(entity.id)).map((entity) => entity.id);
}

/**
 * @param entities   inventory records
 * @param edges      `{ from, to, type }`
 * @param externals  external nodes `{ id, name, package }`
 */
function countInventory(entities, edges, externals) {
  const byKind = {};
  const totals = emptyCount();
  for (const kind of KIND_ORDER) {
    const ofKind = entities.filter((entity) => entity.kind === kind);
    if (!ofKind.length) continue;
    byKind[kind] = emptyCount();
    ofKind.forEach((entity) => addTo(byKind[kind], entity));
  }
  entities.forEach((entity) => addTo(totals, entity));
  const unreferenced = findUnreferenced(entities, edges);
  return {
    byKind,
    totals: { ...totals, edges: edges.length, externals: externals.length, unreferenced: unreferenced.length },
    edgesByType: countBy(edges, (edge) => edge.type),
    packages: countBy(externals, (external) => external.package),
    unreferenced,
  };
}

/** Kind -> count, for library.json `stats.kinds` (the shell shows counts before it loads the inventory). */
function countKinds(entities) {
  const counts = {};
  KIND_ORDER.forEach((kind) => {
    const total = entities.filter((entity) => entity.kind === kind).length;
    if (total) counts[kind] = total;
  });
  return counts;
}

module.exports = { countInventory, countKinds, KIND_ORDER, KIND_GROUPS };
