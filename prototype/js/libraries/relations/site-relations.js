// @ts-check
/*
 * The cross-library edges of the site (data/relations.json, docs/MULTI-LIBRARY.md 5.4). The inventory
 * of a library has its own edges to other libraries (`crossRefs`); "Used by" from other libraries
 * comes from here, so the shell never loads the inventories of the other libraries.
 * The file loads with the inventory of the library on screen, and for the all-libraries dashboard.
 */
import { dataUrl, isMultiLibrary, loadedSlug, siteIndex, siteSlugs } from '../../core/site-scope.js';
import { crossNode } from '../../dashboard/inventory/inventory-index.js';
import { slugOfSiteId } from '../site/site-routes.js';

/** @typedef {import('../../dashboard/inventory/inventory-index.js').InventoryIndex} InventoryIndex */

const LOAD = { relations: /** @type {SiteRelations | null} */ (null), loading: /** @type {Promise<SiteRelations> | null} */ (null) };

/**
 * The relations when they are loaded, else null.
 *
 * @returns {SiteRelations | null}
 */
export const loadedRelations = () => LOAD.relations;

/**
 * Loads relations.json once. After an error the next call tries again.
 *
 * @returns {Promise<SiteRelations>}
 */
export function loadRelations() {
  if (LOAD.relations) return Promise.resolve(LOAD.relations);
  if (LOAD.loading) return LOAD.loading;
  const file = (siteIndex() && siteIndex().relations && siteIndex().relations.file) || 'relations.json';
  LOAD.loading = fetch(dataUrl(file)).then((response) => {
    if (!response.ok) throw new Error(`The library relations did not load (${response.status}).`);
    return response.json();
  }).then((relations) => { LOAD.relations = { edges: relations.edges || [], nodes: relations.nodes || {} }; return LOAD.relations; })
    .finally(() => { LOAD.loading = null; });
  return LOAD.loading;
}

/**
 * The node of a site id from relations.json, with its library.
 *
 * @param {SiteRelations} relations
 * @param {string} id
 * @returns {import('../../dashboard/inventory/inventory-index.js').GraphNode}
 */
export function relationNode(relations, id) {
  const library = slugOfSiteId(id, siteSlugs());
  const known = relations.nodes[id] || { name: id.split(':').pop(), kind: id.slice(library.length + 1).split(':')[0] };
  return crossNode({ id, library, ...known });
}

/**
 * Adds the edges from other libraries to the library on screen ("Used by: other libraries") to the
 * index of its inventory: the edge keeps the site id of its source, its target gets the local id.
 *
 * @param {InventoryIndex} index
 * @param {SiteRelations} relations
 * @returns {void}
 */
export function addUsersFromOtherLibraries(index, relations) {
  const prefix = `${loadedSlug()}/`;
  relations.edges.filter((edge) => edge.to.startsWith(prefix) && !edge.from.startsWith(prefix)).forEach((edge) => {
    const local = { ...edge, to: edge.to.slice(prefix.length) };
    const list = index.incoming.get(local.to);
    if (list) list.push(local); else index.incoming.set(local.to, [local]);
    if (!index.nodes.has(edge.from)) index.nodes.set(edge.from, relationNode(relations, edge.from));
  });
}

/**
 * Loads the relations and adds the users from other libraries, on a site with more than one library.
 *
 * @param {InventoryIndex} index
 * @returns {Promise<InventoryIndex>}
 */
export async function withSiteRelations(index) {
  if (!isMultiLibrary()) return index;
  const relations = await loadRelations().catch(() => null);
  if (relations) addUsersFromOtherLibraries(index, relations);
  return index;
}
