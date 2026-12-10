// @ts-check
/*
 * The squarified treemap layout (Bruls, Huizing and van Wijk, 2000). Each value gets a rectangle
 * whose area is in proportion to the value; the rectangles fill the box with no overlap and are as
 * near to squares as the order lets them be. Pure math, no DOM.
 */

/** @typedef {{ x: number, y: number, w: number, h: number }} Box */

/**
 * The worst aspect ratio of a row of areas on a side of this length.
 *
 * @param {number[]} areas
 * @param {number} side
 * @returns {number}
 */
function worstRatio(areas, side) {
  const sum = areas.reduce((a, b) => a + b, 0);
  const max = Math.max(...areas);
  const min = Math.min(...areas);
  return Math.max((side * side * max) / (sum * sum), (sum * sum) / (side * side * min));
}

/**
 * Puts one row along the short side of the free box, and makes the free box smaller.
 *
 * @param {{ index: number, area: number }[]} row
 * @param {Box} free
 * @param {(Box | null)[]} out
 * @returns {void}
 */
function placeRow(row, free, out) {
  const sum = row.reduce((total, item) => total + item.area, 0);
  const isColumn = free.w >= free.h;
  const thick = isColumn ? sum / free.h : sum / free.w;
  let along = isColumn ? free.y : free.x;
  row.forEach((item) => {
    const length = item.area / thick;
    out[item.index] = isColumn ? { x: free.x, y: along, w: thick, h: length } : { x: along, y: free.y, w: length, h: thick };
    along += length;
  });
  if (isColumn) { free.x += thick; free.w -= thick; } else { free.y += thick; free.h -= thick; }
}

/**
 * The rectangles of the values in the box, in the order of the values. A value of 0 or less gets null.
 *
 * @param {number[]} values
 * @param {Box} box
 * @returns {(Box | null)[]}
 */
export function squarify(values, box) {
  const out = /** @type {(Box | null)[]} */ (values.map(() => null));
  const total = values.reduce((sum, value) => sum + (value > 0 ? value : 0), 0);
  if (!total || box.w <= 0 || box.h <= 0) return out;
  const scale = (box.w * box.h) / total;
  const items = values.map((value, index) => ({ index, area: value * scale })).filter((item) => item.area > 0)
    .sort((a, b) => b.area - a.area || a.index - b.index);
  const free = { ...box };
  let row = /** @type {{ index: number, area: number }[]} */ ([]);
  while (items.length) {
    const side = Math.min(free.w, free.h);
    const next = items[0];
    if (!row.length || worstRatio([...row.map((item) => item.area), next.area], side) <= worstRatio(row.map((item) => item.area), side)) {
      row.push(next);
      items.shift();
    } else {
      placeRow(row, free, out);
      row = [];
    }
  }
  if (row.length) placeRow(row, free, out);
  return out;
}
