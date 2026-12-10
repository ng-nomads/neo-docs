// @ts-check
/*
 * Loads the inventory (window.NEO_INVENTORY) once, when a view needs it: the dashboard, the
 * "Technical implementation details" section, or the search of non-component kinds. The file is
 * a classic script from the same site (`script-src 'self'`): its URL is in
 * `<meta name="neo-data-inventory">` in a static build, else `data/inventory.js` (dev). On a site
 * with more than one library: the inventory of the library on screen (site.json `files.inventory`),
 * with the users from other libraries (libraries/relations/site-relations.js).
 */
import { buildInventoryIndex } from './inventory-index.js';
import { dataUrl, isMultiLibrary, libraryRecord, loadedSlug } from '../../core/site-scope.js';
import { withSiteRelations } from '../../libraries/relations/site-relations.js';

/** @typedef {import('./inventory-index.js').InventoryIndex} InventoryIndex */

const DEFAULT_URL = 'data/inventory.js';

/** @type {{ index: InventoryIndex | null, loading: Promise<InventoryIndex> | null, listeners: (() => void)[] }} */
const LOAD = { index: null, loading: null, listeners: [] };

/**
 * The URL of the inventory file.
 *
 * @returns {string}
 */
export function inventoryUrl() {
  if (isMultiLibrary() && libraryRecord(loadedSlug())) return dataUrl(libraryRecord(loadedSlug()).files.inventory);
  const meta = /** @type {HTMLMetaElement | null} */ (document.querySelector('meta[name="neo-data-inventory"]'));
  return (meta && meta.content) || DEFAULT_URL;
}

/**
 * The index when the inventory is loaded, else null. It does not start a load.
 *
 * @returns {InventoryIndex | null}
 */
export function loadedIndex() {
  if (!LOAD.index && window.NEO_INVENTORY && !isMultiLibrary()) LOAD.index = buildInventoryIndex(window.NEO_INVENTORY);
  return LOAD.index;
}

/**
 * Adds the script tag and waits for it.
 *
 * @param {string} url
 * @returns {Promise<void>}
 */
function addScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => { script.remove(); reject(new Error(`The inventory file did not load (${url}).`)); };
    document.head.append(script);
  });
}

/**
 * Loads the inventory and makes its index. A second call gets the same promise. After an error, the
 * next call tries again.
 *
 * @returns {Promise<InventoryIndex>}
 */
export function loadInventory() {
  if (loadedIndex()) return Promise.resolve(LOAD.index);
  if (LOAD.loading) return LOAD.loading;
  LOAD.loading = addScript(inventoryUrl()).then(() => {
    const index = isMultiLibrary() ? null : loadedIndex();
    if (!index && !window.NEO_INVENTORY) throw new Error('The inventory file has no inventory in it.');
    return index || withSiteRelations(buildInventoryIndex(window.NEO_INVENTORY));
  }).then((index) => {
    LOAD.index = index;
    LOAD.listeners.splice(0).forEach((listener) => listener());
    return index;
  }).finally(() => { LOAD.loading = null; });
  return LOAD.loading;
}

/**
 * Tells if a load is in progress.
 *
 * @returns {boolean}
 */
export const isInventoryLoading = () => LOAD.loading !== null;

/**
 * Calls a function one time when the inventory is loaded (now, when it is loaded already).
 *
 * @param {() => void} listener
 * @returns {void}
 */
export function whenInventoryLoaded(listener) {
  if (loadedIndex()) { listener(); return; }
  LOAD.listeners.push(listener);
}
