// @ts-check
/*
 * Where a wire lands and which way it goes. Pure geometry in stage pixels.
 * A wire ends just outside the component box, in line with an edge of its part: no wire, echo or
 * head ever paints over the component. It prefers an OUTER edge of the part (little or no content
 * between it and the component edge) that faces the note, then any outer edge, then the edge with
 * the least content in front of it. When the line to that edge would cross the component box, the
 * wire goes around the box corners (a small shortest path). A wire with a saved bend goes through
 * one extra point (the via point), which is first moved out of the margin around the box.
 */

const TIP_GAP = 7;
/** An edge with at most this much space to the component edge is an outer edge (button padding). */
const OUTER_SLACK = 18;
/** The wire keeps this far from the component box when it goes around it. */
const ROUTE_MARGIN = 14;
/** Two tips closer than this move apart along their edge. */
const TIP_SPREAD = 22;

/**
 * The smallest rect around two rects.
 *
 * @param {StageRect} a The first rect.
 * @param {StageRect} b The second rect.
 * @returns {StageRect} The rect around both.
 */
export const unionRect = (a, b) => {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
};
const inflate = (rect, by) => ({ x: rect.x - by, y: rect.y - by, width: rect.width + 2 * by, height: rect.height + 2 * by });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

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
 * A point in stage pixels.
 * @typedef {{ x: number, y: number }} Point
 */
/** @typedef {import('../layers/layer-host.js').StageRect} StageRect */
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

/** True when the segment a-b goes through the inside of `rect` (Liang-Barsky clip). */
function crossesRect(a, b, rect) {
  const inner = inflate(rect, -0.5);
  const dx = b.x - a.x, dy = b.y - a.y;
  let low = 0, high = 1;
  const tests = [[-dx, a.x - inner.x], [dx, inner.x + inner.width - a.x], [-dy, a.y - inner.y], [dy, inner.y + inner.height - a.y]];
  for (const [p, q] of tests) {
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) low = Math.max(low, t); else high = Math.min(high, t);
    if (low > high) return false;
  }
  return high - low > 1e-3;
}

/** The corners to pass between `start` and `goal` so the path stays out of `rect` (Dijkstra, 6 nodes). */
function cornersBetween(start, goal, rect) {
  const right = rect.x + rect.width, bottom = rect.y + rect.height;
  const nodes = [start, { x: rect.x, y: rect.y }, { x: right, y: rect.y }, { x: right, y: bottom }, { x: rect.x, y: bottom }, goal];
  const cost = nodes.map(() => Infinity), from = nodes.map(() => -1), done = new Set();
  cost[0] = 0;
  while (done.size < nodes.length) {
    const open = nodes.map((_, index) => index).filter((index) => !done.has(index));
    const current = open.reduce((best, index) => (cost[index] < cost[best] ? index : best), open[0]);
    if (cost[current] === Infinity) break;
    done.add(current);
    nodes.forEach((node, index) => {
      if (done.has(index) || crossesRect(nodes[current], node, rect)) return;
      const next = cost[current] + distance(nodes[current], node);
      if (next < cost[index]) { cost[index] = next; from[index] = current; }
    });
  }
  const path = [];
  for (let index = from[5]; index > 0; index = from[index]) path.unshift(nodes[index]);
  return path;
}

const isInsideRect = (point, rect) => point.x > rect.x && point.x < rect.x + rect.width && point.y > rect.y && point.y < rect.y + rect.height;

/** A point inside `rect` moves to the nearest side of the rect; a point outside stays. */
function moveOutOf(point, rect) {
  if (!isInsideRect(point, rect)) return point;
  const sides = [
    { space: point.x - rect.x, to: { x: rect.x, y: point.y } }, { space: rect.x + rect.width - point.x, to: { x: rect.x + rect.width, y: point.y } },
    { space: point.y - rect.y, to: { x: point.x, y: rect.y } }, { space: rect.y + rect.height - point.y, to: { x: point.x, y: rect.y + rect.height } },
  ];
  return sides.reduce((best, side) => (side.space < best.space ? side : best)).to;
}

/**
 * The points a wire passes: the start, the corners it must go around, the via point (when the
 * wire has a saved bend) and the tip. `approach` is the point where the wire leaves the margin
 * around the component, straight out from the tip.
 * /
 *
 * @param {Point} start The start point of the wire.
 * @param {Landing} landing The result of landingOf.
 * @param {Point | null} [via] A point the wire must pass, or null.
 * @returns {{ points: Point[], reach: number, via: Point | null }} The points, the length of the last leg, and the via point used.
 */
export function routeOf(start, landing, via = null) {
  const around = inflate(landing.box, ROUTE_MARGIN);
  const { tip, normal } = landing;
  const approach = {
    x: normal.x ? (normal.x < 0 ? Math.min(around.x, tip.x) : Math.max(around.x + around.width, tip.x)) : tip.x,
    y: normal.y ? (normal.y < 0 ? Math.min(around.y, tip.y) : Math.max(around.y + around.height, tip.y)) : tip.y,
  };
  const reach = distance(approach, tip);
  const isStartInside = isInsideRect(start, around);
  if (!via) return { points: [start, ...(isStartInside ? [] : cornersBetween(start, approach, around)), tip], reach, via: null };
  const point = moveOutOf(via, around);
  const first = isStartInside ? [] : cornersBetween(start, point, around);
  return { points: [start, ...first, point, ...cornersBetween(point, approach, around), tip], reach, via: point };
}
