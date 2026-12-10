// @ts-check
/*
 * The measured layers over the stage: the quiet box-model backdrop of the component, its layout
 * slots with captions and leaders, and the inspector. All geometry comes from the live preview
 * (iframe px); this file moves it into stage px. Nothing here knows a library.
 */

/** A rect from the preview (iframe px) in stage px. */
import { $ } from '../../core/dom.js';
import { boxModelHtml } from './box-model-layer.js';
import { BOX_MODEL, drawInspector } from './inspector.js';
import { slotLayerHtml } from './slot-layer.js';
import { liveSessionOf } from '../live/live-session.js';
import { stageScale } from '../part-box.js';

/**
 * A rect in stage pixels (or in frame pixels, where noted).
 * @typedef {object} StageRect
 * @property {number} x The left edge.
 * @property {number} y The top edge.
 * @property {number} width The width.
 * @property {number} height The height.
 */

/**
 * Moves a rect from preview frame pixels to stage pixels.
 *
 * @param {import('../live/live-session.js').LiveSession} session The live session.
 * @param {StageRect} rect The rect in frame pixels.
 * @returns {StageRect} The rect in stage pixels.
 */
export function frameToStage(session, rect) {
  const frame = session.frame.getBoundingClientRect();
  const stage = session.stage.getBoundingClientRect();
  const k = stageScale(session.stage);
  return { x: (frame.left - stage.left) / k + rect.x, y: (frame.top - stage.top) / k + rect.y, width: rect.width, height: rect.height };
}

/** The free space left and right of a rect inside the centre column, in stage px. */
function roomBeside(stage, rect) {
  const column = $('.center-col', stage);
  if (!column) return { left: 0, right: 0 };
  const box = column.getBoundingClientRect();
  const origin = stage.getBoundingClientRect();
  const k = stageScale(stage);
  return { left: rect.x - (box.left - origin.left) / k, right: (box.right - origin.left) / k - (rect.x + rect.width) };
}

/** Moves the soft azure wash of the paper behind the component. */
function placeWash(stage, rect) {
  if (!rect) return;
  stage.style.setProperty('--wash-x', `${Math.round(rect.x + rect.width / 2)}px`);
  stage.style.setProperty('--wash-y', `${Math.round(rect.y + rect.height / 2)}px`);
}

function backdropHtml(session) {
  if (!BOX_MODEL.isOn || !session.box || !session.frame.offsetHeight) return '';
  return boxModelHtml(session.box, frameToStage(session, session.box), 'backdrop');
}

/** With the Box model switch off, only a slot that a reserve input keeps is drawn. */
const isSlotShown = (slot) => BOX_MODEL.isOn || slot.state === 'reserved';

/**
 * Draws every layer of the stage again. Called after each measure and each resize.
 *
 * @param {HTMLElement} stage The .stage element.
 */
export function drawLayers(stage) {
  const layer = $('.anatomy-layer', stage);
  const session = liveSessionOf(stage);
  if (!layer) return;
  if (!session || !session.ready) { layer.innerHTML = ''; return; }
  if (stage.dataset.liveStatus === 'empty') {
    layer.innerHTML = '';
    placeWash(stage, relativeRect(stage, $('.empty-frame', stage)));
    return;
  }
  const slots = session.slots.filter(isSlotShown).map((slot) => ({ ...slot, ...frameToStage(session, slot) }));
  const root = session.rects.root ? frameToStage(session, session.rects.root) : null;
  placeWash(stage, root);
  layer.innerHTML = `${backdropHtml(session)}${slotLayerHtml(slots, session.axis, root ? roomBeside(stage, root) : { left: 0, right: 0 })}<div class="inspect-holder"></div>`;
  drawInspector(session);
}

/**
 * The rect of an element in stage px.
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {Element | null} element The element.
 * @returns {StageRect | null} The rect, or null when there is no element.
 */
export function relativeRect(stage, element) {
  if (!element) return null;
  const box = element.getBoundingClientRect();
  const origin = stage.getBoundingClientRect();
  const k = stageScale(stage);
  return { x: (box.left - origin.left) / k, y: (box.top - origin.top) / k, width: box.width / k, height: box.height / k };
}

