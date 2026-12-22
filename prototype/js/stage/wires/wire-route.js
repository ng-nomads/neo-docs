// @ts-check
/*
 * Where a wire lands and which way it goes. Pure geometry in stage pixels.
 * A wire ends just outside the component box, in line with an edge of its part: no wire, echo or
 * head ever paints over the component. It prefers an OUTER edge of the part (little or no content
 * between it and the component edge) that faces the note, then any outer edge, then the edge with
 * the least content in front of it. When the line to that edge would cross the component box, the
 * wire goes around the box corners (a small shortest path). A wire with a saved bend goes through
 * one extra point (the via point), which is first moved out of the margin around the box.
 * The code lives in route/ (geometry, landing, path); this file keeps the public exports.
 */

export { unionRect } from './route/route-geometry.js';
export { edgesOf, tipOnEdge, landingOf } from './route/route-landing.js';
export { routeOf } from './route/route-path.js';

/** @typedef {import('./route/route-geometry.js').Point} Point */
/** @typedef {import('./route/route-landing.js').Landing} Landing */
