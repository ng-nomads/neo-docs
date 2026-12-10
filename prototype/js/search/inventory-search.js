// @ts-check
/*
 * Services, models, functions and the other declarations in the search. They come from the
 * inventory, which the search does not load at the start: the search of components stays instant
 * and the page does not fetch half a megabyte for a person who only looks for a component.
 * The inventory loads when the Kind filter picks a kind that only the inventory has (the counts
 * come from library.json `stats.kinds` before that), or when a person selects "Include ..." under
 * the results ("Search all declarations"). After it loads (also from the dashboard), the search covers every declaration.
 */
import { LIB } from '../core/library-state.js';
import { isDashboardOn } from '../dashboard/dashboard-option.js';
import { loadedIndex, loadInventory } from '../dashboard/inventory/inventory-load.js';
import { itemHref } from '../dashboard/tree/tree-html.js';

const CACHE = { index: /** @type {object | null} */ (null), entries: /** @type {Entry[]} */ ([]) };

/**
 * A search entry for an inventory entity. Its group line is its source path.
 *
 * @param {InventoryEntity} entity
 * @returns {Entry}
 */
function toSearchEntry(entity) {
  return {
    id: entity.id, inventoryId: entity.id, name: entity.name, className: entity.name, title: entity.name,
    kind: entity.kind, isPublic: entity.isPublic, deprecated: entity.deprecated, selector: entity.selector || entity.pipeName || '',
    category: '', groupPath: [entity.path], inputs: [], outputs: [], slots: [], importFrom: entity.importFrom, entryPoint: entity.entryPoint,
  };
}

/**
 * The inventory entries of the search: every entity with no docs page. Empty until it is loaded.
 *
 * @returns {Entry[]}
 */
export function inventoryEntries() {
  const index = isDashboardOn() ? loadedIndex() : null;
  if (!index) return [];
  if (CACHE.index === index) return CACHE.entries;
  const docIds = new Set(LIB.entries.map((entry) => entry.id));
  CACHE.index = index;
  CACHE.entries = index.inventory.entities.filter((entity) => !(entity.entryId && docIds.has(entity.entryId))).map(toSearchEntry);
  return CACHE.entries;
}

/**
 * The number of declarations of a kind that the search will have after the load (0 when it is
 * loaded, when the kind has docs pages, or when the dashboard is off).
 *
 * @param {string} kind
 * @returns {number}
 */
export function pendingKindCount(kind) {
  if (!isDashboardOn() || loadedIndex()) return 0;
  if (LIB.entries.some((entry) => entry.kind === kind)) return 0;
  return (LIB.stats && LIB.stats.kinds && LIB.stats.kinds[kind]) || 0;
}

/**
 * The kinds that only the inventory has, while it is not loaded.
 *
 * @returns {string[]}
 */
export const pendingKinds = () => Object.keys((LIB.stats && LIB.stats.kinds) || {}).filter((kind) => pendingKindCount(kind) > 0);

/**
 * The number of declarations that the search will add after the load.
 *
 * @returns {number}
 */
export const pendingTotal = () => pendingKinds().reduce((sum, kind) => sum + pendingKindCount(kind), 0);

/**
 * Loads the inventory when a chosen kind needs it, and calls `onLoaded` after the load.
 *
 * @param {string[]} chosenKinds
 * @param {() => void} onLoaded
 * @returns {boolean} True when a load started.
 */
export function loadForKinds(chosenKinds, onLoaded) {
  if (!chosenKinds.some((kind) => pendingKindCount(kind) > 0)) return false;
  loadInventory().then(onLoaded).catch(() => onLoaded());
  return true;
}

/**
 * Loads the inventory for the search, then calls `onLoaded`.
 *
 * @param {() => void} onLoaded
 * @returns {void}
 */
export function loadForSearch(onLoaded) {
  loadInventory().then(onLoaded).catch(() => onLoaded());
}

/**
 * The row under the results that adds the other declarations, or '' when there are none to add.
 *
 * @param {boolean} isLoading
 * @returns {string} HTML.
 */
export function includeRowHtml(isLoading) {
  const total = pendingTotal();
  if (!total) return '';
  if (isLoading) return '<li role="presentation" class="r-include"><span class="r-include-hint" role="status">Loading services, models and functions.</span></li>';
  return `<li role="presentation" class="r-include"><button type="button" class="text-btn" data-act="include-inventory">
    <span class="ms" aria-hidden="true">add</span>Search all declarations</button><span class="r-include-hint">Adds ${total} services, models and functions</span></li>`;
}

/**
 * The address of a search hit from the inventory: its item view.
 *
 * @param {Entry} entry
 * @returns {string | null} Null for an entry with a docs page.
 */
export const inventoryHref = (entry) => (entry.inventoryId ? itemHref(entry.inventoryId) : null);
