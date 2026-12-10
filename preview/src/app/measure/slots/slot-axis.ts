/**
 * Pure geometry of the layout slots: the axis the slot boxes sit on, the band they share, and the
 * box of a reserved (absent) slot. No DOM here. Ported from storybook-addon-anatomy (slot-axis.ts).
 */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 'row' = side by side, 'column' = stacked, 'grid' = any other 2D layout. */
export type SlotAxis = 'row' | 'column' | 'grid';

/** Space (px) that two boxes may share and still count as apart. */
const TOLERANCE = 2;
const right = (box: Rect) => box.x + box.width;
const bottom = (box: Rect) => box.y + box.height;
const overlapX = (a: Rect, b: Rect) => Math.min(right(a), right(b)) - Math.max(a.x, b.x) > TOLERANCE;
const overlapY = (a: Rect, b: Rect) => Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y) > TOLERANCE;

function spread(boxes: readonly Rect[], along: 'x' | 'y'): number {
  const centres = boxes.map((box) => (along === 'x' ? box.x + box.width / 2 : box.y + box.height / 2));
  return Math.max(...centres) - Math.min(...centres);
}

/** Row: no two boxes share x. Column: no two boxes share y. Both: the larger spread wins. Else grid. */
export function inferSlotAxis(boxes: readonly Rect[], fallback: SlotAxis = 'row'): SlotAxis {
  if (boxes.length < 2) return fallback;
  const pairs = boxes.flatMap((a, index) => boxes.slice(index + 1).map((b) => [a, b] as const));
  const isRow = pairs.every(([a, b]) => !overlapX(a, b));
  const isColumn = pairs.every(([a, b]) => !overlapY(a, b));
  if (isRow && isColumn) return spread(boxes, 'x') >= spread(boxes, 'y') ? 'row' : 'column';
  if (isRow) return 'row';
  if (isColumn) return 'column';
  return 'grid';
}

/** The box around all the boxes. */
export function unionRect(boxes: readonly Rect[]): Rect {
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return { x, y, width: Math.max(...boxes.map(right)) - x, height: Math.max(...boxes.map(bottom)) - y };
}

/** A row slot is as high as the whole row, a column slot as wide as the column: one band. */
export function bandRect(box: Rect, axis: SlotAxis, band: Rect): Rect {
  if (axis === 'row') return { ...box, y: band.y, height: band.height };
  if (axis === 'column') return { ...box, x: band.x, width: band.width };
  return box;
}

/**
 * Where an absent slot would go when its reserve input is on: right after the previous slot (or
 * just before the next one), with the reserved size, on the band. Only an illustration.
 */
export function reservedRect(axis: SlotAxis, size: { width: number; height: number }, band: Rect, previous: Rect | null, next: Rect | null): Rect {
  if (axis === 'column') {
    const y = previous ? bottom(previous) : next ? next.y - size.height : band.y;
    return { x: band.x, y, width: band.width, height: size.height };
  }
  const x = previous ? right(previous) : next ? next.x - size.width : band.x;
  return { x, y: band.y, width: size.width, height: axis === 'row' ? band.height : size.height };
}

export const roundRect = (box: Rect): Rect => ({ x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) });
