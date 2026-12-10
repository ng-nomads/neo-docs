// @ts-check
/*
 * A box model (margin, border, padding, content) as nested rings, with the px size of each side.
 * Two looks: the quiet backdrop around the component (lines only, numbers while the pointer is
 * over the component) and the inspector (filled rings and a tag), drawn only on request.
 * `model` comes from the preview (box-model.ts there): border box + side widths, iframe px.
 */
import { esc } from '../../core/dom.js';

const SIDE_NAMES = ['top', 'right', 'bottom', 'left'];
/**
 * A strip narrower than this has no room for its number. A margin number then goes outside the
 * strip; a thin border or padding strip gets no number (it would sit on the content or on the next
 * number: the inspector tag still says every size).
 */
const MIN_STRIP = 12;
/** The room one number needs (px): numbers closer than this to a number already placed are dropped. */
const NUMBER_ROOM = { width: 18, height: 12 };

const positive = (sides) => sides.map((value) => Math.max(0, Number(value) || 0));
const px = (value) => `${Math.round(value * 10) / 10}px`;

function numberPoint(outer, inset, size, side) {
  const across = size >= MIN_STRIP ? size / 2 : -7;
  const middleX = inset[3] + (outer.width - inset[3] - inset[1]) / 2;
  const middleY = inset[0] + (outer.height - inset[0] - inset[2]) / 2;
  if (side === 'top') return [middleX, inset[0] + across];
  if (side === 'bottom') return [middleX, outer.height - inset[2] - across];
  if (side === 'left') return [inset[3] + across, middleY];
  return [outer.width - inset[1] - across, middleY];
}

/** True when a number at (x, y) would touch a number already placed. */
const touchesPlaced = (placed, x, y) => placed.some(([otherX, otherY]) => Math.abs(otherX - x) < NUMBER_ROOM.width && Math.abs(otherY - y) < NUMBER_ROOM.height);

/** One number per non-zero side of each ring, in the middle of its strip; never two on one spot. */
function numbersHtml(outer, rings) {
  const inset = [0, 0, 0, 0];
  const parts = [];
  const placed = [];
  rings.forEach((ring, ringIndex) => {
    ring.forEach((size, index) => {
      if (size < 0.5 || (ringIndex > 0 && size < MIN_STRIP)) return;
      const [x, y] = numberPoint(outer, inset, size, SIDE_NAMES[index]);
      if (touchesPlaced(placed, x, y)) return;
      placed.push([x, y]);
      parts.push(`<span class="bm-num" style="left:${px(x)};top:${px(y)}">${Math.round(size * 10) / 10}</span>`);
    });
    ring.forEach((size, index) => { inset[index] += size; });
  });
  return parts.join('');
}

/**
 * A box model from the preview. Each list has four sides: top, right, bottom, left.
 * @typedef {object} BoxModel
 * @property {number[]} margin The margin sizes in px.
 * @property {number[]} border The border sizes in px.
 * @property {number[]} padding The padding sizes in px.
 * @property {string} label The text of the tag.
 */

/**
 * HTML of one box model at `border` (stage px). `look` is 'backdrop' or 'inspect'. The tag shows
 * only in the inspector.
 * /
 *
 * @param {BoxModel} model The box model from the preview.
 * @param {import('../layers/layer-host.js').StageRect} border The border box in stage pixels.
 * @param {'backdrop' | 'inspect'} look The look of the box model.
 * @returns {string} The HTML.
 */
export function boxModelHtml(model, border, look) {
  const margin = positive(model.margin);
  const borderWidth = positive(model.border);
  const padding = positive(model.padding);
  const outer = { left: border.x - margin[3], top: border.y - margin[0], width: border.width + margin[1] + margin[3], height: border.height + margin[0] + margin[2] };
  const widths = (sides) => sides.map(px).join(' ');
  const tagBelow = outer.top < 30;
  const tag = look === 'inspect' ? `<span class="bm-tag" style="${tagBelow ? `top:${px(outer.height + 6)}` : 'top:-28px'}">${esc(model.label)}</span>` : '';
  return `<div class="bm is-${look}" style="left:${px(outer.left)};top:${px(outer.top)};width:${px(outer.width)};height:${px(outer.height)}">
    <div class="bm-margin" style="border-width:${widths(margin)}"><div class="bm-border" style="border-width:${widths(borderWidth)}">
    <div class="bm-padding" style="border-width:${widths(padding)}"><div class="bm-content"></div></div></div></div>
    ${numbersHtml(outer, [margin, borderWidth, padding])}${tag}</div>`;
}
