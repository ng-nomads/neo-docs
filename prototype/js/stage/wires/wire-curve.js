// @ts-check
/*
 * The hand-drawn curve of a wire: smooth cubic segments through the route points, a small bend
 * per group on the first segment (so wires do not look ruled), a faint second stroke (the echo)
 * and the head. A saved bend moves the middle of the curve: the wire then goes through one extra
 * point (the automatic middle plus the bend), with the same curve style. Pure, no DOM.
 * Geometry is ported from storybook-addon-anatomy.
 */
import { routeOf } from './wire-route.js';

/** @typedef {import('./wire-route.js').Point} Point */
/** @typedef {import('./wire-route.js').Landing} Landing */
/** @typedef {Point[]} CurveSegment The four points of one cubic: from, control 1, control 2, to. */

const BEND_BY_GROUP = [14, -17, -10, -12, 15, 12];
/** Samples per cubic when the curve length is measured. */
const SAMPLES = 16;

const roundTenth = (value) => Math.round(value * 10) / 10;
const pointText = (point) => `${roundTenth(point.x)} ${roundTenth(point.y)}`;
const unit = (v) => { const length = Math.hypot(v.x, v.y) || 1; return { x: v.x / length, y: v.y / length }; };
const along = (p, v, k) => ({ x: p.x + v.x * k, y: p.y + v.y * k });

/**
 * Smooth cubic segments through `points`, with the given tangents at the two ends.
 *
 * @param {Point[]} points The route points.
 * @param {Point} startTangent The direction at the start.
 * @param {Point} endTangent The direction at the tip.
 * @param {number} reach The length of the last leg (straight out from the tip).
 * @returns {CurveSegment[]} The segments.
 */
export function curveSegments(points, startTangent, endTangent, reach) {
  const tangents = points.map((point, index) => {
    if (index === 0) return startTangent;
    if (index === points.length - 1) return endTangent;
    return unit({ x: points[index + 1].x - points[index - 1].x, y: points[index + 1].y - points[index - 1].y });
  });
  return points.slice(0, -1).map((from, index) => {
    const to = points[index + 1];
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const isLast = index === points.length - 2;
    const pull = isLast ? Math.max(length * 0.42, reach + 10) : length * 0.4;
    return [from, along(from, tangents[index], length * 0.38), along(to, tangents[index + 1], -Math.min(pull, length * 0.9)), to];
  });
}

const pathOf = (segments) => `M ${pointText(segments[0][0])} ${segments.map(([, c1, c2, to]) => `C ${pointText(c1)} ${pointText(c2)} ${pointText(to)}`).join(' ')}`;

const cubicAt = (/** @type {Point[]} */ [p0, p1, p2, p3], t) => {
  const s = 1 - t;
  const weights = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
  return { x: weights[0] * p0.x + weights[1] * p1.x + weights[2] * p2.x + weights[3] * p3.x, y: weights[0] * p0.y + weights[1] * p1.y + weights[2] * p2.y + weights[3] * p3.y };
};

/**
 * The point at half the length of the curve.
 *
 * @param {CurveSegment[]} segments The segments of the curve.
 * @returns {Point} The middle point.
 */
export function middleOfCurve(segments) {
  const samples = [segments[0][0]];
  segments.forEach((segment) => { for (let step = 1; step <= SAMPLES; step++) samples.push(cubicAt(segment, step / SAMPLES)); });
  const lengths = samples.slice(1).map((point, index) => Math.hypot(point.x - samples[index].x, point.y - samples[index].y));
  let rest = lengths.reduce((total, length) => total + length, 0) / 2;
  for (let index = 0; index < lengths.length; index++) {
    if (rest <= lengths[index]) return along(samples[index], { x: samples[index + 1].x - samples[index].x, y: samples[index + 1].y - samples[index].y }, rest / (lengths[index] || 1));
    rest -= lengths[index];
  }
  return samples[samples.length - 1];
}

/** The segments of a wire through the route (and the via point), with the bend per group. */
function wireSegments(start, startTangent, landing, index, via) {
  const route = routeOf(start, landing, via);
  const endTangent = { x: -landing.normal.x, y: -landing.normal.y };
  const segments = curveSegments(route.points, startTangent, endTangent, route.reach);
  const first = segments[0];
  const length = Math.hypot(first[3].x - first[0].x, first[3].y - first[0].y);
  const bend = BEND_BY_GROUP[index % BEND_BY_GROUP.length] * Math.min(1, length / 160);
  first[1] = { x: first[1].x - startTangent.y * bend, y: first[1].y + startTangent.x * bend };
  return { segments, via: route.via };
}

/**
 * One hand-drawn wire: the line, the echo and the head transform, plus its middle point (where
 * the bend handle sits) and the automatic middle point (where a bend is measured from).
 *
 * @param {Point} start The start point.
 * @param {Point} startTangent The direction at the start.
 * @param {Landing} landing Where the wire lands.
 * @param {number} index The index of the note (picks the bend per group and the echo drift).
 * @param {{ dx: number, dy: number } | null} [bend] The saved bend, or null.
 * @returns {{ line: string, echo: string, head: string, middle: Point, autoMiddle: Point }} The wire.
 */
export function buildWire(start, startTangent, landing, index, bend = null) {
  const auto = wireSegments(start, startTangent, landing, index, null);
  const autoMiddle = middleOfCurve(auto.segments);
  const bent = bend ? wireSegments(start, startTangent, landing, index, { x: autoMiddle.x + bend.dx, y: autoMiddle.y + bend.dy }) : auto;
  const { segments } = bent;
  const drift = index % 2 ? -2.2 : 2.2;
  const echo = segments.map(([from, c1, c2, to], i) => [
    i ? from : { x: from.x + 0.6, y: from.y + 0.5 }, { x: c1.x + drift, y: c1.y - drift * 0.5 }, { x: c2.x - drift * 0.6, y: c2.y + drift * 0.4 },
    i === segments.length - 1 ? along(to, landing.normal, 9) : to,
  ]);
  const endTangent = { x: -landing.normal.x, y: -landing.normal.y };
  const angle = (Math.atan2(endTangent.y, endTangent.x) * 180) / Math.PI;
  return {
    line: pathOf(segments), echo: pathOf(echo), head: `translate(${pointText(landing.tip)}) rotate(${roundTenth(angle)})`,
    middle: bent.via || autoMiddle, autoMiddle,
  };
}
