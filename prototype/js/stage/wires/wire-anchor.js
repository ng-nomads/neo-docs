// @ts-check
/*
 * Saved arrow tips. A tip is kept as an anchor on the outline of its part: the edge (top, right,
 * bottom, left) and the fraction along that edge (0 at the left or top end, 1 at the right or
 * bottom end). The anchor is relative to the part rect, so it stays at the same place on the part
 * when the part changes size. Pure geometry in stage pixels, no DOM.
 */
import { edgesOf, tipOnEdge, unionRect } from './wire-route.js';

/** @typedef {import('./wire-route.js').Point} Point */
/** @typedef {import('./wire-route.js').Landing} Landing */
/** @typedef {import('../layers/layer-host.js').StageRect} StageRect */
/**
 * A place on the outline of a part: the edge and the fraction along it.
 * @typedef {{ edge: string, at: number }} TipAnchor
 */

export const EDGE_NAMES = ['top', 'right', 'bottom', 'left'];

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
/** Fractions keep 3 decimals, so the layout file stays short and stable. */
const roundFraction = (value) => Math.round(clamp(value, 0, 1) * 1000) / 1000;
const isRowEdge = (edge) => edge === 'top' || edge === 'bottom';

/**
 * The anchor on the outline of `part` that is nearest to `point` (the point snaps to the outline).
 *
 * @param {Point} point A point in stage px, for example the pointer.
 * @param {StageRect} part The rect of the part.
 * @returns {TipAnchor} The nearest anchor.
 */
export function anchorOfPoint(point, part) {
  const right = part.x + part.width, bottom = part.y + part.height;
  const x = clamp(point.x, part.x, right), y = clamp(point.y, part.y, bottom);
  const candidates = [
    { edge: 'top', spot: { x, y: part.y } }, { edge: 'bottom', spot: { x, y: bottom } },
    { edge: 'left', spot: { x: part.x, y } }, { edge: 'right', spot: { x: right, y } },
  ].map((candidate) => ({ ...candidate, space: Math.hypot(point.x - candidate.spot.x, point.y - candidate.spot.y) }));
  const nearest = candidates.reduce((best, candidate) => (candidate.space < best.space ? candidate : best));
  const at = isRowEdge(nearest.edge) ? (x - part.x) / (part.width || 1) : (y - part.y) / (part.height || 1);
  return { edge: nearest.edge, at: roundFraction(at) };
}

/**
 * Where a wire lands for a saved anchor: the tip is on the line of the edge, outside the
 * component box (the same rule as the automatic tip).
 *
 * @param {TipAnchor} anchor The saved anchor.
 * @param {StageRect} part The rect of the part.
 * @param {StageRect} component The rect of the component.
 * @returns {Landing} The landing.
 */
export function landingAtAnchor(anchor, part, component) {
  const box = unionRect(component, part);
  const edge = edgesOf(part, box, { x: 0, y: 0 }).find((candidate) => candidate.name === anchor.edge);
  const [low, high] = edge.line;
  return { tip: tipOnEdge(edge, low + (high - low) * clamp(anchor.at, 0, 1)), normal: edge.normal, edge: edge.name, box };
}

/**
 * The anchor of a landing (for example the automatic one), so an edit can start from it.
 *
 * @param {Landing} landing The landing.
 * @param {StageRect} part The rect of the part.
 * @returns {TipAnchor} The anchor.
 */
export function anchorOfLanding(landing, part) {
  const at = isRowEdge(landing.edge) ? (landing.tip.x - part.x) / (part.width || 1) : (landing.tip.y - part.y) / (part.height || 1);
  return { edge: landing.edge, at: roundFraction(at) };
}

/** Going past an end of an edge turns the corner: [edge, end] -> the next anchor. */
const CORNER_TURNS = {
  'top,0': { edge: 'left', at: 0 }, 'top,1': { edge: 'right', at: 0 },
  'bottom,0': { edge: 'left', at: 1 }, 'bottom,1': { edge: 'right', at: 1 },
  'left,0': { edge: 'top', at: 0 }, 'left,1': { edge: 'bottom', at: 0 },
  'right,0': { edge: 'top', at: 1 }, 'right,1': { edge: 'bottom', at: 1 },
};
const DIRECTION_EDGES = { up: 'top', down: 'bottom', left: 'left', right: 'right' };

/**
 * The anchor after one arrow key. A key along the edge moves the tip along it by `distance` px
 * and turns the corner at an end. A key across the edge moves the tip to the edge on that side.
 *
 * @param {TipAnchor} anchor The anchor now.
 * @param {string} direction 'up', 'down', 'left' or 'right'.
 * @param {number} distance The step in stage px.
 * @param {StageRect} part The rect of the part.
 * @returns {TipAnchor} The next anchor (the same values when the tip cannot move).
 */
export function stepAnchor(anchor, direction, distance, part) {
  const isRow = isRowEdge(anchor.edge);
  const isAlong = isRow ? direction === 'left' || direction === 'right' : direction === 'up' || direction === 'down';
  if (!isAlong) return { edge: DIRECTION_EDGES[direction], at: anchor.at };
  const sign = direction === 'right' || direction === 'down' ? 1 : -1;
  const end = sign > 0 ? 1 : 0;
  if (anchor.at === end) return { ...CORNER_TURNS[`${anchor.edge},${end}`] };
  const length = (isRow ? part.width : part.height) || 1;
  return { edge: anchor.edge, at: roundFraction(anchor.at + (sign * distance) / length) };
}

/**
 * Tells if a value is a valid anchor (the shape the layout file allows).
 *
 * @param {unknown} anchor The value.
 * @returns {boolean} True for { edge, at } with a known edge and 0 <= at <= 1.
 */
export function isTipAnchor(anchor) {
  const value = /** @type {TipAnchor} */ (anchor);
  return !!value && EDGE_NAMES.includes(value.edge) && typeof value.at === 'number' && value.at >= 0 && value.at <= 1;
}
