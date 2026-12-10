// @ts-check
/*
 * Hand-drawn wires from each note to its part. The route is automatic (wire-route.js); a note can
 * have saved wire settings (`data-wire-edit` on the note, from the layout file): the tip anchor
 * on the part outline, a bend of the curve middle, and the side of the note the wire starts from.
 * The geometry of the last drawing is kept per stage for the dev tools (wireGeometryOf).
 */
import { $, $$ } from '../../core/dom.js';
import { componentBox, hoverPart, markPart, partBox, stageScale } from '../part-box.js';
import { anchorOfLanding, isTipAnchor, landingAtAnchor } from './wire-anchor.js';
import { buildWire } from './wire-curve.js';
import { landingOf } from './wire-route.js';

const ARROW_HEAD = 'M -10 -5.6 Q -4.6 -2 0 0 Q -4.8 2.1 -9.4 5.8';
const TAIL_GAP = 10;
const SIDE_TANGENTS = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 } };

/** @typedef {import('./wire-route.js').Point} Point */
/** @typedef {import('../layers/layer-host.js').StageRect} StageRect */
/** @typedef {import('../note-layout/saved-offsets.js').WireEdit} WireEdit */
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
 * @property {import('./wire-anchor.js').TipAnchor} anchor The anchor of the tip on the part.
 * @property {Point} middle The middle of the curve (the bend handle).
 * @property {Point} autoMiddle The middle of the automatic curve (a bend is measured from it).
 */

/** @type {WeakMap<HTMLElement, Record<string, WireGeometry>>} */
const WIRE_GEOMETRY = new WeakMap();

/**
 * The geometry of the wires of the last drawing, by note key.
 *
 * @param {HTMLElement} stage The .stage element.
 * @returns {Record<string, WireGeometry>} The geometry.
 */
export const wireGeometryOf = (stage) => WIRE_GEOMETRY.get(stage) || {};

/**
 * The saved wire settings of a note, or {} (a wrong value counts as none).
 *
 * @param {HTMLElement} note The note.
 * @returns {WireEdit} The settings.
 */
export function wireEditOf(note) {
  try {
    const edit = JSON.parse(note.dataset.wireEdit || '{}');
    return edit && typeof edit === 'object' ? edit : {};
  } catch {
    return {};
  }
}

/**
 * The side a wire starts from by default: beside the title (left and right notes), under the note (notes above).
 *
 * @param {HTMLElement} note The note.
 * @returns {string} 'left', 'right' or 'bottom'.
 */
export function autoSideOf(note) {
  const notes = note.closest('.notes').classList;
  if (notes.contains('top')) return 'bottom';
  return notes.contains('left') ? 'right' : 'left';
}

/** The start of a wire on one side: beside the note title (left, right) or above or under the note. */
function wireStart(note, box, side) {
  const k = box.scale;
  const tangent = SIDE_TANGENTS[side];
  if (side === 'top' || side === 'bottom') {
    const whole = note.getBoundingClientRect();
    const y = side === 'bottom' ? (whole.bottom - box.top) / k + TAIL_GAP : (whole.top - box.top) / k - TAIL_GAP;
    return { point: { x: (whole.left + whole.width * 0.62 - box.left) / k, y }, tangent };
  }
  const title = $('.note-title span', note).getBoundingClientRect();
  const y = (title.top + title.height * 0.58 - box.top) / k;
  const x = side === 'right' ? (title.right - box.left) / k + TAIL_GAP : (title.left - box.left) / k - TAIL_GAP;
  return { point: { x, y }, tangent };
}

/** A page rect in stage px. */
const toStage = (rect, box) => ({ x: (rect.left - box.left) / box.scale, y: (rect.top - box.top) / box.scale, width: rect.width / box.scale, height: rect.height / box.scale });

