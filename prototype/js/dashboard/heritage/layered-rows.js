// @ts-check
/*
 * Rows of a layered diagram (the class diagram and the library map): the levels of the nodes, so
 * that every parent is above its children, and the cut of a wide row. A row with more boxes than
 * fit (or than ROW_LIMIT) shows the ones that fit and one "+N more" box, until the reader opens the row
 * ("more:<level>" in the open keys). A node that loses every path to a fixed node goes too.
 * No DOM.
 */

/** @typedef {import('./heritage-graph.js').HeritageGraph} HeritageGraph */
/** @typedef {import('./heritage-graph.js').HeritageNode} HeritageNode */

/** A row shows at most this many boxes before "+N more" (fewer when they do not fit). */
export const ROW_LIMIT = 5;

/** The width of a "+N more" box and the gap before it, in px. */
const MORE_ROOM = 160;

/**
 * The number of boxes of a row that fit in the width, with room for "+N more" after them.
 *
 * @param {HeritageNode[]} row
 * @param {{ width: number, widthOf: (node: HeritageNode) => number, gap: number } | undefined} fit
 * @returns {number} At least 1, at most ROW_LIMIT.
 */
export function fittingCount(row, fit) {
  if (!fit) return ROW_LIMIT;
  let used = MORE_ROOM;
  let count = 0;
  for (const node of row.slice(0, ROW_LIMIT)) {
    used += fit.widthOf(node) + fit.gap;
    if (used > fit.width && count > 0) break;
    count += 1;
  }
  return count;
}

/**
 * Moves each node so that it is below all of its parents and its parents are above it. Links go
 * from the lower node (`from`) to the upper node (`to`). The fixed node keeps its level. The loop
 * stops after one pass per node, so a cycle in bad data cannot make it run for ever.
 *
 * @param {Map<string, number>} levels
 * @param {{ from: string, to: string }[]} links
 * @param {string} fixedId
 * @returns {void}
 */
export function settleLevels(levels, links, fixedId) {
  for (let pass = 0; pass < levels.size; pass++) {
    let isChanged = false;
    links.forEach((link) => {
      const lower = levels.get(link.from);
      const upper = levels.get(link.to);
      if (upper < lower) return;
      if (link.to !== fixedId && link.to !== link.from) { levels.set(link.to, lower - 1); isChanged = true; return; }
      if (link.from !== fixedId) { levels.set(link.from, upper + 1); isChanged = true; }
    });
    if (!isChanged) return;
  }
}

/**
 * Drops the nodes that are not linked, by a path of shown links, to a fixed node.
 *
 * @param {HeritageGraph} graph
 * @param {string[]} fixedIds
 * @returns {HeritageGraph}
 */
function keepConnected(graph, fixedIds) {
  const kept = new Set(fixedIds);
  for (let isGrowing = true; isGrowing;) {
    isGrowing = false;
    graph.links.forEach((link) => {
      if (kept.has(link.from) === kept.has(link.to)) return;
      kept.add(link.from);
      kept.add(link.to);
      isGrowing = true;
    });
  }
  return { nodes: graph.nodes.filter((node) => kept.has(node.id) || node.role === 'more'), links: graph.links.filter((link) => kept.has(link.from) && kept.has(link.to)) };
}

/**
 * Cuts each wide row that is not open: the nodes that fit (at most ROW_LIMIT), then "+N more".
 *
 * @param {HeritageGraph} graph
 * @param {Set<string>} openKeys
 * @param {string | string[]} fixed The nodes that are always shown (the entity, or the bases of a family).
 * @param {{ width: number, widthOf: (node: HeritageNode) => number, gap: number }} [fit] The room for a row.
 * @returns {HeritageGraph}
 */
export function limitRows(graph, openKeys, fixed, fit) {
  const fixedIds = Array.isArray(fixed) ? fixed : [fixed];
  const hidden = new Set();
  /** @type {HeritageNode[]} */
  const more = [];
  [...new Set(graph.nodes.map((node) => node.level))].forEach((level) => {
    const row = graph.nodes.filter((node) => node.level === level && !fixedIds.includes(node.id));
    const isWhole = row.length <= ROW_LIMIT && (!fit || row.reduce((sum, node) => sum + fit.widthOf(node) + fit.gap, 0) <= fit.width);
    if (isWhole || openKeys.has(`more:${level}`)) return;
    const shown = fittingCount(row, fit);
    row.slice(shown).forEach((node) => hidden.add(node.id));
    more.push({ id: `more:${level}`, node: null, level, role: 'more', moreCount: row.length - shown });
  });
  if (!hidden.size) return graph;
  const shown = { nodes: graph.nodes.filter((node) => !hidden.has(node.id)), links: graph.links.filter((link) => !hidden.has(link.from) && !hidden.has(link.to)) };
  const connected = keepConnected(shown, fixedIds);
  return { nodes: [...connected.nodes, ...more], links: connected.links };
}
