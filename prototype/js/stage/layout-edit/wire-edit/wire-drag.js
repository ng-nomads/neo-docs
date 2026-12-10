// @ts-check
/*
 * neo-docs dev only. Moving the arrow handles in edit mode, with the pointer or the keys.
 * - Tip: snaps to the nearest point of the part outline (edge + fraction). Keys move it along the
 *   edge (4 px; Shift: 20 px) and turn the corner at an end; a key across the edge goes to the
 *   edge on that side.
 * - Bend: the offset of the curve middle from its automatic place, in whole px. Keys: 8 px; Shift: 40 px.
 *   Near the automatic place (under BEND_SNAP px) the bend goes back to automatic.
 * - Start: the side of the note nearest to the pointer, or the side of the arrow key.
 * Each finished drag and each key press is one undo step. Double-click or Delete resets the arrow.
 */
import { copyOffsets, draftOf, pushUndo, sameOffsets, showDraftState } from '../edit-state.js';
import { announce } from '../edit-status.js';
import { stageScale } from '../../part-box.js';
import { anchorOfPoint, stepAnchor } from '../../wires/wire-anchor.js';
import { wireGeometryOf } from '../../wires/wires.js';
import { changeWire, placeWire, resetArrow, wireOfDraft, wireStatusOf } from './wire-draft.js';

/** A pointer must move this far (page px) before a press becomes a drag. */
const DRAG_START = 3;
const BEND_SNAP = 6;
const BEND_LIMIT = 2000;
const STEPS = { tip: [4, 20], bend: [8, 40] };
const DIRECTIONS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const SIDE_OF_DIRECTION = { up: 'top', down: 'bottom', left: 'left', right: 'right' };

const clampBend = (value) => Math.max(-BEND_LIMIT, Math.min(BEND_LIMIT, Math.round(value)));
const bendOf = (dx, dy) => (Math.hypot(dx, dy) < BEND_SNAP ? null : { dx: clampBend(dx), dy: clampBend(dy) });
/** The automatic side is kept as no setting, so the file has only real changes. */
const startOf = (side, autoSide) => (side === autoSide ? null : side);

/** The side of the note rect that a point is nearest to (relative to the rect size). */
function sideNearest(point, rect) {
  const across = (point.x - (rect.x + rect.width / 2)) / (rect.width / 2 || 1);
  const down = (point.y - (rect.y + rect.height / 2)) / (rect.height / 2 || 1);
  if (Math.abs(across) > Math.abs(down)) return across < 0 ? 'left' : 'right';
  return down < 0 ? 'top' : 'bottom';
}

/** The change that the pointer at `point` (stage px) makes to one handle. */
function changeAt(kind, point, wire) {
  if (kind === 'tip') return { tip: anchorOfPoint(point, wire.part) };
  if (kind === 'bend') return { bend: bendOf(point.x - wire.autoMiddle.x, point.y - wire.autoMiddle.y) };
  return { start: startOf(sideNearest(point, wire.note), wire.autoSide) };
}

/** The change that one arrow key makes to one handle. */
function changeByKey(kind, direction, isBig, wire, edit) {
  if (kind === 'start') return { start: startOf(SIDE_OF_DIRECTION[direction], wire.autoSide) };
  const size = STEPS[kind][isBig ? 1 : 0];
  if (kind === 'tip') return { tip: stepAnchor(edit.tip || wire.anchor, direction, size, wire.part) };
  const bend = edit.bend || { dx: 0, dy: 0 };
  const dx = bend.dx + (direction === 'left' ? -size : direction === 'right' ? size : 0);
  const dy = bend.dy + (direction === 'up' ? -size : direction === 'down' ? size : 0);
  return { bend: dx || dy ? { dx: clampBend(dx), dy: clampBend(dy) } : null };
}

const stagePointOf = (stage, event) => {
  const box = stage.getBoundingClientRect();
  const scale = stageScale(stage);
  return { x: (event.clientX - box.left) / scale, y: (event.clientY - box.top) / scale };
};

const gripOf = (event) => /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (event.target).closest('.wire-grip'));
const keyOf = (grip) => /** @type {HTMLElement} */ (grip.closest('[data-grip-key]')).dataset.gripKey;

function bindPointer(stage) {
  let drag = null;
  stage.addEventListener('pointerdown', (event) => {
    const draft = draftOf(stage);
    const grip = gripOf(event);
    if (!draft || !grip || event.button !== 0 || draft.isSaving) return;
    const key = keyOf(grip);
    const wire = wireGeometryOf(stage)[key];
    if (!wire) return;
    event.preventDefault();
    grip.focus({ preventScroll: true });
    grip.setPointerCapture(event.pointerId);
    drag = { grip, key, kind: grip.dataset.grip, wire, pointerId: event.pointerId, x: event.clientX, y: event.clientY, before: copyOffsets(draft.offsets), isMoving: false };
  });
  stage.addEventListener('pointermove', (event) => {
    const draft = draftOf(stage);
    if (!draft || !drag || event.pointerId !== drag.pointerId) return;
    if (!drag.isMoving && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < DRAG_START) return;
    if (!drag.isMoving) { drag.isMoving = true; drag.grip.classList.add('is-dragging'); }
    placeWire(draft, drag.key, changeAt(drag.kind, stagePointOf(stage, event), drag.wire));
  });
  const finish = (event) => {
    const draft = draftOf(stage);
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag.grip.classList.remove('is-dragging');
    if (draft && drag.isMoving && !sameOffsets(drag.before, draft.offsets)) {
      pushUndo(draft, drag.before);
      draft.lastKey = drag.key;
      announce(draft, wireStatusOf(draft, drag.key, drag.kind));
      showDraftState(draft);
    }
    drag = null;
  };
  stage.addEventListener('pointerup', finish);
  stage.addEventListener('pointercancel', finish);
}

/** Arrow keys move the focused handle; Delete resets the arrow. */
function onGripKey(stage, event) {
  const draft = draftOf(stage);
  const grip = gripOf(event);
  if (!draft || !grip || event.metaKey || event.ctrlKey || event.altKey) return;
  const key = keyOf(grip);
  if (event.key === 'Delete') { event.preventDefault(); resetArrow(draft, key); return; }
  const direction = DIRECTIONS[event.key];
  const wire = wireGeometryOf(stage)[key];
  if (!direction || !wire) return;
  event.preventDefault();
  const kind = grip.dataset.grip;
  const isChanged = changeWire(draft, key, changeByKey(kind, direction, event.shiftKey, wire, wireOfDraft(draft, key)));
  announce(draft, isChanged ? wireStatusOf(draft, key, kind) : 'The arrow cannot move further that way.');
}

/**
 * Lets the user move the arrow handles of the stage with the pointer and the keys.
 *
 * @param {HTMLElement} stage The .stage element.
 */
export function bindWireMoves(stage) {
  bindPointer(stage);
  stage.addEventListener('keydown', (event) => onGripKey(stage, event));
  stage.addEventListener('dblclick', (event) => {
    const draft = draftOf(stage);
    const grip = gripOf(event);
    if (draft && grip) resetArrow(draft, keyOf(grip));
  });
}