/** Draws the wire of one note and keeps its geometry. Returns the SVG of the wire. */
function noteWire(note, index, context) {
  const target = partBox(context.stage, note.dataset.target);
  if (!target) return '';
  const { box, usedTips } = context;
  const part = toStage(target, box);
  const component = context.root || part;
  const edit = wireEditOf(note);
  const autoSide = autoSideOf(note);
  const side = SIDE_TANGENTS[edit.start] ? edit.start : autoSide;
  const start = wireStart(note, box, side);
  const autoLanding = landingOf(start.point, part, component, usedTips);
  const landing = isTipAnchor(edit.tip) ? landingAtAnchor(edit.tip, part, component) : autoLanding;
  usedTips.push(landing.tip);
  const bend = edit.bend && Number.isFinite(edit.bend.dx) && Number.isFinite(edit.bend.dy) ? edit.bend : null;
  const w = buildWire(start.point, start.tangent, landing, index, bend);
  const key = note.dataset.noteKey;
  context.geometry[key] = {
    key, part, note: toStage(note.getBoundingClientRect(), box), start: start.point, side, autoSide,
    tip: landing.tip, anchor: anchorOfLanding(landing, part), middle: w.middle, autoMiddle: w.autoMiddle,
  };
  const active = note.classList.contains('is-active') ? ' is-active' : '';
  return `<g class="wire${active}" data-wire="${index}">
      <path class="echo" pathLength="1" d="${w.echo}"/><path class="line" pathLength="1" d="${w.line}"/>
      <path class="head" d="${ARROW_HEAD}" transform="${w.head}"/></g>`;
}

/**
 * Draws one wire per note into the stage's SVG. The SVG uses page pixels (viewBox = its own size)
 * and the head only gets translate + rotate, so heads never stretch. Then the stage gets a
 * `wires-drawn` event.
 * /
 *
 * @param {HTMLElement} stage The .stage element.
 */
export function drawWires(stage) {
  const svg = $('.wires', stage);
  if (!svg) return;
  const box = /** @type {DOMRect & { scale?: number }} */ (stage.getBoundingClientRect());
  box.scale = stageScale(stage);
  svg.setAttribute('viewBox', `0 0 ${Math.round(stage.offsetWidth * 10) / 10} ${Math.round(stage.offsetHeight * 10) / 10}`);
  const root = componentBox(stage);
  const context = { stage, box, root: root ? toStage(root, box) : null, usedTips: [], geometry: {} };
  svg.innerHTML = $$('.note', stage).map((note, index) => noteWire(note, index, context)).join('');
  WIRE_GEOMETRY.set(stage, context.geometry);
  stage.dispatchEvent(new CustomEvent('wires-drawn'));
}

/**
 * Turns one note, its wire and its part active (blue) or back to grey.
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {HTMLElement | null} note The note.
 * @param {boolean} isOn True to make the note active.
 */
export function setNoteActive(stage, note, isOn) {
  if (!note || (!isOn && note.classList.contains('is-step'))) return;
  note.classList.toggle('is-active', isOn);
  const i = $$('.note', stage).indexOf(note);
  const g = $(`[data-wire="${i}"]`, stage);
  if (g) { g.classList.toggle('is-active', isOn); if (isOn) g.parentNode.append(g); }
  markPart(stage, note.dataset.target, isOn);
}

/**
 * Hover or focus on a note (or on its part) makes the wire blue and outlines the part.
 *
 * @param {HTMLElement} stage The .stage element.
 */
export function bindWireHover(stage) {
  const setActive = (note, isOn) => setNoteActive(stage, note, isOn);
  $$('.note', stage).forEach((note) => {
    note.addEventListener('mouseenter', () => setActive(note, true));
    note.addEventListener('mouseleave', () => !note.contains(document.activeElement) && setActive(note, false));
    note.addEventListener('focusin', () => setActive(note, true));
    note.addEventListener('focusout', (e) => !note.contains(e.relatedTarget) && setActive(note, false));
  });
  stage.addEventListener('mouseover', (e) => {
    if (/** @type {HTMLElement} */ (e.target).closest('[data-live-frame]')) return;
    const part = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-mock] [data-part]'));
    hoverPart(stage, part ? part.dataset.part : null);
  });
  stage.addEventListener('mouseleave', () => $$('.note', stage).forEach((n) => !n.contains(document.activeElement) && setActive(n, false)));
}
