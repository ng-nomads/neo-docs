// @ts-check
/*
 * The groups and lists of the dashboard: the kind groups of the count tiles, the health lists
 * (undocumented, deprecated, unreferenced internals) and the rows of a drill-down list with its
 * filter and sort. No DOM.
 */
import { kindNames, sortKinds } from '../../core/entry-kinds.js';
import { usedByCount } from './inventory-index.js';

/** @typedef {import('./inventory-index.js').InventoryIndex} InventoryIndex */
/** @typedef {{ kind: string, count: InventoryCount }} KindCount */
/** @typedef {{ name: string, kinds: KindCount[] }} KindGroup */
/** @typedef {{ entity: InventoryEntity, usedBy: number }} ListRow */
/** @typedef {{ query: string, access: 'all' | 'public' | 'internal', sort: 'name' | 'used-by' }} ListFilter */

/** The tile groups. A kind with no entity is not shown; a kind that is not here goes to "Other". */
const DASHBOARD_GROUPS = [
  { name: 'Angular building blocks', kinds: ['component', 'directive', 'pipe', 'module', 'service', 'token', 'guard', 'resolver', 'interceptor'] },
  { name: 'Models', kinds: ['interface', 'type', 'enum', 'class'] },
  { name: 'Other', kinds: ['function', 'constant'] },
];

/** The health lists: a key, the name, the words of one row and the test of an entity. */
export const HEALTH_LISTS = [
  { key: 'undocumented', label: 'Undocumented', hint: 'No JSDoc summary' },
  { key: 'deprecated', label: 'Deprecated', hint: 'Marked @deprecated' },
  { key: 'unreferenced', label: 'Unreferenced internals', hint: 'Internal, and no entity uses them' },
];

/**
 * The tile groups with the counts of their kinds, in group order.
 *
 * @param {Inventory['stats']} stats
 * @returns {KindGroup[]}
 */
export function dashboardGroups(stats) {
  const present = Object.keys(stats.byKind).filter((kind) => stats.byKind[kind] && stats.byKind[kind].total > 0);
  const known = new Set(DASHBOARD_GROUPS.flatMap((group) => group.kinds));
  const others = sortKinds(present.filter((kind) => !known.has(kind)));
  return DASHBOARD_GROUPS.map((group) => {
    const kinds = group.name === 'Other' ? [...group.kinds, ...others] : group.kinds;
    return { name: group.name, kinds: kinds.filter((kind) => present.includes(kind)).map((kind) => ({ kind, count: stats.byKind[kind] })) };
  }).filter((group) => group.kinds.length);
}

/**
 * The entities of a list key: a kind ("interface") or a health list ("undocumented").
 *
 * @param {InventoryIndex} index
 * @param {string} key
 * @returns {InventoryEntity[]}
 */
export function entitiesOf(index, key) {
  const { entities, stats } = index.inventory;
  if (key === 'undocumented') return entities.filter((entity) => !entity.summary);
  if (key === 'deprecated') return entities.filter((entity) => entity.deprecated);
  if (key === 'unreferenced') {
    const ids = new Set(stats.unreferenced);
    return entities.filter((entity) => ids.has(entity.id));
  }
  return entities.filter((entity) => entity.kind === key);
}

/**
 * The title of a list: "Interfaces", "Undocumented".
 *
 * @param {string} key
 * @returns {string}
 */
export function listTitle(key) {
  const health = HEALTH_LISTS.find((list) => list.key === key);
  return health ? health.label : kindNames(key).many;
}

/**
 * Tells if a key names a list: a health list or a kind with entities.
 *
 * @param {InventoryIndex} index
 * @param {string} key
 * @returns {boolean}
 */
export const isListKey = (index, key) => HEALTH_LISTS.some((list) => list.key === key) || index.inventory.entities.some((entity) => entity.kind === key);

/**
 * The rows of a list, with the used-by count of each entity.
 *
 * @param {InventoryIndex} index
 * @param {string} key
 * @returns {ListRow[]}
 */
export const listRows = (index, key) => entitiesOf(index, key).map((entity) => ({ entity, usedBy: usedByCount(index, entity.id) }));

/**
 * Tells if a row matches the text of the filter: the name, the path or the summary.
 *
 * @param {ListRow} row
 * @param {string} query Lower case, trimmed.
 * @returns {boolean}
 */
function matchesQuery(row, query) {
  if (!query) return true;
  const { name, path, summary, selector } = row.entity;
  return [name, path, summary, selector].some((text) => (text || '').toLowerCase().includes(query));
}

/**
 * The rows that pass the filter, in the chosen order.
 *
 * @param {ListRow[]} rows
 * @param {ListFilter} filter
 * @returns {ListRow[]}
 */
export function filterRows(rows, filter) {
  const query = filter.query.trim().toLowerCase();
  const kept = rows.filter((row) => {
    if (filter.access === 'public' && !row.entity.isPublic) return false;
    if (filter.access === 'internal' && row.entity.isPublic) return false;
    return matchesQuery(row, query);
  });
  const byName = (first, second) => first.entity.name.localeCompare(second.entity.name);
  return kept.sort(filter.sort === 'used-by' ? (first, second) => second.usedBy - first.usedBy || byName(first, second) : byName);
}

/**
 * The public and internal counts of rows.
 *
 * @param {ListRow[]} rows
 * @returns {{ all: number, public: number, internal: number }}
 */
export function accessCounts(rows) {
  const publicCount = rows.filter((row) => row.entity.isPublic).length;
  return { all: rows.length, public: publicCount, internal: rows.length - publicCount };
}
