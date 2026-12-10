// @ts-check
/*
 * One way to find a part of the component on the stage, for the mock and for the live preview.
 * The wires and the hover code use only these functions.
 */

/**
 * The zoom of the stage: 1 on the page, more in presentation mode (CSS zoom). Page rects
 * (getBoundingClientRect) are zoomed; stage CSS px and preview px are not.
 */
import { $, $$ } from '../core/dom.js';
import { liveRect, liveSessionOf } from './live/live-session.js';
import { setNoteActive } from './wires/wires.js';

/**
 * Gives the scale of the stage: how much CSS zoom the stage has.
 *
 * @param {HTMLElement} stage The .stage element.
 * @returns {number} The scale. 1 means no zoom.
 */
export function stageScale(stage) {
  return stage.offsetWidth ? stage.getBoundingClientRect().width / stage.offsetWidth : 1;
}

/**
 * The page rect of a part, or null when the part is not shown. An empty component: its frame.
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {string} name The name of the part.
 * @returns {DOMRect | null} The rect in page pixels.
 */
export function partBox(stage, name) {
  const session = liveSessionOf(stage);
  if (session && stage.dataset.liveStatus === 'empty') {
    const frame = $('.empty-frame', stage);
    return frame && name === 'root' ? frame.getBoundingClientRect() : null;
  }
  if (session) return liveRect(session, name);
  const element = $(`[data-mock] [data-part="${name}"]`, stage);
  return element && element.getClientRects().length ? element.getBoundingClientRect() : null;
}

/**
 * A note is active: only its title and its wire turn blue (the lab look). Nothing is drawn over
 * the component; the box model shows only with the Box model toggle or Alt.
 * /
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {string} name The name of the part.
 * @param {boolean} isOn True to mark the part.
 */
export function markPart(stage, name, isOn) {
  stage.dataset.activePart = isOn ? name : '';
}

/**
 * The pointer is on a part (or on no part): its note and wire turn active.
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {string | null} part The name of the part, or null.
 */
export function hoverPart(stage, part) {
  $$('.note', stage).forEach((note) => {
    if (note.matches(':hover') || note.contains(document.activeElement)) return;
    const isOn = !!part && note.dataset.target === part;
    setNoteActive(stage, note, isOn);
  });
}

/**
 * The page rect the wires go around and stay out of: the component box (its content), the border
 * box of the component frame (a button's filled shape is wider than its label), plus every measured
 * layout slot (a reserved slot keeps space that the component box does not cover). Null when
 * nothing is shown.
 * /
 *
 * @param {HTMLElement} stage The .stage element.
 * @returns {DOMRect | null} The rect in page pixels.
 */
export function componentBox(stage) {
  const root = partBox(stage, 'root');
  const session = liveSessionOf(stage);
  if (!root || !session || stage.dataset.liveStatus === 'empty') return root;
  const frame = session.frame.getBoundingClientRect();
  const k = stageScale(stage);
  const toPage = (rect) => new DOMRect(frame.left + rect.x * k, frame.top + rect.y * k, rect.width * k, rect.height * k);
  const rects = [root, ...session.slots.map(toPage)];
  if (session.box && session.box.width > 0 && session.box.height > 0) rects.push(toPage(session.box));
  const left = Math.min(...rects.map((rect) => rect.left)), top = Math.min(...rects.map((rect) => rect.top));
  const right = Math.max(...rects.map((rect) => rect.right)), bottom = Math.max(...rects.map((rect) => rect.bottom));
  return new DOMRect(left, top, right - left, bottom - top);
}
