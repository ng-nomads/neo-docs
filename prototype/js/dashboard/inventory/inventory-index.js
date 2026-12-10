// @ts-check
/*
 * The index of the inventory: every node by id (entities and package nodes), the edges by their
 * source and by their target. The inventory stores no reverse edges, so "used by" comes from the
 * index by target. One pass over the edges; the shell makes it once per load. No DOM.
 */

/**
 * A node of the graph: an entity, or a package node with `kind: 'external'`.
 *
 * `library`: the slug of a node of another library (docs/MULTI-LIBRARY.md 5.4: `crossRefs`, relations.json).
 *
 * @typedef {{ id: string, name: string, kind: string, isPublic: boolean, isExternal: boolean,
 *   package?: string, isExcluded?: boolean, entity?: InventoryEntity, library?: string, importFrom?: string }} GraphNode
 */

/**
 * @typedef {{ inventory: Inventory, nodes: Map<string, GraphNode>, outgoing: Map<string, InventoryEdge[]>,
 *   incoming: Map<string, InventoryEdge[]>, byEntryId: Map<string, InventoryEntity> }} InventoryIndex
 */

/**
 * The node of an entity.
 *
 * @param {InventoryEntity} entity
 * @returns {GraphNode}
 */
const entityNode = (entity) => ({ id: entity.id, name: entity.name, kind: entity.kind, isPublic: !!entity.isPublic, isExternal: false, entity });

/**
 * The node of a package class, token or excluded component.
 *
 * @param {InventoryExternal} external
 * @returns {GraphNode}
 */
const externalNode = (external) => ({
  id: external.id, name: external.name, kind: 'external', isPublic: true, isExternal: true,
  package: external.package, isExcluded: !!external.isExcluded,
});

/**
 * The node of a declaration of another library: `{ id: '<slug>/<id>', name, kind, library, importFrom }`.
 *
 * @param {{ id: string, name: string, kind: string, library: string, importFrom?: string, isPublic?: boolean }} reference
 * @returns {GraphNode}
 */
export const crossNode = (reference) => ({
  id: reference.id, name: reference.name, kind: reference.kind, isPublic: reference.isPublic !== false, isExternal: false,
  library: reference.library, importFrom: reference.importFrom,
});

/**
 * A node for an id that the inventory does not list (it should not occur): its name from the id.
 *
 * @param {string} id
 * @returns {GraphNode}
 */
export function unknownNode(id) {
  const isExternal = id.startsWith('external:');
  const name = isExternal ? id.split('#').pop() : id.split(':').pop();
  const kind = isExternal ? 'external' : id.split(':')[0];
  return { id, name, kind, isPublic: false, isExternal, package: isExternal ? id.slice(9).split('#')[0] : undefined };
}

/**
 * Adds a value to the list of a key.
 *
 * @template T
 * @param {Map<string, T[]>} map
 * @param {string} key
 * @param {T} value
 */
function addTo(map, key, value) {
  const list = map.get(key);
  if (list) list.push(value); else map.set(key, [value]);
}

/**
 * Makes the index of an inventory.
 *
 * @param {Inventory} inventory
 * @returns {InventoryIndex}
 */
export function buildInventoryIndex(inventory) {
  const nodes = new Map();
  const byEntryId = new Map();
  inventory.entities.forEach((entity) => {
    nodes.set(entity.id, entityNode(entity));
    if (entity.entryId) byEntryId.set(entity.entryId, entity);
  });
  (inventory.externals || []).forEach((external) => nodes.set(external.id, externalNode(external)));
  (inventory.crossRefs || []).forEach((reference) => nodes.set(reference.id, crossNode(reference)));
  const outgoing = new Map();
  const incoming = new Map();
  inventory.edges.forEach((edge) => {
    addTo(outgoing, edge.from, edge);
    addTo(incoming, edge.to, edge);
  });
  return { inventory, nodes, outgoing, incoming, byEntryId };
}

/**
 * The node of an id; an unknown id gets a node from its name.
 *
 * @param {InventoryIndex} index
 * @param {string} id
 * @returns {GraphNode}
 */
export const nodeOf = (index, id) => index.nodes.get(id) || unknownNode(id);

/**
 * The number of distinct entities that use a node (reverse edges).
 *
 * @param {InventoryIndex} index
 * @param {string} id
 * @returns {number}
 */
export const usedByCount = (index, id) => new Set((index.incoming.get(id) || []).map((edge) => edge.from)).size;

/**
 * The import line of a public entity, or '' for an internal one.
 *
 * @param {InventoryEntity} entity
 * @returns {string}
 */
export function importLine(entity) {
  if (!entity.isPublic || !entity.importFrom) return '';
  const name = entity.exportName && entity.exportName !== entity.name ? `${entity.exportName}` : entity.name;
  return `import { ${name} } from '${entity.importFrom}';`;
}

/**
 * The most used entities: the most users first.
 *
 * @param {InventoryIndex} index
 * @param {number} count
 * @returns {{ entity: InventoryEntity, usedBy: number }[]}
 */
export function mostUsed(index, count) {
  return index.inventory.entities
    .map((entity) => ({ entity, usedBy: usedByCount(index, entity.id) }))
    .filter((row) => row.usedBy > 0)
    .sort((first, second) => second.usedBy - first.usedBy || first.entity.name.localeCompare(second.entity.name))
    .slice(0, count);
}
