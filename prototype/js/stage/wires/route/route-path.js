// @ts-check
/* The path of a wire: the corners it goes around, the via point and the last leg to the tip. */

import { inflate, distance, isInsideRect } from './route-geometry.js';

/** @typedef {import('./route-geometry.js').Point} Point */
/** @typedef {import('./route-landing.js').Landing} Landing */

/** The wire keeps this far from the component box when it goes around it. */
const ROUTE_MARGIN = 14;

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
