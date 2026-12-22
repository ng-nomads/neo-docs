// @ts-check
/* Small rect and point helpers for wire routes. Pure geometry in stage pixels. */

/** @typedef {import('../../layers/layer-host.js').StageRect} StageRect */
/** @typedef {{ x: number, y: number }} Point */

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
export const inflate = (rect, by) => ({ x: rect.x - by, y: rect.y - by, width: rect.width + 2 * by, height: rect.height + 2 * by });
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export const isInsideRect = (point, rect) => point.x > rect.x && point.x < rect.x + rect.width && point.y > rect.y && point.y < rect.y + rect.height;
