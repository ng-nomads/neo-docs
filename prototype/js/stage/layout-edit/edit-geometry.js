// @ts-check
/*
 * neo-docs dev only (the dev server loads js/stage/layout-edit/; a build never has it).
 * Geometry of the layout editor: a note offset snaps to the 8 px grid of the stage paper and
 * stays inside the stage, above the stage foot. All values are stage px (the presentation zoom
 * is divided out by relativeRect).
 */
import { $ } from '../../core/dom.js';
import { relativeRect } from '../layers/layer-host.js';

const EDIT_GRID = 8;
/** Shift + arrow key moves a note by this many grid steps. */
const EDIT_BIG_STEP = 5;

const snapDown = (value) => Math.floor(value / EDIT_GRID) * EDIT_GRID;
const snapUp = (value) => Math.ceil(value / EDIT_GRID) * EDIT_GRID;
const snapNear = (value) => Math.round(value / EDIT_GRID) * EDIT_GRID;

/**
 * Gives the offset, or a zero offset when there is none.
 *
 * @param {{ dx: number, dy: number } | null} [offset] The offset.
 * @returns {{ dx: number, dy: number }} The offset.
 */
export const offsetOrZero = (offset) => offset || { dx: 0, dy: 0 };

/**
 * The rect of the note at its automatic position (its rect without the offset), in stage px.
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {HTMLElement} note The note.
 * @param {{ dx: number, dy: number } | null} [offset] The offset of the note.
 * @returns {import('../layers/layer-host.js').StageRect} The rect.
 */
export function autoRectOf(stage, note, offset) {
  const rect = relativeRect(stage, note);
  const { dx, dy } = offsetOrZero(offset);
  return { x: rect.x - dx, y: rect.y - dy, width: rect.width, height: rect.height };
}

/**
 * The lowest and highest offsets that keep the note inside the stage, on the grid.
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {import('../layers/layer-host.js').StageRect} autoRect The rect at the automatic position.
 * @returns {{ minDx: number, maxDx: number, minDy: number, maxDy: number }} The limits.
 */
export function offsetLimitsOf(stage, autoRect) {
  const foot = $('.stage-foot', stage);
  const bottom = foot ? foot.offsetTop : stage.offsetHeight;
  return {
    minDx: snapUp(-autoRect.x), maxDx: snapDown(stage.offsetWidth - autoRect.x - autoRect.width),
    minDy: snapUp(-autoRect.y), maxDy: snapDown(bottom - autoRect.y - autoRect.height),
  };
}

const clampTo = (value, low, high) => (low > high ? 0 : Math.max(low, Math.min(high, value)));

/**
 * The wanted offset, snapped to the grid and kept inside the limits.
 *
 * @param {{ dx: number, dy: number }} wanted The wanted offset.
 * @param {{ minDx: number, maxDx: number, minDy: number, maxDy: number }} limits The limits.
 * @returns {{ dx: number, dy: number }} The fitted offset.
 */
export function fitOffset(wanted, limits) {
  return {
    dx: clampTo(snapNear(wanted.dx), limits.minDx, limits.maxDx),
    dy: clampTo(snapNear(wanted.dy), limits.minDy, limits.maxDy),
  };
}

/**
 * The offset after one arrow key: one grid step, or EDIT_BIG_STEP steps with Shift.
 *
 * @param {KeyboardEvent} event The key event.
 * @returns {number[] | null} The step as [dx, dy], or null for a key that is not an arrow.
 */
export function keyStepOf(event) {
  const size = EDIT_GRID * (event.shiftKey ? EDIT_BIG_STEP : 1);
  const steps = { ArrowLeft: [-size, 0], ArrowRight: [size, 0], ArrowUp: [0, -size], ArrowDown: [0, size] };
  return steps[event.key] || null;
}

/**
 * True when the stage shows the notes stacked under the component (narrow stage, no wires).
 *
 * @param {HTMLElement} stage The .stage element.
 * @returns {boolean} True when the notes are stacked.
 */
export function isStackedStage(stage) {
  const wires = $('.wires', stage);
  return !wires || getComputedStyle(wires).display === 'none';
}
