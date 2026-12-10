// @ts-check
/*
 * Where the slot captions go, and their dashed leader lines. Pure geometry in stage pixels.
 * Row: captions under the band, each centred under its slot; a caption that would touch the one
 * before it drops to the next line. Column and grid: captions beside the band, at the height of
 * their slot, pushed down when two would touch. When the free space beside the band is too
 * narrow, each caption is a small tag inside its slot (top left), with no leader. The captions never
 * take room from the component: the box model is only a layer on top of it.
 */

const CAPTION_FONT = '400 11px Roboto, system-ui, sans-serif';
const CAPTION_LINE = 15;
const CAPTION_GAP = 10;
const CAPTION_DROP = 12;
let captionCanvas = null;

/** The width of a caption text in px. */
function captionWidth(text) {
  captionCanvas = captionCanvas || document.createElement('canvas').getContext('2d');
  captionCanvas.font = CAPTION_FONT;
  return Math.ceil(captionCanvas.measureText(text).width);
}

/** `start icon · 24` in a row, `media · 132` in a column, `close · 32 × 32` in a grid. */
function captionText(slot, axis) {
  const width = Math.round(slot.size ? slot.size.width : slot.width);
  const height = Math.round(slot.size ? slot.size.height : slot.height);
  const size = axis === 'row' ? `${width}` : axis === 'column' ? `${height}` : `${width} × ${height}`;
  const state = slot.state === 'reserved' ? 'reserved' : slot.state === 'kept' ? 'kept empty' : '';
  return [slot.name, state, size].filter(Boolean).join(' · ');
}

function rowCaptions(slots, band) {
  const lineEnds = [];
  return slots.map((slot) => {
    const text = captionText(slot, 'row');
    const width = captionWidth(text);
    const centre = slot.x + slot.width / 2;
    const left = centre - width / 2;
    let line = lineEnds.findIndex((end) => left > end + CAPTION_GAP);
    if (line < 0) line = lineEnds.length;
    lineEnds[line] = left + width;
    const top = band.y + band.height + CAPTION_DROP + line * CAPTION_LINE;
    return { text, x: left, y: top, width, leader: [[centre, slot.y + slot.height + 2], [centre, top - 3]] };
  });
}

function sideCaptions(slots, band, side) {
  let lastBottom = -Infinity;
  return slots.map((slot) => {
    const text = captionText(slot, 'column');
    const width = captionWidth(text);
    const middle = slot.y + slot.height / 2;
    const top = Math.max(middle - CAPTION_LINE / 2, lastBottom + 2);
    lastBottom = top + CAPTION_LINE;
    const edge = side === 'left' ? band.x - CAPTION_DROP : band.x + band.width + CAPTION_DROP;
    const x = side === 'left' ? edge - width : edge;
    const textY = top + CAPTION_LINE / 2;
    const start = side === 'left' ? band.x - 2 : band.x + band.width + 2;
    const end = side === 'left' ? edge + 4 : edge - 4;
    return { text, x, y: top, width, leader: [[start, middle], [(start + end) / 2, middle], [end, textY]] };
  });
}

/** A caption as a tag on the top edge of its own slot (it covers little of the content): no room needed outside the component. */
function insideCaptions(slots) {
  return slots.map((slot) => {
    const text = captionText(slot, 'column');
    return { text, x: slot.x + 6, y: slot.y - CAPTION_LINE / 2, width: captionWidth(text), leader: [], isInside: true };
  });
}

/**
 * A measured slot of the component, in stage pixels.
 * @typedef {object} SlotRect
 * @property {string} name The name of the slot.
 * @property {number} x The left edge.
 * @property {number} y The top edge.
 * @property {number} width The width.
 * @property {number} height The height.
 * @property {{ width: number, height: number }} [size] The size that the slot keeps.
 * @property {string} [state] The state of the slot: reserved or kept.
 */

/**
 * The caption of one slot and its leader line.
 * @typedef {object} Caption
 * @property {string} text The text of the caption.
 * @property {number} x The left edge.
 * @property {number} y The top edge.
 * @property {number} width The width.
 * @property {number[][]} leader The points of the leader line, as [x, y]. Empty for a tag inside the slot.
 * @property {boolean} [isInside] True when the caption is a tag inside its slot.
 */

/**
 * The captions for the measured slots. `room` is the free space (stage px) left and right of the
 * band: side captions go to the side with more room.
 * /
 *
 * @param {SlotRect[]} slots The measured slots.
 * @param {string} axis The layout: row, column or grid.
 * @param {{ left: number, right: number }} room The free space beside the band.
 * @returns {Caption[]} One caption for each slot.
 */
export function layoutCaptions(slots, axis, room) {
  if (!slots.length) return [];
  const band = unionOf(slots);
  if (axis === 'row') return rowCaptions(slots, band);
  const side = room.left > room.right ? 'left' : 'right';
  const needed = Math.max(...slots.map((slot) => captionWidth(captionText(slot, 'column')))) + CAPTION_DROP + 4;
  return Math.max(room.left, room.right) >= needed ? sideCaptions(slots, band, side) : insideCaptions(slots);
}

/** The rect around all the rects. */
function unionOf(rects) {
  const x = Math.min(...rects.map((rect) => rect.x));
  const y = Math.min(...rects.map((rect) => rect.y));
  return { x, y, width: Math.max(...rects.map((rect) => rect.x + rect.width)) - x, height: Math.max(...rects.map((rect) => rect.y + rect.height)) - y };
}

/**
 * An SVG path through the leader points.
 *
 * @param {number[][]} points The leader points, as [x, y].
 * @returns {string} The SVG path.
 */
export const leaderPath = (points) => `M ${points.map(([x, y]) => `${Math.round(x) + 0.5} ${Math.round(y) + 0.5}`).join(' L ')}`;
