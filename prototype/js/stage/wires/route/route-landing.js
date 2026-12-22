// @ts-check
/* Where a wire lands on a part: the edges of the part, the tip on an edge and the best landing. */

import { unionRect, distance, clamp } from './route-geometry.js';

/** @typedef {import('./route-geometry.js').Point} Point */
/** @typedef {import('./route-geometry.js').StageRect} StageRect */

const TIP_GAP = 7;
/** An edge with at most this much space to the component edge is an outer edge (button padding). */
const OUTER_SLACK = 18;
/** Two tips closer than this move apart along their edge. */
const TIP_SPREAD = 22;

/**
 * One edge of a part: its name, its outward normal, its exposure (space to the component edge),
 * the span it covers (`line`) and its position across (`at`).
 * @typedef {{ name: string, normal: Point, exposure: number, isFacing: boolean, line: number[], at: number }} PartEdge
 */

/**
 * The four edges of `part`, with their exposure and outward normal.
 *
 * @param {StageRect} part The rect of the part.
 * @param {StageRect} box The rect around the component and the part.
 * @param {Point} start The start point of the wire (for `isFacing`).
 * @returns {PartEdge[]} The edges: top, bottom, left, right.
 */
export function edgesOf(part, box, start) {
  const right = part.x + part.width, bottom = part.y + part.height;
  return [
    { name: 'top', normal: { x: 0, y: -1 }, exposure: part.y - box.y, isFacing: start.y < part.y, line: [part.x, right], at: part.y },
    { name: 'bottom', normal: { x: 0, y: 1 }, exposure: box.y + box.height - bottom, isFacing: start.y > bottom, line: [part.x, right], at: bottom },
    { name: 'left', normal: { x: -1, y: 0 }, exposure: part.x - box.x, isFacing: start.x < part.x, line: [part.y, bottom], at: part.x },
    { name: 'right', normal: { x: 1, y: 0 }, exposure: box.x + box.width - right, isFacing: start.x > right, line: [part.y, bottom], at: right },
  ];
}

/**
 * The tip for a point `along` an edge. The tip stays outside the component box on every edge, so
 * it never paints over the component.
 *
 * @param {PartEdge} edge The edge.
 * @param {number} along The position along the edge (x for top and bottom, y for left and right).
 * @returns {Point} The tip.
 */
export function tipOnEdge(edge, along) {
  const gap = TIP_GAP + Math.max(0, edge.exposure);
  return edge.normal.y !== 0 ? { x: along, y: edge.at + edge.normal.y * gap } : { x: edge.at + edge.normal.x * gap, y: along };
}

/** The point on an edge nearest to the start, kept off the corners, and moved off tips in use. */
function pointOnEdge(edge, start, usedTips) {
  const [low, high] = edge.line;
  const inset = Math.min(12, (high - low) * 0.3);
  const isRow = edge.normal.y !== 0;
  let along = clamp(isRow ? start.x : start.y, low + inset, high - inset);
  const tipAt = (value) => tipOnEdge(edge, value);
  const middle = (low + high) / 2;
  for (let tries = 0; tries < 3 && usedTips.some((tip) => distance(tip, tipAt(along)) < TIP_SPREAD); tries++) {
    along = clamp(along + (along < middle ? 1 : -1) * TIP_SPREAD, low + inset, high - inset);
  }
  return tipAt(along);
}

/**
 * Where a wire lands: the tip, the outward normal and name of the edge, and the box around the
 * component and the part.
 * @typedef {{ tip: Point, normal: Point, edge: string, box: StageRect }} Landing
 */

/**
 * The tip of a wire to `part` (stage px), and the normal of the edge it lands on.
 *
 * @param {Point} start The start point of the wire.
 * @param {StageRect} part The rect of the part.
 * @param {StageRect} component The rect of the component.
 * @param {Point[]} usedTips The tips that other wires use.
 * @returns {Landing} The tip, the edge and the box around both rects.
 */
export function landingOf(start, part, component, usedTips) {
  const box = unionRect(component, part);
  const rank = (edge) => (edge.exposure <= OUTER_SLACK ? (edge.isFacing ? 0 : 1) : 2);
  const scored = edgesOf(part, box, start).map((edge) => {
    const tip = pointOnEdge(edge, start, usedTips);
    const cost = rank(edge) * 1e6 + (rank(edge) === 2 ? Math.max(0, edge.exposure) * 1e3 : 0) + distance(start, tip);
    return { tip, normal: edge.normal, edge: edge.name, cost };
  });
  scored.sort((a, b) => a.cost - b.cost);
  return { tip: scored[0].tip, normal: scored[0].normal, edge: scored[0].edge, box };
}
