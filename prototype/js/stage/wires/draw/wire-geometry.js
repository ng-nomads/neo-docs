// @ts-check
/*
 * The geometry of the last wire drawing, kept per stage for the dev tools (wireGeometryOf).
 */

/** @typedef {import('../wire-route.js').Point} Point */
/** @typedef {import('../../layers/layer-host.js').StageRect} StageRect */
/**
 * The geometry of one drawn wire, in stage px.
 * @typedef {object} WireGeometry
 * @property {string} key The note key.
 * @property {StageRect} part The rect of the part.
 * @property {StageRect} note The rect of the note.
 * @property {Point} start The start point.
 * @property {string} side The side of the note the wire starts from.
 * @property {string} autoSide The automatic start side.
 * @property {Point} tip The tip.
 * @property {import('../wire-anchor.js').TipAnchor} anchor The anchor of the tip on the part.
 * @property {Point} middle The middle of the curve (the bend handle).
 * @property {Point} autoMiddle The middle of the automatic curve (a bend is measured from it).
 */

/** @type {WeakMap<HTMLElement, Record<string, WireGeometry>>} */
export const WIRE_GEOMETRY = new WeakMap();

/**
 * The geometry of the wires of the last drawing, by note key.
 *
 * @param {HTMLElement} stage The .stage element.
 * @returns {Record<string, WireGeometry>} The geometry.
 */
export const wireGeometryOf = (stage) => WIRE_GEOMETRY.get(stage) || {};
