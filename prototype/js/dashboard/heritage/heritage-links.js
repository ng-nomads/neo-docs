// @ts-check
/*
 * The lines of a layered diagram. Each parent (and each kind of link to it) has its own bus: a
 * horizontal line at its own height in the gap above the children, so a solid extends bus and a
 * dashed implements bus never lie on top of each other, and each child line goes to one bus only.
 * The lines of one child start at spread points on its top edge; the buses of one parent end at
 * spread points on its bottom edge, where the arrow head is. A gap grows with its number of
 * buses. Same graph, same lines. No DOM.
 */

/** @typedef {{ from: string, to: string, type: string }} LayeredLink */
/** @typedef {{ id: string, x: number, y: number, width: number, height: number }} LayeredBox */

/** Sizes in px: the smallest gap between rows, and the room per bus. */
export const LANES = { minGap: 56, perLane: 14 };

/** The key of a bus: the parent and the kind of link. */
const busKey = (link) => `${link.to}|${link.type}`;

/**
 * The buses in the gap above a row, in a fixed order (by parent, then extends first).
 *
 * @param {Set<string>} rowIds The ids of the lower row.
 * @param {LayeredLink[]} links
 * @returns {string[]}
 */
export function busesAbove(rowIds, links) {
  return [...new Set(links.filter((link) => rowIds.has(link.from)).map(busKey))].sort();
}

/**
 * The height of the gap above a row with this number of buses.
 *
 * @param {number} busCount
 * @returns {number}
 */
export const gapFor = (busCount) => Math.max(LANES.minGap, (busCount + 1) * LANES.perLane);

/**
 * The SVG path of a line: up from the child, across on its bus, up to the parent.
 *
 * @param {{ x: number, y: number }} start A point on the top of the child.
 * @param {number} busY
 * @param {{ x: number, y: number }} end A point on the bottom of the parent.
 * @returns {string}
 */
export function linkPath(start, busY, end) {
  if (start.x === end.x) return `M${start.x} ${start.y} V${end.y}`;
  return `M${start.x} ${start.y} V${busY} H${end.x} V${end.y}`;
}

/** Spread points on an edge: the place of `slot` among `slots`. */
const spread = (box, slot, slots) => Math.round(box.x + (box.width * (slot + 1)) / (slots + 1));

/**
 * The paths of all links. `gaps` gives the gap above each box's row, by box id.
 *
 * @param {LayeredLink[]} links Only links whose two ends have a box.
 * @param {Map<string, LayeredBox>} byId
 * @param {Map<string, { gap: number, buses: string[] }>} rowOf The gap and buses above the row of each box.
 * @returns {(LayeredLink & { path: string })[]}
 */
export function layoutLinks(links, byId, rowOf) {
  const sortedByEnd = (own, otherEnd) => [...own].sort((first, second) => byId.get(otherEnd(first)).x - byId.get(otherEnd(second)).x || first.type.localeCompare(second.type));
  return links.map((link) => {
    const lower = byId.get(link.from);
    const upper = byId.get(link.to);
    const own = sortedByEnd(links.filter((other) => other.from === link.from), (other) => other.to);
    const arriving = [...new Set(links.filter((other) => other.to === link.to).map(busKey))].sort((first, second) => {
      const fromOf = (key) => links.find((other) => busKey(other) === key && other.to === link.to);
      return byId.get(fromOf(first).from).x - byId.get(fromOf(second).from).x || first.localeCompare(second);
    });
    const { gap, buses } = rowOf.get(link.from);
    const busY = Math.round(lower.y - gap + (gap * (buses.indexOf(busKey(link)) + 1)) / (buses.length + 1));
    const start = { x: spread(lower, own.indexOf(link), own.length), y: lower.y };
    const end = { x: spread(upper, arriving.indexOf(busKey(link)), arriving.length), y: upper.y + upper.height };
    return { ...link, path: linkPath(start, busY, end) };
  });
}
