// @ts-check
/*
 * The inheritance graph of one entity, for the class diagram: the entity (level 0), every
 * ancestor through `extends` and `implements` (levels -1, -2 ..., through library classes up to
 * package classes) and every descendant (reverse edges, levels 1, 2 ..., full depth). A node that
 * two paths reach sits above all its children. Order: extends before implements, then by name.
 * Wide rows are cut by layered-rows.js. No DOM.
 */
import { nodeOf } from '../inventory/inventory-index.js';
import { settleLevels } from './layered-rows.js';

/** @typedef {import('../inventory/inventory-index.js').InventoryIndex} InventoryIndex */
/** @typedef {import('../inventory/inventory-index.js').GraphNode} GraphNode */
/** @typedef {'root' | 'ancestor' | 'child' | 'more'} HeritageRole */
/** @typedef {{ id: string, node: GraphNode | null, level: number, role: HeritageRole, moreCount?: number }} HeritageNode */
/** @typedef {{ from: string, to: string, type: 'extends' | 'implements' }} HeritageLink */
/** @typedef {{ nodes: HeritageNode[], links: HeritageLink[] }} HeritageGraph */

export const HERITAGE_TYPES = ['extends', 'implements'];

/**
 * Sorts heritage edges: extends first, then by the name of the other end.
 *
 * @param {InventoryIndex} index
 * @param {InventoryEdge[]} edges
 * @param {(edge: InventoryEdge) => string} otherEnd
 * @returns {InventoryEdge[]}
 */
function sortEdges(index, edges, otherEnd) {
  const rank = (edge) => HERITAGE_TYPES.indexOf(edge.type);
  return [...edges].sort((first, second) => rank(first) - rank(second) || nodeOf(index, otherEnd(first)).name.localeCompare(nodeOf(index, otherEnd(second)).name));
}

/**
 * The parent edges of an entity: what it extends and implements.
 *
 * @param {InventoryIndex} index
 * @param {string} id
 * @returns {InventoryEdge[]}
 */
export const parentEdges = (index, id) => sortEdges(index, (index.outgoing.get(id) || []).filter((edge) => HERITAGE_TYPES.includes(edge.type)), (edge) => edge.to);

/**
 * The child edges of an entity: what extends or implements it, one edge per child.
 *
 * @param {InventoryIndex} index
 * @param {string} id
 * @returns {InventoryEdge[]}
 */
export function childEdges(index, id) {
  const seen = new Set();
  const edges = (index.incoming.get(id) || []).filter((edge) => HERITAGE_TYPES.includes(edge.type) && !seen.has(edge.from) && seen.add(edge.from));
  return sortEdges(index, edges, (edge) => edge.from);
}

/**
 * A breadth-first walk from the entity, up (parents) or down (children). It adds each new node
 * with the next level and each edge as a link (always from the lower node to the upper node).
 *
 * @param {InventoryIndex} index
 * @param {string} rootId
 * @param {'up' | 'down'} direction
 * @param {Map<string, number>} levels The levels so far; the walk adds to it.
 * @returns {{ order: string[], links: HeritageLink[] }}
 */
function walk(index, rootId, direction, levels) {
  const isUp = direction === 'up';
  const order = [rootId];
  /** @type {HeritageLink[]} */
  const links = [];
  for (let position = 0; position < order.length; position++) {
    const id = order[position];
    const edges = isUp ? parentEdges(index, id) : childEdges(index, id);
    edges.forEach((edge) => {
      const otherId = isUp ? edge.to : edge.from;
      links.push({ from: isUp ? id : otherId, to: isUp ? otherId : id, type: /** @type {'extends' | 'implements'} */ (edge.type) });
      if (levels.has(otherId)) return;
      levels.set(otherId, levels.get(id) + (isUp ? -1 : 1));
      order.push(otherId);
    });
  }
  return { order: order.slice(1), links };
}

/**
 * The inheritance graph of an entity, at full depth up and down.
 *
 * @param {InventoryIndex} index
 * @param {string} rootId
 * @returns {HeritageGraph}
 */
export function heritageGraph(index, rootId) {
  const levels = new Map([[rootId, 0]]);
  const up = walk(index, rootId, 'up', levels);
  const down = walk(index, rootId, 'down', levels);
  const links = [...up.links, ...down.links].filter((link) => link.from !== link.to);
  settleLevels(levels, links, rootId);
  /** @type {HeritageNode[]} */
  const nodes = [rootId, ...up.order, ...down.order].map((id) => ({
    id, node: nodeOf(index, id), level: levels.get(id), role: id === rootId ? 'root' : levels.get(id) < 0 ? 'ancestor' : 'child',
  }));
  const seen = new Set();
  return { nodes, links: links.filter((link) => !seen.has(`${link.from}>${link.to}`) && seen.add(`${link.from}>${link.to}`)) };
}

/**
 * Tells if the graph has anything to draw besides the entity.
 *
 * @param {HeritageGraph} graph
 * @returns {boolean}
 */
export const hasHeritage = (graph) => graph.nodes.length > 1;
