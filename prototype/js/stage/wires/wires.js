// @ts-check
/*
 * Hand-drawn wires from each note to its part. The route is automatic (wire-route.js); a note can
 * have saved wire settings (`data-wire-edit` on the note, from the layout file): the tip anchor
 * on the part outline, a bend of the curve middle, and the side of the note the wire starts from.
 * The geometry of the last drawing is kept per stage for the dev tools (wireGeometryOf).
 */
import { $, $$ } from '../../core/dom.js';
import { componentBox, partBox, stageScale } from '../part-box.js';
import { anchorOfLanding, isTipAnchor, landingAtAnchor } from './wire-anchor.js';
import { buildWire } from './wire-curve.js';
import { landingOf } from './wire-route.js';
import { WIRE_GEOMETRY, wireGeometryOf } from './draw/wire-geometry.js';
import { SIDE_TANGENTS, autoSideOf, toStage, wireEditOf, wireStart } from './draw/wire-start.js';
import { bindWireHover, setNoteActive } from './draw/wire-hover.js';

export { bindWireHover, setNoteActive, wireGeometryOf, wireEditOf, autoSideOf };

const ARROW_HEAD = 'M -10 -5.6 Q -4.6 -2 0 0 Q -4.8 2.1 -9.4 5.8';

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
