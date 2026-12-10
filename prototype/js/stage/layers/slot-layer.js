// @ts-check
/*
 * The layout slots of the real component, drawn like a design tool: a dashed outline per slot
 * and quiet guide lines along the band. A slot that keeps space but shows nothing ("kept empty")
 * and a slot that reserves space ("reserved") are hatched. Captions sit on dashed leaders.
 * No fill over content: only empty space is hatched.
 */
import { esc } from '../../core/dom.js';
import { layoutCaptions, leaderPath } from './caption-layout.js';

const rectStyle = (rect) => `left:${Math.round(rect.x)}px;top:${Math.round(rect.y)}px;width:${Math.round(rect.width)}px;height:${Math.round(rect.height)}px`;

function slotBoxHtml(slot, axis) {
  return `<div class="slot is-${slot.state} is-${axis}" style="${rectStyle(slot)}"></div>`;
}

function captionHtml(caption, slot) {
  const inside = caption.isInside ? ' is-inside' : '';
  return `<span class="slot-caption is-${slot.state}${inside}" style="left:${Math.round(caption.x)}px;top:${Math.round(caption.y)}px">${esc(caption.text)}</span>`;
}

/** The SVG of the dashed leaders, in stage px (no viewBox scaling). */
function leadersHtml(captions) {
  const withLeaders = captions.filter((caption) => caption.leader.length);
  if (!withLeaders.length) return '';
  const paths = withLeaders.map((caption) => `<path d="${leaderPath(caption.leader)}"/>`).join('');
  return `<svg class="slot-leaders" aria-hidden="true">${paths}</svg>`;
}

/**
 * HTML of all the slots (stage px). `room` is the free space beside the component, for captions
 * of a column or a grid.
 * /
 *
 * @param {import('./caption-layout.js').SlotRect[]} slots The measured slots.
 * @param {string} axis The layout: row, column or grid.
 * @param {{ left: number, right: number }} room The free space beside the component.
 * @returns {string} The HTML.
 */
export function slotLayerHtml(slots, axis, room) {
  if (!slots.length) return '';
  const captions = layoutCaptions(slots, axis, room);
  const boxes = slots.map((slot) => slotBoxHtml(slot, axis)).join('');
  const texts = captions.map((caption, index) => captionHtml(caption, slots[index])).join('');
  return `<div class="slots">${boxes}${leadersHtml(captions)}${texts}</div>`;
}
